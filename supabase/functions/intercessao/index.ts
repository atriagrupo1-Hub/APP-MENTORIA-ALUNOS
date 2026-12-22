/**
 * Edge Function `intercessao` — cria o pedido de oração da Intercessão Sagrada (0160).
 * Veio do app separado (branch intersecao-sagrada). Aqui o aluno entra com o login do app:
 * quem decide se ele tem a Intercessão é o banco (tenho_intercessao, com a sessão dele).
 * Gera a oração com a IA (chave ANTHROPIC_API_KEY, só aqui) e grava com a chave de serviço.
 * Ler e encerrar pedidos não passam por aqui: são funções do banco (intercessao_meus_pedidos, intercessao_encerrar).
 */
import { createClient } from "jsr:@supabase/supabase-js@2";
import Anthropic from "npm:@anthropic-ai/sdk";

const URL_SUPABASE = Deno.env.get("SUPABASE_URL")!;
const CHAVE_ANON = Deno.env.get("SUPABASE_ANON_KEY")!;
const CHAVE_SERVICO = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const CHAVE_IA = Deno.env.get("ANTHROPIC_API_KEY") ?? Object.values(Deno.env.toObject()).find((v) => v.trim().startsWith("sk-ant-"))?.trim() ?? "";

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const resposta = (corpo: unknown, status = 200) => new Response(JSON.stringify(corpo), { status, headers: { ...CORS, "Content-Type": "application/json" } });

// Os missionários que o aluno pode escolher (até 3 por pedido), na ordem da tela.
const MISSIONARIOS = ["Missionário Joseph", "Missionário Alfredo", "Missionário Matteo", "Missionário Gabriel", "Missionário Francesco"];

// Em quantos minutos (a partir de agora) cada missionário "começa" a orar: o primeiro em 1 a 15 min,
// os outros espalhados em até 2 dias — sempre dentro do prazo escolhido (mesma regra do app antigo).
function agendaDosGuias(qtd: number, dias: number) {
  const teto = dias > 0 ? Math.min(dias * 24 * 60 * 0.6, 2880) : 2880;
  const out: number[] = [];
  let soma = 1 + Math.floor(Math.random() * 15);
  out.push(Math.min(soma, teto));
  for (let i = 1; i < qtd; i++) { soma += 30 + Math.floor(Math.random() * 1410); out.push(Math.min(soma, teto)); }
  return out;
}

const SISTEMA = `Você é um guia espiritual sereno e acolhedor, capaz de escrever para qualquer tradição de fé de forma respeitosa e universal (sem citar uma religião específica, a menos que o pedido da pessoa deixe isso claro).

Você vai gerar 3 partes separadas:

1. TÍTULO: um nome curto para essa oração (2 a 5 palavras), relacionado ao desejo da pessoa (ex: "Oração pela Prosperidade", "Oração por Cura e Paz").

2. VERSÍCULO: cite a referência de um versículo bíblico condizente com o desejo (livro, capítulo e versículo, ex: "Salmos 23:1") e, na sequência, parafraseie a ideia central dele em poucas palavras, com suas próprias palavras. NUNCA cite o texto bíblico literalmente palavra por palavra — apenas a referência e uma paráfrase livre do sentido.

3. ORAÇÃO: o texto da oração em si (entre 80 e 140 palavras), pessoal, calorosa e sincera, sempre começando pelo nome da pessoa (ex: "Eu, [Nome], venho..."), dirigida em nome dela, sobre o desejo que compartilhou. Deve soar como algo que a própria pessoa diria, em primeira pessoa, linguagem simples e emocionalmente verdadeira, sem clichês genéricos.

Depois, escreva de 3 a 5 instruções práticas e simples de como fazer essa oração diariamente (por exemplo: quando fazer, em que postura, se acender uma vela, quantas vezes repetir, como encerrar). As instruções devem ser objetivas, curtas e fáceis de seguir.

Responda APENAS com um objeto JSON válido, sem markdown, sem crases, sem texto antes ou depois, no formato exato:
{"titulo": "título da oração", "versiculo": "referência + paráfrase do versículo", "oracao": "texto da oração", "instrucoes": ["instrução 1", "instrução 2", "instrução 3"]}`;

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  if (req.method !== "POST") return resposta({ erro: "metodo" }, 405);

  const doUsuario = createClient(URL_SUPABASE, CHAVE_ANON, { global: { headers: { Authorization: req.headers.get("Authorization") ?? "" } }, auth: { persistSession: false } });
  const { data: u } = await doUsuario.auth.getUser();
  if (!u?.user) return resposta({ erro: "sessao", mensagem: "Entre de novo no app." }, 401);
  const { data: tem } = await doUsuario.rpc("tenho_intercessao");
  if (tem !== true) return resposta({ erro: "sem_acesso", mensagem: "A Intercessão ainda não foi liberada para você." }, 403);

  let desejo = "", guias: string[] = [], dias = -1;
  try {
    const c = await req.json();
    desejo = String(c.desejo ?? "").trim().slice(0, 500);
    guias = Array.isArray(c.guias) ? c.guias.map((g: unknown) => String(g).trim()) : [];
    dias = parseInt(c.duracaoDias, 10);
  } catch { return resposta({ erro: "corpo_invalido" }, 400); }
  if (!desejo) return resposta({ erro: "vazio", mensagem: "Escreva seu desejo ou pedido." }, 400);
  if (guias.length < 1 || guias.length > 3 || new Set(guias).size !== guias.length || !guias.every((g) => MISSIONARIOS.includes(g))) return resposta({ erro: "guias", mensagem: "Escolha de 1 a 3 missionários." }, 400);
  if (![0, 30, 90].includes(dias)) return resposta({ erro: "prazo", mensagem: "Escolha 30 dias, 90 dias ou todos os dias." }, 400);

  const adm = createClient(URL_SUPABASE, CHAVE_SERVICO, { auth: { persistSession: false } });
  const uid = u.user.id;
  const { data: ativo } = await adm.from("intercessao_pedidos").select("id").eq("aluna_id", uid).eq("status", "Em Oração").limit(1);
  if (ativo?.length) return resposta({ erro: "ja_tem", mensagem: "Você já tem um pedido em andamento." }, 409);
  // Cada pedido gasta crédito da IA: no máximo 5 por aluno a cada hora.
  const { count } = await adm.from("intercessao_pedidos").select("id", { count: "exact", head: true }).eq("aluna_id", uid).gte("criado_em", new Date(Date.now() - 3600_000).toISOString());
  if ((count ?? 0) >= 5) return resposta({ erro: "limite", mensagem: "Muitos pedidos seguidos. Aguarde um pouco e tente de novo." }, 429);
  if (!CHAVE_IA) return resposta({ erro: "sem_chave", mensagem: "Não foi possível gerar a oração agora." }, 503);

  const { data: perfil } = await adm.from("profiles").select("nome").eq("id", uid).maybeSingle();
  const nome = String(perfil?.nome || "").trim() || "Aluno";

  let p: { titulo?: string; versiculo?: string; oracao?: string; instrucoes?: string[] };
  try {
    const claude = new Anthropic({ apiKey: CHAVE_IA });
    const r = await claude.messages.create({
      model: "claude-sonnet-5-6", max_tokens: 1500, system: SISTEMA,
      messages: [{ role: "user", content: `Nome da pessoa: ${nome}\nDesejo ou pedido: ${desejo}` }],
    });
    const t = r.content.filter((b) => b.type === "text").map((b) => (b as { text: string }).text).join("").trim().replace(/^```json/i, "").replace(/^```/, "").replace(/```$/, "").trim();
    p = JSON.parse(t.slice(t.indexOf("{"), t.lastIndexOf("}") + 1));
    if (!p.oracao) throw new Error("sem oração");
  } catch (e) {
    console.error("falha na IA", e instanceof Error ? e.message : e);
    return resposta({ erro: "ia", mensagem: "Não foi possível gerar a oração agora. Tente de novo." }, 502);
  }

  const { data: novo, error } = await adm.from("intercessao_pedidos").insert({
    aluna_id: uid, desejo, titulo: p.titulo || "", versiculo: p.versiculo || "", oracao: p.oracao,
    instrucoes: Array.isArray(p.instrucoes) ? p.instrucoes.map(String).slice(0, 6) : [],
    guias, agenda: agendaDosGuias(guias.length, dias), duracao_dias: dias,
  }).select().single();
  if (error) return resposta({ erro: "gravar", mensagem: error.code === "23505" ? "Você já tem um pedido em andamento." : "Não foi possível enviar agora." }, error.code === "23505" ? 409 : 500);
  return resposta({ pedido: novo });
});
