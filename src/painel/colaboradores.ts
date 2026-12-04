/**
 * Colaboradores (0144) — a gestão da equipe do Atria Track trazida para o AION.
 * Só o dono principal vê. Tudo que grava passa pela Edge Function
 * `colaboradores`, que confere de novo no servidor; o banco confere as áreas
 * com `painel_edita_area()`.
 *
 * O painel chama: `tela()` (conteúdo da aba), `janela()` (por cima de tudo),
 * `acao(a, d, el)` (cliques com data-a="cx-…"; devolve true se tratou) e
 * `campo(el)` (digitação nos campos data-cx, para não perder o que foi
 * digitado quando a tela redesenha).
 */

export type ColabDeps = {
  h: (s: unknown) => string;
  toast: (t: string) => void;
  render: () => void;
  chamar: (nome: string, corpo: unknown) => Promise<Record<string, unknown>>;
  rpc: (nome: string, args?: Record<string, unknown>) => Promise<unknown>;
  lerMensagens: () => Promise<Record<string, string> | null>;
  salvarMensagens: (m: Record<string, string>) => Promise<void>;
  produtos: () => { id: string; nome: string }[];
  /** + Novo colaborador: abre a janela de 3 etapas do painel (perfil, comentários, acesso). */
  novoMembro: () => void;
  /** Editar dados: abre a janela de 3 etapas do painel com os dados da pessoa. */
  editarMembro: (c: Colab, etapa?: "perfil" | "coment" | "acx") => void;
  /** Celular / WhatsApp cadastrado da pessoa (só números, com DDD). */
  celular: (id: string) => string;
  /** Histórico de ações da equipe (o que já é gravado a cada ação). */
  historico: () => { id: string; autorId: string; quem: string; quando: string; texto: string; aluna: string | null }[];
  /** Entradas no painel (só o dono principal recebe). */
  sessoes: () => { perfil: string; inicio: string; fim: string }[];
  /** 2FA e senha própria de cada pessoa da equipe. */
  seg: () => Map<string, { tem2fa: boolean; senhaPropria: boolean }>;
  /** Nome e foto que a pessoa usa nos comentários. */
  perfilCom: (id: string) => { nome: string; foto: string | null } | undefined;
  nomeAluno: (id: string | null) => string;
  /** Entradas (login) e telas abertas da equipe (0148, só o dono lê). */
  acessos: (desdeIso: string) => Promise<{ usuario_id: string; tipo: string; tela: string | null; criado_em: string }[]>;
  /** Nome amigável de uma aba do painel. */
  nomeTela: (id: string) => string;
  /** Situação do celular digitado: ["ok"|"erro"|"", texto]. */
  conferirCel: (v: string) => [string, string];
};

export type Colab = {
  id: string; nome: string; email: string; papel: string; acesso: string | null; areas: Record<string, string>;
  funcao: string | null; produtos: string[] | null; bloqueado: boolean; pendente: boolean; ultimo: string | null; dono: boolean; eu: boolean;
};

export const AREAS_GRUPOS: [string, [string, string][]][] = [
  ["Visão geral", [["inicio", "Visão geral e Central"]]],
  ["Alunos", [["alunas", "Alunos"], ["engajamento", "Engajamento"], ["comentarios", "Comentários"]]],
  ["Conteúdos", [["cursos", "Todos os produtos"], ["layout", "Categorias"]]],
  ["Administração", [["config", "Configurações do app"], ["lixeira", "Lixeira"], ["reduzir", "Reduzir PDF"]]],
];
const TODAS_AREAS = AREAS_GRUPOS.flatMap(([, l]) => l.map(([k]) => k));
const RELATORIOS = new Set(["inicio", "engajamento"]);
export const FUNCOES = ["Suporte", "Administração", "Sócio", "Instrutor", "Colaborador"];
export const TIPOS: [string, string, string][] = [
  ["admin", "Administrador", "Vê e altera tudo do painel. Não vê Colaboradores nem o Histórico (só o dono)."],
  ["personalizado", "Personalizado", "Você escolhe, tela por tela, o que a pessoa não vê, só vê ou pode editar."],
  ["leitura", "Só leitura", "Vê todas as telas, não altera nada."],
  ["conteudo", "Só conteúdo", "Vê e edita Todos os produtos e Categorias. O resto fica fechado."],
];
const NOME_TIPO: Record<string, string> = { admin: "Administrador", personalizado: "Personalizado", leitura: "Só leitura", conteudo: "Só conteúdo" };

export const MENSAGENS_PADRAO: Record<string, string> = {
  link: "PAINEL | AION\n\nNome: {nome}\nE-mail: {email}\nLink: {link}\n\nNo link acima, crie a sua senha para acessar o painel. O seu e-mail já aparece lá; é só criar a senha e entrar.\nO link vale por 7 dias e funciona uma vez só.\n\nDepois, é só entrar em {painel} com o seu e-mail e a senha que você criou.",
  email: "PAINEL | AION\n\nNome: {nome}\nE-mail: {email}\n\nO seu acesso foi enviado por e-mail. Acesse o seu e-mail ({email}) e cadastre a sua senha para acessar o painel.\nNão achou? Veja também a caixa de spam/lixo eletrônico.\n\nDepois, é só entrar em {painel} com o seu e-mail e a senha que você criou.",
  ja: "PAINEL | AION\n\nNome: {nome}\nE-mail: {email}\nLink: {painel}\n\nEntre com o seu e-mail e a sua senha. Esqueceu a senha? Clique em \"Esqueci a senha\" na tela de entrada.",
};
const ABAS_MSG: [string, string][] = [["link", "Convite por link"], ["email", "Convite por e-mail"], ["ja", "Quem já tem acesso"]];

type Jan =
  | { tipo: "novo" | "acesso"; id?: string }
  | { tipo: "sucesso"; id: string; titulo: string; link: string | null; modelo: string; texto: string }
  | { tipo: "opcoes"; id: string }
  | { tipo: "msgs"; aba: string }
  | { tipo: "dados"; id: string }
  | { tipo: "confirmar"; id: string; oque: "bloquear" | "remover" | "sessoes" }
  | { tipo: "pedir2fa"; ids: string[]; texto: string }
  | { tipo: "reenviar"; id: string; link: string | null; texto: string; whats: boolean; email: boolean }
  | { tipo: "linksenha"; id: string; link: string };

/** Tipos de ação no histórico (pelo texto gravado). */
const TIPOS_AT: [string, string, RegExp][] = [
  ["cadastros", "Cadastros", /cadastr|adicionou .* (à|a) equipe|criou o login/i],
  ["liberacoes", "Liberações", /libera|renov/i],
  ["comentarios", "Comentários", /coment/i],
  ["contatos", "Contatos", /contato/i],
  ["sensiveis", "Bloqueios e exclusões", /bloque|exclu|apag|remov|c[óo]digo|lixeira/i],
];
/** Linha da atividade: alteração (historico_acoes) ou entrada/tela (atividade_log). */
type Ev = { id: string; autorId: string; quem: string; quando: string; texto: string; aluna: string | null; tipo?: "login" | "tela" };
const tipoDe = (t: string) => TIPOS_AT.filter(([, , r]) => r.test(t)).map(([k]) => k);
const MSG_2FA = "Oi, {primeiro_nome}! Tudo bem?\n\nPara deixar o painel do AION mais seguro, ative a verificação em 2 etapas:\n1. Entre em {painel}\n2. Clique no seu nome (canto de cima) e depois em \"Minha segurança\"\n3. Em \"Verificação em 2 etapas\", siga os passos com o app autenticador do celular (Google Authenticator, por exemplo).\n\nLeva 1 minuto. Obrigado!";
const SENSIVEIS = new Set(["alunas", "config", "lixeira"]);

export function criarColaboradores(D: ColabDeps) {
  const { h } = D;
  let lista: Colab[] | null = null;
  let carregando = false;
  let msgs: Record<string, string> = { ...MENSAGENS_PADRAO };
  let jan: Jan | null = null;
  let pop: { id: string; x: number; y: number } | null = null;
  let ocupado = false;
  let erroJan = "";
  let outroFn = "";
  // Abas da Equipe, ficha aberta e filtros.
  let aba: "pessoas" | "funcoes" | "atividade" = "pessoas";
  let ficha: string | null = null;
  let fichaAba: "atividade" | "pode" | "seguranca" | "comentarios" = "atividade";
  let fichaTipo = "";
  let filtro = "todos", busca = "", ordem = "recentes";
  let at = { pessoa: "", tipo: "", per: "7", aluno: "" };
  let acessosLidos: { desde: string; linhas: Ev[] } | null = null, lendoAcessos = false;
  async function lerAcessos() {
    if (lendoAcessos) return; lendoAcessos = true;
    const desde = new Date(Date.now() - 180 * 864e5).toISOString();
    try {
      const L = await D.acessos(desde);
      acessosLidos = { desde, linhas: L.map((x, i) => ({ id: "a" + i, autorId: x.usuario_id, quem: colab(x.usuario_id)?.nome || "—", quando: x.criado_em, texto: x.tipo === "login" ? "Entrou no painel" : "Abriu " + D.nomeTela(x.tela || ""), aluna: null, tipo: x.tipo as "login" | "tela" })) };
    } catch { acessosLidos = { desde, linhas: [] }; }
    lendoAcessos = false; D.render();
  }
  let sessAbertas: Record<string, number> = {};
  // Formulário aberto (novo colaborador / editar acesso / mensagens / dados).
  let f: { modo: string; nome: string; snome: string; cel: string; foto: string; com: boolean; nomeCom: string; fotoCom: string; email: string; funcao: string; funcaoOutro: string; tipo: string; areas: Record<string, string>; prodTodos: boolean; prods: string[]; msg: Record<string, string>; nomeDados: string } = vazio();
  function vazio() {
    return { modo: "link", nome: "", snome: "", cel: "", foto: "", com: false, nomeCom: "", fotoCom: "", email: "", funcao: "", funcaoOutro: "", tipo: "personalizado", areas: Object.fromEntries(TODAS_AREAS.filter((k) => RELATORIOS.has(k)).map((k) => [k, "ver"])), prodTodos: true, prods: [] as string[], msg: { ...msgs }, nomeDados: "" };
  }
  const painelUrl = () => location.origin + "/admin";
  const colab = (id: string) => lista?.find((x) => x.id === id);
  const dataHora = (iso: string | null) => { if (!iso) return "—"; const d = new Date(iso); const z = (n: number) => String(n).padStart(2, "0"); return `${z(d.getDate())}/${z(d.getMonth() + 1)}/${String(d.getFullYear()).slice(2)}, ${z(d.getHours())}:${z(d.getMinutes())}`; };

  async function carregar() {
    if (carregando) return;
    carregando = true;
    try {
      lista = ((await D.rpc("colaboradores_lista")) as Colab[]) || [];
      void lerSessoes();
      const m = await D.lerMensagens();
      if (m) msgs = { ...MENSAGENS_PADRAO, ...m };
    } catch (e) { D.toast(e instanceof Error ? e.message : "Não foi possível carregar a equipe."); lista = lista || []; }
    carregando = false;
    D.render();
  }

  function preencher(modelo: string, c: { nome: string; email: string; produtos?: string[] | null }, link: string | null) {
    const P = D.produtos();
    const dash = !c.produtos ? "Todos os produtos" : c.produtos.map((id) => P.find((p) => p.id === id)?.nome).filter(Boolean).join(", ") || "Nenhum produto";
    return modelo.replace(/\{nome\}/g, c.nome).replace(/\{primeiro_nome\}/g, c.nome.trim().split(/\s+/)[0] || c.nome)
      .replace(/\{email\}/g, c.email).replace(/\{link\}/g, link || painelUrl()).replace(/\{painel\}/g, painelUrl()).replace(/\{dashboards\}/g, dash);
  }

  /* ---------- a tela ---------- */
  const IC_PTS = `<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="5.5" cy="12" r="1.4"/><circle cx="12" cy="12" r="1.4"/><circle cx="18.5" cy="12" r="1.4"/></svg>`;
  function selFuncao(c: Colab) {
    const atual = c.funcao || "";
    const extra = atual && !FUNCOES.includes(atual) ? [atual] : [];
    if (outroFn === c.id) return `<span class="cx-fn-outro"><input class="campo" maxlength="40" placeholder="Qual função?" data-cx-fn="${c.id}" aria-label="Função de ${h(c.nome)}" /><button type="button" class="cx-bt p ouro" data-a="cx-fn-ok" data-id="${c.id}">OK</button></span>`;
    return `<select class="campo cx-sel" data-cx-funcao="${c.id}" aria-label="Função de ${h(c.nome)}"${c.dono ? "" : ""}>
      <option value="" ${atual ? "" : "selected"} disabled>Escolher função</option>
      ${[...FUNCOES, ...extra].map((x) => `<option ${x === atual ? "selected" : ""}>${h(x)}</option>`).join("")}
      <option value="__outro">Outro…</option></select>`;
  }
  function etiquetaStatus(c: Colab) {
    if (c.dono || c.eu) return `<span class="cx-st verde txt">Ativo</span>`;
    const [cls, t] = c.bloqueado ? ["verm", "Bloqueado"] : c.pendente ? ["amar", "Convite pendente"] : ["verde", "Ativo"];
    return `<button type="button" class="cx-st ${cls}" data-a="cx-status" data-id="${c.id}" aria-haspopup="menu">${t} <i aria-hidden="true">▾</i></button>`;
  }
  /* ---------- utilidades das telas novas ---------- */
  const diaLocal = (iso: string) => { const d = new Date(iso); return d.getFullYear() * 10000 + (d.getMonth() + 1) * 100 + d.getDate(); };
  const hojeN = () => diaLocal(new Date().toISOString());
  const ehHoje = (iso: string | null) => !!iso && diaLocal(iso) === hojeN();
  const desde = (dias: number) => Date.now() - dias * 864e5;
  const hora = (iso: string) => { const d = new Date(iso); return String(d.getHours()).padStart(2, "0") + ":" + String(d.getMinutes()).padStart(2, "0"); };
  const nomeDia = (iso: string) => { const n = diaLocal(iso), hj = hojeN(), on = diaLocal(new Date(Date.now() - 864e5).toISOString()); if (n === hj) return "Hoje"; if (n === on) return "Ontem"; const d = new Date(iso); return d.toLocaleDateString("pt-BR", { weekday: "long", day: "2-digit", month: "2-digit" }); };
  const relativo = (iso: string | null) => { if (!iso) return "—"; const m = Math.round((Date.now() - new Date(iso).getTime()) / 6e4); if (m < 2) return "agora"; if (m < 60) return `há ${m} min`; const hh = Math.round(m / 60); if (hh < 24) return `há ${hh} h`; const dd = Math.round(hh / 24); return dd === 1 ? "ontem" : `há ${dd} dias`; };
  const iniciais = (n: string) => n.trim().split(/\s+/).slice(0, 2).map((x) => x[0] || "").join("").toUpperCase() || "?";
  const avatar = (c: Colab, cls = "") => `<span class="cx-av${cls ? " " + cls : ""}" aria-hidden="true">${h(iniciais(c.nome))}</span>`;
  const tem2fa = (c: Colab) => !!D.seg().get(c.id)?.tem2fa;
  const acoesDe = (id: string, dias?: number) => D.historico().filter((x) => x.autorId === id && (dias === undefined || new Date(x.quando).getTime() >= desde(dias)));
  const nomeAcesso = (c: Colab) => c.dono ? "Dono (tudo)" : NOME_TIPO[c.acesso || ""] || "Sem tipo";
  const nivelDe = (c: Colab, k: string) => c.dono ? "editar" : c.acesso === "admin" ? "editar" : c.acesso === "leitura" ? "ver" : c.acesso === "conteudo" ? (k === "cursos" || k === "layout" ? "editar" : "") : (c.areas?.[k] || "");
  const chip2fa = (c: Colab) => c.pendente && !c.dono ? `<span class="cx-tag">—</span>` : tem2fa(c) ? `<span class="cx-tag verde">2FA ativo</span>` : `<span class="cx-tag amar">Sem 2FA</span>`;

  function abas() {
    const b = (k: string, t: string) => `<button type="button" role="tab" data-a="cx-aba" data-v="${k}" aria-selected="${aba === k && !ficha}">${t}</button>`;
    return `<div class="cx-abas" role="tablist">${b("pessoas", "Pessoas")}${b("funcoes", "Funções e permissões")}${b("atividade", "Atividade da equipe")}</div>`;
  }

  function tela() {
    if (!lista && !carregando) void carregar();
    const cab = `<div class="cx-cab">
        <div><h1>Equipe</h1><p>Quem ajuda a cuidar dos alunos, o que cada pessoa pode fazer e o que foi feito. Convide por link ou por e-mail; cada pessoa cria a própria senha.</p></div>
        <div class="cx-cab-bts"><button type="button" class="cx-bt" data-a="cx-msgs">Editar mensagens</button><button type="button" class="cx-bt ouro" data-a="cx-novo">+ Novo colaborador</button></div>
      </div>`;
    const c = ficha ? colab(ficha) : null;
    if (ficha && !c && lista) ficha = null;
    const corpo = c ? telaFicha(c) : aba === "funcoes" ? telaFuncoes() : aba === "atividade" ? telaAtividade() : telaPessoas();
    return `<section class="tela ativa cx">${c ? "" : cab + abas()}${corpo}
      ${pop ? (() => { const p = colab(pop!.id); if (!p) return ""; return `<span class="cx-pop" role="menu" style="left:${pop!.x}px;top:${pop!.y}px">
        <button type="button" role="menuitem" data-a="cx-ativar" data-id="${p.id}"${!p.bloqueado ? ' aria-current="true"' : ""}><i class="verde"></i>Ativo</button>
        <button type="button" role="menuitem" data-a="cx-bloquear" data-id="${p.id}"${p.bloqueado ? ' aria-current="true"' : ""}><i class="verm"></i>Bloquear</button></span>`; })() : ""}
    </section>`;
  }

  /* ----- Pessoas ----- */
  function semFa() { return (lista || []).filter((c) => !c.bloqueado && !(c.pendente && !c.dono) && !tem2fa(c)); }
  function telaPessoas() {
    const L = lista || [];
    const P = D.produtos();
    const hist = D.historico();
    const hojeAcoes = hist.filter((x) => ehHoje(x.quando));
    const porPessoaHoje = new Map<string, number>();
    hojeAcoes.forEach((x) => porPessoaHoje.set(x.autorId, (porPessoaHoje.get(x.autorId) || 0) + 1));
    const bloq = L.filter((c) => c.bloqueado).length, pend = L.filter((c) => c.pendente && !c.dono).length;
    const com2 = L.filter((c) => tem2fa(c)).length;
    const sf = semFa();
    const met = (rot: string, n: string | number, sub: string, a = "") => `<div class="cx-met"${a ? ` data-a="${a}" role="button" tabindex="0"` : ""}><span>${rot}</span><b>${n}</b><em>${sub}</em></div>`;
    const conta: Record<string, number> = { todos: L.length, donos: L.filter((c) => c.dono || c.papel === "dono").length, admin: L.filter((c) => !c.dono && c.acesso === "admin").length, personalizado: L.filter((c) => !c.dono && c.acesso === "personalizado").length, leitura: L.filter((c) => !c.dono && c.acesso === "leitura").length, conteudo: L.filter((c) => !c.dono && c.acesso === "conteudo").length, sem2fa: sf.length, pendentes: pend, bloqueados: bloq };
    const FILTROS: [string, string][] = [["todos", "Todos"], ["donos", "Donos"], ["admin", "Administrador"], ["personalizado", "Personalizado"], ["leitura", "Só leitura"], ["conteudo", "Só conteúdo"], ["sem2fa", "Sem 2FA"], ["pendentes", "Convite pendente"], ["bloqueados", "Bloqueados"]];
    const q = busca.trim().toLowerCase();
    let V = L.filter((c) => {
      if (q && !(c.nome + " " + c.email + " " + (c.funcao || "")).toLowerCase().includes(q)) return false;
      switch (filtro) {
        case "donos": return c.dono || c.papel === "dono";
        case "admin": case "personalizado": case "leitura": case "conteudo": return !c.dono && c.acesso === filtro;
        case "sem2fa": return sf.includes(c);
        case "pendentes": return c.pendente && !c.dono;
        case "bloqueados": return c.bloqueado;
        default: return true;
      }
    });
    V = [...V].sort((a, b) => ordem === "nome" ? a.nome.localeCompare(b.nome, "pt-BR") : ordem === "antigos" ? (a.ultimo || "9").localeCompare(b.ultimo || "9") : (b.ultimo || "").localeCompare(a.ultimo || ""));
    if (ordem === "recentes") V.sort((a, b) => Number(b.dono) - Number(a.dono));
    return `
      <div class="cx-mets">
        ${met("Pessoas na equipe", L.length, `${L.length - bloq} ativas · ${bloq} bloqueada${bloq === 1 ? "" : "s"}`)}
        ${met("Entraram hoje", L.filter((c) => ehHoje(c.ultimo)).length, "no painel")}
        ${met("Com verificação em 2 etapas", `${com2} <small>de ${L.length}</small>`, "2FA ativo")}
        ${met("Convites pendentes", pend, "ainda não criaram a senha")}
        ${met("Ações hoje", hojeAcoes.length, "ver o que foi feito →", "cx-ver-atividade")}
      </div>
      ${sf.length ? `<div class="cx-aviso"><span class="cx-aviso-ic" aria-hidden="true">!</span><p><b>${sf.length} ${sf.length === 1 ? "pessoa" : "pessoas"} sem verificação em 2 etapas.</b> Quem pode liberar conteúdo ou ver códigos de alunos deveria ativar.</p><button type="button" class="cx-bt p" data-a="cx-pedir2fa">Pedir para ativar</button></div>` : ""}
      <div class="cx-filtros">
        <div class="cx-chips">${FILTROS.filter(([k]) => k === "todos" || conta[k]).map(([k, t]) => `<button type="button" data-a="cx-filtro" data-v="${k}" aria-pressed="${filtro === k}">${t} <small>${conta[k]}</small></button>`).join("")}</div>
        <div class="cx-busca-l"><input class="campo cx-busca" type="search" placeholder="Buscar por nome, e-mail ou função" value="${h(busca)}" data-cx-busca aria-label="Buscar na equipe" />
          <select class="campo cx-ordem" data-cx-ordem aria-label="Ordem">${[["recentes", "Último acesso"], ["nome", "Nome (A–Z)"], ["antigos", "Mais antigos"]].map(([v, t]) => `<option value="${v}" ${ordem === v ? "selected" : ""}>${t}</option>`).join("")}</select></div>
      </div>
      <div class="cx-tab-w"><table class="cx-tab">
        <thead><tr><th>Pessoa</th><th>Função</th><th>Acesso</th><th>Produtos</th><th>Segurança</th><th>Status</th><th>Último acesso</th><th>Hoje</th><th><span class="sr">Opções</span></th></tr></thead>
        <tbody>${!lista ? `<tr><td colspan="9" class="cx-vazio">Carregando…</td></tr>` : V.map((c) => `
          <tr${c.bloqueado ? ' class="cx-bloq"' : ""}>
            <td><div class="cx-pessoa">${avatar(c)}<div><button type="button" class="cx-nome cx-nome-bt" data-a="cx-ficha" data-id="${c.id}">${h(c.nome)}</button><span class="cx-email">${h(c.email)}</span>
              <span class="cx-tags">${c.pendente && !c.dono ? `<span class="cx-tag amar">Convite pendente</span>` : ""}<button type="button" class="cx-tag bt" data-a="cx-copiar" data-id="${c.id}">Copiar acesso</button>${tem2fa(c) ? `<span class="cx-tag verde">2FA</span>` : ""}${c.dono ? `<span class="cx-tag ouro">dono</span>` : ""}${c.eu && !c.dono ? `<span class="cx-tag">você</span>` : ""}</span></div></div></td>
            <td>${selFuncao(c)}</td>
            <td>${c.dono ? "Dono (tudo)" : c.eu ? h(NOME_TIPO[c.acesso || ""] || "—") : `<button type="button" class="cx-acesso" data-a="cx-acesso" data-id="${c.id}">${NOME_TIPO[c.acesso || ""] || "Escolher"} <em>editar</em>${c.acesso === "personalizado" ? `<small class="cx-acesso-res">${Object.values(c.areas || {}).filter((v) => v === "editar").length} edita · ${Object.values(c.areas || {}).filter((v) => v === "ver").length} só vê</small>` : ""}</button>`}</td>
            <td>${c.dono || !c.produtos ? "Todos os produtos" : c.produtos.length + (c.produtos.length === 1 ? " produto" : " produtos")}${!c.dono && c.produtos && P.length ? "" : ""}</td>
            <td>${chip2fa(c)}</td>
            <td>${etiquetaStatus(c)}</td>
            <td>${c.pendente && !c.dono ? "—" : `<span title="${h(dataHora(c.ultimo))}">${h(relativo(c.ultimo))}</span>`}</td>
            <td>${porPessoaHoje.get(c.id) ? `<button type="button" class="cx-link" data-a="cx-ficha" data-id="${c.id}">${porPessoaHoje.get(c.id)} ${porPessoaHoje.get(c.id) === 1 ? "ação" : "ações"}</button>` : "—"}</td>
            <td><button type="button" class="cx-pts" data-a="cx-opcoes" data-id="${c.id}" aria-label="Opções de ${h(c.nome)}">${IC_PTS}</button></td>
          </tr>`).join("") || `<tr><td colspan="9" class="cx-vazio">${L.length ? "Ninguém com esse filtro." : "Ninguém na equipe ainda."}</td></tr>`}</tbody>
      </table></div>`;
  }

  /* ----- Ficha da pessoa ----- */
  function linhaTempo(itens: ReturnType<ColabDeps["historico"]>, comQuem: boolean) {
    if (!itens.length) return `<p class="cx-vazio">Nada registrado neste período.</p>`;
    let dia = "";
    return `<ol class="cx-tempo">${itens.slice(0, 200).map((x) => {
      const d = nomeDia(x.quando); const cab = d !== dia ? `<li class="cx-tempo-dia">${h(d)}</li>` : ""; dia = d;
      const ev = x as Ev; const sens = !ev.tipo && tipoDe(x.texto).includes("sensiveis");
      const aluno = x.aluna ? D.nomeAluno(x.aluna) : "";
      return `${cab}<li><span class="cx-tempo-pt${sens ? " sens" : ev.tipo ? " " + ev.tipo : ""}" aria-hidden="true"></span><div><p>${comQuem ? `<b>${h(x.quem || "—")}</b> · ` : ""}${h(x.texto)}${aluno && !x.texto.includes(aluno) ? ` <span class="cx-tempo-al">· ${h(aluno)}</span>` : ""}${sens ? ` <span class="cx-tag verm">sensível</span>` : ""}</p></div><time>${hora(x.quando)}</time></li>`;
    }).join("")}</ol>${itens.length > 200 ? `<p class="cx-nota">Mostrando as 200 mais recentes de ${itens.length}. Use Exportar para ver tudo.</p>` : ""}`;
  }
  function telaFicha(c: Colab) {
    const a7 = acoesDe(c.id, 7), a30 = acoesDe(c.id, 30);
    const cont = (k: string, L = a30) => L.filter((x) => tipoDe(x.texto).includes(k)).length;
    const resp = a30.filter((x) => /respondeu/i.test(x.texto)).length;
    const num = (rot: string, n: string | number, sub: string) => `<div class="cx-met"><span>${rot}</span><b>${n}</b><em>${sub}</em></div>`;
    const pf = D.perfilCom(c.id);
    const st = c.bloqueado ? `<span class="cx-tag verm">Bloqueado</span>` : c.pendente && !c.dono ? `<span class="cx-tag amar">Convite pendente</span>` : `<span class="cx-tag verde">Ativo</span>`;
    const tab = (k: string, t: string) => `<button type="button" role="tab" data-a="cx-ficha-aba" data-v="${k}" aria-selected="${fichaAba === k}">${t}</button>`;
    let corpo = "";
    if (fichaAba === "atividade") {
      const todas = acoesDe(c.id).filter((x) => !fichaTipo || tipoDe(x.texto).includes(fichaTipo));
      corpo = `<div class="cx-bloco"><div class="cx-bloco-cab"><h3>O que ${h(c.nome.split(/\s+/)[0])} fez</h3><span class="cx-bloco-bts"><select class="campo cx-ordem" data-cx-fichatipo aria-label="Tipo de ação"><option value="">Tudo</option>${TIPOS_AT.map(([k, t]) => `<option value="${k}" ${fichaTipo === k ? "selected" : ""}>${t}</option>`).join("")}</select><button type="button" class="cx-bt p" data-a="cx-exportar" data-id="${c.id}">Exportar</button></span></div>${linhaTempo(todas, false)}</div>`;
    } else if (fichaAba === "pode") {
      corpo = `<div class="cx-bloco"><div class="cx-bloco-cab"><h3>O que pode fazer <small>${h(nomeAcesso(c))}</small></h3>${c.dono ? "" : `<button type="button" class="cx-bt p ouro" data-a="cx-acesso" data-id="${c.id}">Editar acesso</button>`}</div>
        <div class="cx-pode">${AREAS_GRUPOS.map(([g, itens]) => `<div class="cx-pode-g"><span class="cx-pode-gt">${g}</span>${itens.map(([k, t]) => { const n = nivelDe(c, k); return `<div class="cx-pode-l"><span>${t}${SENSIVEIS.has(k) ? ` <span class="cx-tag verm">sensível</span>` : ""}</span><span class="cx-nv ${n || "sem"}">${n === "editar" ? "Pode editar" : n === "ver" ? "Só vê" : "Sem acesso"}</span></div>`; }).join("")}</div>`).join("")}
          <div class="cx-pode-g"><span class="cx-pode-gt">Equipe</span><div class="cx-pode-l"><span>Equipe (colaboradores) e Histórico de acesso</span><span class="cx-nv ${c.dono ? "editar" : "sem"}">${c.dono ? "Pode editar" : "Só o dono"}</span></div></div></div>
        <p class="cx-nota">Produtos que enxerga: ${c.dono || !c.produtos ? "todos os produtos" : h(c.produtos.map((id) => D.produtos().find((p) => p.id === id)?.nome).filter(Boolean).join(", ") || "nenhum")}.</p></div>`;
    } else if (fichaAba === "seguranca") {
      const s = D.seg().get(c.id); const n = sessAbertas[c.id] || 0;
      corpo = `<div class="cx-bloco"><div class="cx-bloco-cab"><h3>Segurança</h3></div>
        <div class="cx-kv"><span>Verificação em 2 etapas</span><b>${s?.tem2fa ? `<span class="cx-tag verde">Ativa</span>` : `<span class="cx-tag amar">Desligada</span>`}</b>
          <span>Forma de entrar</span><b>${c.pendente && !c.dono ? "Ainda não criou a senha (convite pendente)" : "E-mail e senha"}</b>
          <span>Sessões abertas</span><b>${n} ${n === 1 ? "aparelho" : "aparelhos"}</b></div>
        <div class="cx-acoes">${!s?.tem2fa && !c.pendente ? `<button type="button" class="cx-bt p" data-a="cx-pedir2fa" data-id="${c.id}">Pedir para ativar 2FA</button>` : ""}${c.pendente && !c.dono ? "" : `<button type="button" class="cx-bt p" data-a="cx-link-senha" data-id="${c.id}">Copiar link de nova senha</button><button type="button" class="cx-bt p" data-a="cx-enviar-senha" data-id="${c.id}">Enviar link de nova senha</button>`}${c.eu || !n ? "" : `<button type="button" class="cx-bt p" data-a="cx-sessoes" data-id="${c.id}">Encerrar sessões abertas</button>`}</div></div>`;
    } else {
      corpo = `<div class="cx-bloco"><div class="cx-bloco-cab"><h3>Perfil dos comentários</h3><button type="button" class="cx-bt p ouro" data-a="cx-dados" data-id="${c.id}">Editar</button></div>
        <div class="cx-pcom">${pf?.foto ? `<img src="${h(pf.foto)}" alt="" />` : avatar(c, "g")}<div><b>${h(pf?.nome || c.nome)}</b><span class="cx-nota">${pf?.nome ? "É o nome que os alunos veem nas respostas aos comentários." : "Sem nome próprio para comentários: aparece o nome da pessoa."}</span></div></div>
        <p class="cx-nota">${resp} comentário${resp === 1 ? "" : "s"} respondido${resp === 1 ? "" : "s"} nos últimos 30 dias.</p></div>`;
    }
    const entradas = D.sessoes().filter((x) => x.perfil === c.id).slice(0, 8);
    return `
      <button type="button" class="cx-voltar" data-a="cx-ficha-fechar">← Voltar para Equipe</button>
      <div class="cx-fcab">${avatar(c, "g")}<div class="cx-fcab-t"><span class="cx-rot">Ficha da equipe</span><h1>${h(c.nome)}</h1>
        <div class="cx-tags">${c.funcao ? `<span class="cx-tag">${h(c.funcao)}</span>` : ""}<span class="cx-tag ouro">${h(nomeAcesso(c))}</span>${st}<span class="cx-tag">Entra com e-mail e senha</span>${chip2fa(c)}${c.eu ? `<span class="cx-tag">você</span>` : ""}</div></div>
        <div class="cx-cab-bts">${c.dono && !c.eu ? "" : `<button type="button" class="cx-bt" data-a="cx-dados" data-id="${c.id}">Editar</button>`}<button type="button" class="cx-bt" data-a="cx-copiar" data-id="${c.id}">Copiar acesso</button>${c.dono ? "" : c.bloqueado ? `<button type="button" class="cx-bt" data-a="cx-ativar" data-id="${c.id}">Desbloquear</button>` : `<button type="button" class="cx-bt" data-a="cx-bloquear" data-id="${c.id}">Bloquear</button>`}<button type="button" class="cx-bt" data-a="cx-opcoes" data-id="${c.id}">Mais ▾</button></div></div>
      <div class="cx-mets">
        ${num("Ações hoje", a7.filter((x) => ehHoje(x.quando)).length, `${a7.length} nos últimos 7 dias`)}
        ${num("Alunos cadastrados", cont("cadastros"), "nos últimos 30 dias")}
        ${num("Liberações", cont("liberacoes"), "nos últimos 30 dias")}
        ${num("Comentários respondidos", resp, "nos últimos 30 dias")}
        ${num("Contatos registrados", cont("contatos"), "nos últimos 30 dias")}
        ${num("Último acesso", c.pendente && !c.dono ? "—" : relativo(c.ultimo), c.pendente && !c.dono ? "convite pendente" : dataHora(c.ultimo))}
      </div>
      <div class="cx-ficha">
        <div><div class="cx-abas" role="tablist">${tab("atividade", "Atividade")}${tab("pode", "O que pode fazer")}${tab("seguranca", "Segurança")}${tab("comentarios", "Perfil dos comentários")}</div>${corpo}</div>
        <aside class="cx-lado">
          <div class="cx-bloco"><div class="cx-bloco-cab"><h3>Dados</h3>${c.dono && !c.eu ? "" : `<button type="button" class="cx-link" data-a="cx-dados" data-id="${c.id}">Editar</button>`}</div>
            <div class="cx-kv"><span>E-mail</span><b>${h(c.email)}</b><span>Função</span><b>${h(c.funcao || "—")}</b><span>Acesso</span><b>${h(nomeAcesso(c))}</b><span>Nome nos comentários</span><b>${h(pf?.nome || "—")}</b></div></div>
          <div class="cx-bloco"><div class="cx-bloco-cab"><h3>Entradas no painel</h3><span class="cx-nota">só o dono vê</span></div>
            ${entradas.length ? `<ul class="cx-entradas">${entradas.map((x) => `<li><span>${h(nomeDia(x.inicio))}, ${hora(x.inicio)} → ${x.fim && Date.now() - new Date(x.fim).getTime() < 3e5 ? "agora" : hora(x.fim || x.inicio)}</span></li>`).join("")}</ul>` : `<p class="cx-nota">Nenhuma entrada registrada.</p>`}</div>
          ${c.dono || c.eu ? "" : `<button type="button" class="cx-bt verm-l" data-a="cx-remover" data-id="${c.id}">Remover da equipe</button>`}
        </aside>
      </div>`;
  }

  /* ----- Funções e permissões ----- */
  function telaFuncoes() {
    const L = lista || [];
    const cols: [string, string, (k: string) => string, number][] = [
      ["dono", "Dono", () => "editar", L.filter((c) => c.dono).length],
      ["admin", "Administrador", () => "editar", L.filter((c) => !c.dono && c.acesso === "admin").length],
      ["conteudo", "Só conteúdo", (k) => (k === "cursos" || k === "layout" ? "editar" : ""), L.filter((c) => !c.dono && c.acesso === "conteudo").length],
      ["leitura", "Só leitura", () => "ver", L.filter((c) => !c.dono && c.acesso === "leitura").length],
    ];
    const cel = (n: string) => n === "editar" ? `<span class="cx-nv editar">✓ Edita</span>` : n === "ver" ? `<span class="cx-nv ver">Vê</span>` : `<span class="cx-nv sem">—</span>`;
    const pess = (n: number) => n ? `${n} ${n === 1 ? "pessoa" : "pessoas"}` : "ninguém";
    const pers = L.filter((c) => !c.dono && c.acesso === "personalizado");
    const linhas = AREAS_GRUPOS.map(([g, itens]) => `<tr class="cx-mx-g"><th colspan="${cols.length + 1 + pers.length}">${g}</th></tr>${itens.map(([k, t]) => `<tr><td>${t}${SENSIVEIS.has(k) ? ` <span class="cx-tag verm">sensível</span>` : ""}</td>${cols.map(([, , fn]) => `<td>${cel(fn(k))}</td>`).join("")}${pers.map((c) => `<td class="cx-mx-p">${cel(nivelDe(c, k))}</td>`).join("")}</tr>`).join("")}`).join("");
    return `
      <p class="cx-txt">Os tipos de acesso ficam fixos. Em <b>Personalizado</b> você escolhe, tela por tela, o que cada pessoa não vê, só vê ou pode editar — cada uma aparece numa coluna. O banco confere tudo isso a cada ação; não depende só da tela.</p>
      <div class="cx-tab-w"><table class="cx-tab cx-mx">
        <thead><tr><th>O que pode fazer</th>${cols.map(([, t, , n]) => `<th>${t}<small>${pess(n)} · fixo</small></th>`).join("")}${pers.map((c) => `<th class="cx-mx-p"><button type="button" class="cx-nome-bt" data-a="cx-ficha" data-id="${c.id}">${h(c.nome.split(/\s+/)[0])}</button><small>Personalizado · <button type="button" class="cx-link" data-a="cx-acesso" data-id="${c.id}">editar</button></small></th>`).join("")}</tr></thead>
        <tbody>${linhas}<tr class="cx-mx-g"><th colspan="${cols.length + 1 + pers.length}">Equipe</th></tr><tr><td>Equipe (colaboradores) e Histórico de acesso <span class="cx-tag verm">sensível</span></td>${cols.map(([k]) => `<td>${cel(k === "dono" ? "editar" : "")}</td>`).join("")}${pers.map(() => `<td class="cx-mx-p">${cel("")}</td>`).join("")}</tr></tbody>
      </table></div>
      <p class="cx-nota">“Sensível” = mexe em acesso de alunos, códigos, configurações ou apagar dados; para quem tem isso, o painel recomenda verificação em 2 etapas. Para mudar o tipo de uma pessoa, use “editar” no Acesso dela.</p>`;
  }

  /* ----- Atividade da equipe ----- */
  function filtrarAtividade() {
    const per = at.per === "hoje" ? null : Number(at.per);
    const q = at.aluno.trim().toLowerCase();
    if (!acessosLidos && !lendoAcessos) void lerAcessos();
    const todos: Ev[] = [...D.historico(), ...(acessosLidos?.linhas || [])].sort((a, b) => b.quando.localeCompare(a.quando));
    return todos.filter((x) => {
      if (at.pessoa && x.autorId !== at.pessoa) return false;
      if (per === null ? !ehHoje(x.quando) : new Date(x.quando).getTime() < desde(per)) return false;
      if (at.tipo === "login" || at.tipo === "tela") { if (x.tipo !== at.tipo) return false; }
      else if (at.tipo === "alteracoes") { if (x.tipo) return false; }
      else if (at.tipo && (x.tipo || !tipoDe(x.texto).includes(at.tipo))) return false;
      if (q && !(x.texto + " " + D.nomeAluno(x.aluna)).toLowerCase().includes(q)) return false;
      return true;
    });
  }
  function telaAtividade() {
    const L = lista || [];
    const itens = filtrarAtividade();
    const porP = new Map<string, typeof itens>();
    itens.forEach((x) => { const k = x.autorId || x.quem; porP.set(k, [...(porP.get(k) || []), x]); });
    const cards = [...porP.entries()].map(([id, xs]) => { const c = colab(id); const lg = xs.filter((x) => x.tipo === "login").length, tl = xs.filter((x) => x.tipo === "tela").length, al = xs.length - lg - tl;
      return `<button type="button" class="cx-hcard${at.pessoa === id ? " on" : ""}" data-a="cx-hpessoa" data-id="${h(id)}"><b>${h(c ? (c.eu ? "Você" : c.nome) : xs[0]?.quem || "—")}</b><span>${h(c?.email || "")}</span><small>Último: ${h(dataHora(xs[0]?.quando || null))}</small><em>${lg} login${lg === 1 ? "" : "s"} · ${tl} tela${tl === 1 ? "" : "s"} · ${al} alteraç${al === 1 ? "ão" : "ões"}</em></button>`; }).join("");
    const linhas = [...porP.entries()].sort((a, b) => b[1].length - a[1].length).map(([id, xs0]) => { let xs = xs0;
      const c = colab(id); const nome = c ? (c.eu ? "Você" : c.nome) : xs[0]?.quem || "—";
      const n = (k: string) => xs.filter((x) => !x.tipo && tipoDe(x.texto).includes(k)).length;
      xs = xs.filter((x) => !x.tipo);
      if (!xs.length) return "";
      return `<tr><td>${c ? `<button type="button" class="cx-nome-bt" data-a="cx-ficha" data-id="${c.id}">${h(nome)}</button>` : h(nome)}</td><td><b>${xs.length}</b></td><td>${n("cadastros")}</td><td>${n("liberacoes")}</td><td>${xs.filter((x) => /respondeu/i.test(x.texto)).length}</td><td>${n("contatos")}</td><td>${n("sensiveis")}</td></tr>`;
    }).join("");
    const perTxt = at.per === "hoje" ? "hoje" : at.per === "1" ? "últimas 24 h" : `últimos ${at.per} dias`;
    return `
      <div class="cx-filtros cx-at-f">
        <label><span class="cx-rot">Pessoa</span><select class="campo" data-cx-at="pessoa"><option value="">Todas</option>${L.map((c) => `<option value="${c.id}" ${at.pessoa === c.id ? "selected" : ""}>${h(c.eu ? "Você" : c.nome)}</option>`).join("")}</select></label>
        <label><span class="cx-rot">Tipo</span><select class="campo" data-cx-at="tipo"><option value="">Tudo</option>${[["login", "Entradas (login)"], ["tela", "Telas abertas"], ["alteracoes", "Alterações"], ...TIPOS_AT.map(([k, t]) => [k, "Alterações · " + t])].map(([k, t]) => `<option value="${k}" ${at.tipo === k ? "selected" : ""}>${t}</option>`).join("")}</select></label>
        <label><span class="cx-rot">Período</span><select class="campo" data-cx-at="per">${[["hoje", "Hoje"], ["1", "Últimas 24 h"], ["7", "Últimos 7 dias"], ["30", "Últimos 30 dias"], ["180", "Últimos 180 dias"]].map(([v, t]) => `<option value="${v}" ${at.per === v ? "selected" : ""}>${t}</option>`).join("")}</select></label>
        <label class="cx-at-aluno"><span class="cx-rot">Aluno</span><input class="campo" type="search" placeholder="Nome do aluno" value="${h(at.aluno)}" data-cx-at="aluno" /></label>
        <button type="button" class="cx-bt p" data-a="cx-exportar">Exportar</button>
      </div>
      <p class="cx-txt">Histórico de acesso: quando cada pessoa entrou, que telas abriu e o que alterou no painel. Só o dono vê esta tela.</p>
      ${cards ? `<div class="cx-hcards">${cards}</div>` : ""}
      <div class="cx-bloco"><div class="cx-bloco-cab"><h3>Quem fez o quê <small>${perTxt} · clique numa pessoa para abrir a ficha</small></h3></div>
        <div class="cx-tab-w"><table class="cx-tab cx-qq"><thead><tr><th>Pessoa</th><th>Ações</th><th>Alunos cadastrados</th><th>Liberações</th><th>Comentários respondidos</th><th>Contatos</th><th>Ações sensíveis</th></tr></thead>
        <tbody>${linhas || `<tr><td colspan="7" class="cx-vazio">Nenhuma ação neste período.</td></tr>`}</tbody></table></div></div>
      <div class="cx-bloco"><div class="cx-bloco-cab"><h3>Linha do tempo <small>entradas, telas abertas e alterações, com quem e quando</small></h3></div>${itens.length ? linhaTempo(itens, true) : `<p class="cx-vazio">Nada registrado neste período. O histórico de entradas e telas começa a contar a partir de hoje.</p>`}</div>`;
  }

  /* ---------- as janelas ---------- */
  const xis = `<button type="button" class="cx-x" data-a="cx-fechar" aria-label="Fechar">✕</button>`;
  const caixa = (titulo: string, sub: string, corpo: string, pe: string, larga = false) => `<div class="cx-fundo" data-a="cx-fechar-fundo"><div class="cx-jan${larga ? " larga" : ""}" role="dialog" aria-modal="true" aria-label="${h(titulo)}">
      <header class="cx-jcab"><div><h2>${h(titulo)}</h2>${sub ? `<p>${h(sub)}</p>` : ""}</div>${xis}</header>
      <div class="cx-jcorpo">${corpo}</div>${pe ? `<footer class="cx-jpe">${pe}</footer>` : ""}</div></div>`;

  function blocoAcesso() {
    const cards = TIPOS.map(([k, t, d]) => `<button type="button" class="cx-card${f.tipo === k ? " on" : ""}" data-a="cx-tipo" data-v="${k}" aria-pressed="${f.tipo === k}"><b>${t}</b><span>${d}</span></button>`).join("");
    const nivel = (k: string) => f.tipo === "admin" ? "editar" : f.tipo === "leitura" ? "ver" : f.tipo === "conteudo" ? (k === "cursos" || k === "layout" ? "editar" : "") : (f.areas[k] || "");
    const fixo = f.tipo !== "personalizado";
    const tabela = AREAS_GRUPOS.map(([g, itens]) => `<div class="cx-grp"><div class="cx-grp-cab"><span>${g}</span>${fixo ? "" : `<span class="cx-tudo">Tudo: <button type="button" data-a="cx-grupo" data-v="${g}|">Sem acesso</button><button type="button" data-a="cx-grupo" data-v="${g}|ver">Ver</button><button type="button" data-a="cx-grupo" data-v="${g}|editar">Editar</button></span>`}</div>
      ${itens.map(([k, t]) => { const n = nivel(k); return `<div class="cx-area"><span>${t}</span><span class="cx-seg" role="group" aria-label="${t}">${[["", "Sem acesso"], ["ver", "Ver"], ["editar", "Editar"]].map(([v, r]) => `<button type="button" class="${v ? v : "sem"}" data-a="cx-area" data-v="${k}|${v}" aria-pressed="${n === v}"${fixo ? " disabled" : ""}>${r}</button>`).join("")}</span></div>`; }).join("")}</div>`).join("");
    const P = D.produtos();
    return `<p class="cx-rot">O que a pessoa pode fazer</p><div class="cx-cards">${cards}</div>
      <div class="cx-areas">${tabela}<p class="cx-nota">Colaboradores e Histórico de acesso são só do dono. Minha conta e Minha segurança ficam para todos.</p></div>
      <p class="cx-rot">Produtos que a pessoa enxerga</p>
      <div class="cx-modo"><button type="button" data-a="cx-prodtodos" data-v="1" aria-pressed="${f.prodTodos}">Todos os produtos</button><button type="button" data-a="cx-prodtodos" data-v="0" aria-pressed="${!f.prodTodos}">Escolher produtos</button></div>
      ${f.prodTodos ? `<p class="cx-nota">Vê todos os produtos, inclusive os criados depois.</p>` : `<div class="cx-prods"><label class="cx-prods-todos"><input type="checkbox" data-cx-prodtodos ${P.length && P.every((p) => f.prods.includes(p.id)) ? "checked" : ""} /> <b>Selecionar todos</b> <span class="cx-nota">(${f.prods.filter((id) => P.some((p) => p.id === id)).length} de ${P.length})</span></label>${P.map((p) => `<label><input type="checkbox" data-cx-prod="${p.id}" ${f.prods.includes(p.id) ? "checked" : ""} /> ${h(p.nome)}</label>`).join("") || `<p class="cx-nota">Nenhum produto cadastrado.</p>`}</div>`}`;
  }

  function janela() {
    if (!jan) return "";
    const j = jan;
    const pBt = (t: string, a: string, cls = "ouro", extra = "") => `<button type="button" class="cx-bt ${cls}" data-a="${a}" ${extra}${ocupado ? " disabled" : ""}>${ocupado ? "Aguarde…" : t}</button>`;
    const cancelar = `<button type="button" class="cx-bt" data-a="cx-fechar">Cancelar</button>`;
    if (j.tipo === "novo") {
      const outro = f.funcao === "__outro" || (!!f.funcao && !FUNCOES.includes(f.funcao));
      const IC_P = `<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="8" r="4"/><path d="M4 20c1-4 4-6 8-6s7 2 8 6"/></svg>`;
      const cel = D.conferirCel(f.cel);
      const esq = `
        <div class="cxa-foto">${f.foto ? `<img class="cxa-av" src="${f.foto}" alt="" />` : `<span class="cxa-av">${IC_P}</span>`}<div><b>Foto do perfil</b> <span class="cx-nota">(opcional)</span>
          <div class="cxa-foto-bts"><label class="cx-bt p cxa-env">${f.foto ? "Trocar foto" : "Enviar foto"}<input type="file" accept="image/jpeg,image/png,image/webp" data-cx-arq="foto" hidden /></label>${f.foto ? `<button type="button" class="cx-link" data-a="cx-tirar-foto" data-v="foto">Tirar</button>` : ""}</div></div></div>
        <div class="cx-duas"><label><span class="cx-rot">Nome *</span><input class="campo" data-cx="nome" value="${h(f.nome)}" maxlength="30" placeholder="Ex.: Joana" autocomplete="off" /></label>
          <label><span class="cx-rot">Sobrenome *</span><input class="campo" data-cx="snome" value="${h(f.snome)}" maxlength="30" placeholder="Ex.: Silva" autocomplete="off" /></label></div>
        <div class="eqn-cel"><span class="cx-rot">Celular / WhatsApp *</span><span class="eqn-cel-l"><span class="eqn-cel-pais" title="Brasil">🇧🇷 +55</span><input class="campo" data-cx="cel" data-i="celular" data-dig="${f.cel.replace(/\D/g, "").length}" type="tel" inputmode="numeric" maxlength="16" value="${h(f.cel)}" placeholder="(11) 98765-4321" autocomplete="off" /></span><small class="eqn-cel-st ${cel[0]}" aria-live="polite">${h(cel[1])}</small></div>
        <label><span class="cx-rot">E-mail (para entrar) *</span><input class="campo" type="email" data-cx="email" value="${h(f.email)}" placeholder="Ex.: joana@aion.com.br" autocomplete="off" /></label>
        <div><span class="cx-rot">Função <em class="cx-opc">(só um rótulo)</em></span><div class="cxa-chips">${FUNCOES.map((x) => `<button type="button" data-a="cx-fn" data-v="${h(x)}" aria-pressed="${f.funcao === x}">${h(x)}</button>`).join("")}<button type="button" data-a="cx-fn" data-v="__outro" aria-pressed="${outro}">+ Outra</button></div>
          ${outro ? `<input class="campo cxa-outra" data-cx="funcaoOutro" maxlength="40" value="${h(f.funcaoOutro)}" placeholder="Qual função?" />` : ""}</div>
        <div class="cxa-com${f.com ? " on" : ""}"><div class="cxa-com-cab"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 5.5h14a1.5 1.5 0 0 1 1.5 1.5v8.5A1.5 1.5 0 0 1 19 17h-8l-4.5 3.5V17H5a1.5 1.5 0 0 1-1.5-1.5V7A1.5 1.5 0 0 1 5 5.5z"/></svg><div><b>Perfil dos comentários</b><span class="cx-nota">Opcional. A pessoa também pode configurar quando entrar.</span></div><button type="button" class="cx-tag bt" data-a="cx-com">${f.com ? "Fechar" : "+ Configurar"}</button></div>
          ${f.com ? `<div class="cxa-com-corpo"><label><span class="cx-rot">Nome para os alunos</span><input class="campo" data-cx="nomeCom" value="${h(f.nomeCom)}" maxlength="60" placeholder="Ex.: Suporte AION" /></label>
            <div class="cxa-foto">${f.fotoCom ? `<img class="cxa-av p" src="${f.fotoCom}" alt="" />` : `<span class="cxa-av p">${IC_P}</span>`}<div class="cxa-foto-bts"><label class="cx-bt p cxa-env">${f.fotoCom ? "Trocar foto" : "Foto para comentários"}<input type="file" accept="image/jpeg,image/png,image/webp" data-cx-arq="fotoCom" hidden /></label>${f.fotoCom ? `<button type="button" class="cx-link" data-a="cx-tirar-foto" data-v="fotoCom">Tirar</button>` : ""}</div></div></div>` : ""}</div>`;
      const corpo = `${erroJan ? `<p class="cx-erro" role="alert">${h(erroJan)}</p>` : ""}<div class="cxa"><div class="cxa-esq">${esq}</div><div class="cxa-dir">${blocoAcesso()}</div></div>`;
      const pe = `<button type="button" class="cx-bt" data-a="cx-fechar">Cancelar</button><span class="cxa-sp"></span><span class="cx-nota">Enviar por</span><div class="cx-modo"><button type="button" data-a="cx-modo" data-v="link" aria-pressed="${f.modo === "link"}">Link</button><button type="button" data-a="cx-modo" data-v="email" aria-pressed="${f.modo === "email"}">E-mail</button></div>` + pBt(f.modo === "link" ? "Criar e copiar acesso →" : "Criar e enviar por e-mail →", "cx-criar");
      return caixa("Novo colaborador", "Preencha quem é e o que pode fazer. Você revisa tudo antes de enviar.", corpo, pe, true).replace('class="cx-jan larga"', 'class="cx-jan larga cxa-jan"');
    }
    if (j.tipo === "acesso") {
      const c = colab(j.id!); if (!c) return "";
      return caixa("Acesso de " + c.nome, c.email + (c.funcao ? " · " + c.funcao : ""), blocoAcesso() + `<p class="cx-nota">Vale na hora: a pessoa passa a ver só o que foi marcado, mesmo com o painel aberto.</p>`, cancelar + pBt("Salvar acesso", "cx-salvar-acesso"), true);
    }
    if (j.tipo === "sucesso") {
      const c = colab(j.id);
      const linha = (rot: string, v: string) => `<div class="cx-campo-c"><span class="cx-rot">${rot}</span><span class="cx-copia"><input class="campo" value="${h(v)}" readonly /><button type="button" class="cx-bt p" data-a="cx-copiar-texto" data-v="${h(v)}">copiar</button></span></div>`;
      const corpo = `${linha("Nome", c?.nome || "")}${linha("E-mail", c?.email || "")}${j.link ? linha("Link", j.link) : ""}
        <div class="cx-msg-cab"><span class="cx-rot">Mensagem</span><button type="button" class="cx-link" data-a="cx-msgs" data-v="${j.modelo}">Editar modelo</button></div>
        <textarea class="campo cx-texto" rows="11" data-cx-sucesso>${h(j.texto)}</textarea>
        <p class="cx-nota">Dá para copiar de novo quando quiser: menu ⋯ do colaborador → Copiar acesso.${j.modelo === "link" ? " Enquanto a pessoa não entrar, cada cópia gera um link novo (o anterior deixa de valer)." : ""}</p>`;
      return caixa(j.titulo, j.modelo === "link" ? "Mande para a pessoa: ela abre o link, o e-mail já vem reconhecido e ela cria a senha." : j.modelo === "email" ? "O convite foi para o e-mail da pessoa. Mande também esta mensagem avisando." : "Mande para a pessoa: ela entra pelo link com o e-mail e a senha dela.", corpo, `<button type="button" class="cx-bt" data-a="cx-whats">Enviar pelo WhatsApp</button>` + pBt("Copiar acesso", "cx-copiar-msg"));
    }
    if (j.tipo === "opcoes") {
      const c = colab(j.id); if (!c) return "";
      const op = (a: string, t: string, d: string, cls = "", extra = "") => `<button type="button" class="cx-op ${cls}" data-a="${a}" data-id="${c.id}"${extra}><b>${t}</b><span>${d}</span></button>`;
      const n = sessAbertas[c.id] || 0;
      const sit = c.dono ? "" : `<div class="cx-op cx-sit"><b>Situação</b><span class="cx-sit-bts" role="group" aria-label="Situação de ${h(c.nome)}">
          <button type="button" class="verde" data-a="cx-ativar" data-id="${c.id}" aria-pressed="${!c.bloqueado}">Ativo</button>
          <button type="button" class="amar" data-a="cx-bloquear" data-id="${c.id}" aria-pressed="${c.bloqueado}">Bloquear</button>
          ${c.eu ? "" : `<button type="button" class="verm" data-a="cx-remover" data-id="${c.id}" aria-pressed="false">Remover</button>`}</span></div>`;
      const corpo = [
        op("cx-dados-perfil", "Editar dados | Perfil pessoal", "Nome, celular / WhatsApp, e-mail e foto."),
        op("cx-dados-coment", "Editar dados | Perfil comentários", "Nome e foto que os alunos veem nas respostas."),
        c.dono ? "" : op("cx-acesso", "Editar acesso", "Tipo de acesso, o que pode ver ou editar em cada tela e os produtos."),
        op("cx-copiar", "Copiar dados de acesso", c.pendente && !c.dono ? "Gera um link novo de convite (o anterior deixa de valer)." : "Nome, e-mail e endereço do painel para mandar."),
        op("cx-reenviar", "Reenviar dados de acesso", "Confere a mensagem e envia pelo WhatsApp e/ou e-mail."),
        c.pendente && !c.dono ? "" : op("cx-link-senha", "Copiar link de nova senha", "Para quem esqueceu a senha."),
        op("cx-reenviar-email", c.pendente && !c.dono ? "Reenviar convite por e-mail" : "Enviar link de nova senha por e-mail", "Vai para o e-mail da pessoa."),
        op("cx-ver-ficha", "Ver atividade", "O que a pessoa fez, o que pode fazer e a segurança dela."),
        op("cx-ver-historico", "Ver histórico de acesso", "Quando entrou, telas abertas e alterações."),
        c.eu ? "" : op("cx-sessoes", "Encerrar sessões abertas", n ? `${n} ${n === 1 ? "aparelho conectado" : "aparelhos conectados"}. A pessoa precisa entrar de novo com e-mail e senha.` : "Nenhum aparelho conectado agora.", n ? "" : "off", n ? "" : " disabled"),
        sit,
      ].join("");
      return caixa(c.nome, c.email + (c.funcao ? " · " + c.funcao : ""), `<div class="cx-ops">${corpo}</div>`, "");
    }
    if (j.tipo === "reenviar") {
      const c = colab(j.id); if (!c) return "";
      const cel = D.celular(c.id);
      const linha = (rot: string, v: string) => `<div class="cx-campo-c"><span class="cx-rot">${rot}</span><span class="cx-copia"><input class="campo" value="${h(v)}" readonly /><button type="button" class="cx-bt p" data-a="cx-copiar-texto" data-v="${h(v)}">copiar</button></span></div>`;
      const fone = cel ? "+55 " + cel.replace(/^(\d{2})(\d{4,5})(\d{4})$/, "($1) $2-$3") : "";
      const corpo = `<div class="cx-duas">${linha("Nome", c.nome)}${linha("E-mail", c.email)}</div>${fone ? linha("Celular / WhatsApp", fone) : ""}${j.link ? linha("Link de convite", j.link) : ""}
        <div class="cx-msg-cab"><span class="cx-rot">Mensagem (pode editar)</span><button type="button" class="cx-link" data-a="cx-msgs" data-v="${j.link ? "link" : "ja"}">Editar modelo</button></div>
        <textarea class="campo cx-texto" rows="10" data-cx-sucesso>${h(j.texto)}</textarea>
        <span class="cx-rot">Enviar por</span>
        <div class="cx-canais">
          <button type="button" class="cx-canal" data-a="cx-canal" data-v="whats" aria-pressed="${j.whats}"><b>WhatsApp</b><span>${cel ? h(fone) : "Sem celular cadastrado: abre o WhatsApp para você escolher o contato."}</span></button>
          <button type="button" class="cx-canal" data-a="cx-canal" data-v="email" aria-pressed="${j.email}"${c.email.endsWith(".invalid") ? " disabled" : ""}><b>E-mail</b><span>${c.email.endsWith(".invalid") ? "Esta pessoa não tem e-mail válido." : "E-mail do sistema com o link para " + (c.pendente && !c.dono ? "criar" : "trocar") + " a senha."}</span></button>
        </div>
        <p class="cx-nota">Enquanto a API do WhatsApp não estiver configurada, o WhatsApp abre com a mensagem pronta para você tocar em enviar. O e-mail usa o texto padrão do sistema (a mensagem acima vai pelo WhatsApp).</p>`;
      return caixa("Reenviar dados de acesso", c.email, corpo, cancelar + pBt("Enviar agora", "cx-enviar-agora", "ouro", (!j.whats && !j.email) ? "disabled" : ""), true);
    }
    if (j.tipo === "msgs") {
      const k = j.aba;
      const exemplo = preencher(f.msg[k] || "", { nome: "Maria Silva", email: "maria@exemplo.com", produtos: null }, painelUrl() + "#/convite?t=…");
      const corpo = `<div class="cx-modo">${ABAS_MSG.map(([v, t]) => `<button type="button" data-a="cx-msg-aba" data-v="${v}" aria-pressed="${k === v}">${t}</button>`).join("")}</div>
        <p class="cx-nota">É o texto do “Copiar acesso” e do “Enviar pelo WhatsApp”. Variáveis: <code>{nome}</code> <code>{primeiro_nome}</code> <code>{email}</code> <code>{link}</code> <code>{painel}</code> <code>{dashboards}</code> ({link} = link de convite da pessoa; {dashboards} = os produtos que ela vê)</p>
        <textarea class="campo cx-texto" rows="10" data-cx-msg="${k}">${h(f.msg[k] || "")}</textarea>
        <div class="cx-msg-cab"><span class="cx-nota">Prévia com um exemplo:</span><button type="button" class="cx-link" data-a="cx-msg-padrao" data-v="${k}">Voltar ao padrão</button></div>
        <pre class="cx-previa">${h(exemplo)}</pre>`;
      return caixa("Editar mensagens de acesso", "", corpo, cancelar + pBt("Salvar mensagens", "cx-msg-salvar"));
    }
    if (j.tipo === "dados") {
      const c = colab(j.id); if (!c) return "";
      return caixa("Editar dados", c.email, `<label><span class="cx-rot">Nome</span><input class="campo" data-cx="nomeDados" value="${h(f.nomeDados)}" maxlength="80" /></label>`, cancelar + pBt("Salvar", "cx-salvar-dados"));
    }
    if (j.tipo === "linksenha") {
      const c = colab(j.id); if (!c) return "";
      const corpo = `<p class="cx-txt">Mande este link para <b>${h(c.nome)}</b>. A pessoa abre, confirma o e-mail <b>${h(c.email)}</b> e cria a senha. Vale por 7 dias e funciona uma vez só (gerar outro cancela este).</p>
        <span class="cx-copia"><input class="campo" value="${h(j.link)}" readonly /><button type="button" class="cx-bt p" data-a="cx-copiar-texto" data-v="${h(j.link)}" data-ok="Link copiado!">Copiar</button></span>`;
      return caixa("Link de nova senha", "", corpo, `<button type="button" class="cx-bt" data-a="cx-fechar">Fechar</button><button type="button" class="cx-bt ouro" data-a="cx-whats-link" data-v="${h(j.link)}">Enviar pelo WhatsApp</button>`);
    }
    if (j.tipo === "pedir2fa") {
      const nomes = j.ids.map((id) => colab(id)?.nome).filter(Boolean) as string[];
      const corpo = `<p class="cx-txt">${nomes.length === 1 ? "Mensagem para " + h(nomes[0]) : "Para " + nomes.length + " pessoas: " + h(nomes.join(", "))}. Copie e envie pelo WhatsApp ou como preferir. Ativar é a própria pessoa quem faz, em Minha segurança.</p>
        <textarea class="campo cx-texto" rows="11" data-cx-sucesso>${h(j.texto)}</textarea>`;
      return caixa("Pedir para ativar a verificação em 2 etapas", "", corpo, `<button type="button" class="cx-bt" data-a="cx-whats">Enviar pelo WhatsApp</button>` + pBt("Copiar mensagem", "cx-copiar-msg"));
    }
    if (j.tipo === "confirmar") {
      const c = colab(j.id); if (!c) return "";
      if (j.oque === "sessoes") return caixa("Encerrar as sessões de " + c.nome + "?", "", `<p class="cx-txt">A pessoa sai do painel em todos os aparelhos e precisa entrar de novo com e-mail e senha. O acesso dela continua o mesmo.</p>`, cancelar + pBt("Encerrar sessões", "cx-sessoes-ok", "verm", `data-id="${c.id}"`));
      return j.oque === "bloquear"
        ? caixa("Bloquear " + c.nome + "?", "", `<p class="cx-txt">A pessoa perde o acesso na hora (mesmo com o painel aberto) e não consegue mais entrar. Os dados e o cadastro continuam; dá para ativar de novo quando quiser.</p>`, cancelar + pBt("Bloquear", "cx-bloquear-ok", "verm", `data-id="${c.id}"`))
        : caixa("Remover " + c.nome + "?", "", `<p class="cx-txt">A pessoa perde o acesso ao painel na hora. Esta ação não pode ser desfeita.</p>`, `<button type="button" class="cx-bt" data-a="cx-fechar">Não remover</button>` + pBt("Sim, remover", "cx-remover-ok", "verm", `data-id="${c.id}"`));
    }
    return "";
  }

  /* ---------- ações ---------- */
  function areasDoForm() { return f.tipo === "personalizado" ? Object.fromEntries(Object.entries(f.areas).filter(([, v]) => v)) : {}; }
  function abrirAcesso(c: Colab) {
    f = vazio(); f.tipo = c.acesso || "personalizado"; f.areas = { ...(c.areas || {}) }; f.prodTodos = !c.produtos; f.prods = c.produtos ? [...c.produtos] : [];
    jan = { tipo: "acesso", id: c.id };
  }
  async function exec(fn: () => Promise<void>) {
    if (ocupado) return; ocupado = true; D.render();
    erroJan = "";
    try { await fn(); } catch (e) { const m = e instanceof Error ? e.message : "Não foi possível concluir agora."; D.toast(m); if (jan) erroJan = m; }
    ocupado = false; D.render();
  }
  async function copiarTexto(t: string, ok = "Copiado.") {
    try { await navigator.clipboard.writeText(t); D.toast(ok); } catch { D.toast("Selecione o texto e copie."); }
  }
  async function abrirCopiar(c: Colab, titulo?: string, linkPronto?: string | null) {
    let link: string | null = linkPronto ?? null, modelo = "ja";
    if (c.dono) modelo = "ja";
    else if (linkPronto === undefined && c.pendente) { const r = await D.chamar("colaboradores", { acao: "gerar_link", id: c.id }); link = (r.link as string) || null; }
    if (!c.dono && c.pendente) modelo = link ? "link" : "email";
    jan = { tipo: "sucesso", id: c.id, titulo: titulo || "Acesso de " + c.nome, link, modelo, texto: preencher(msgs[modelo], c, link) };
  }

  function avisoNovo(m: string) { D.toast(m); erroJan = m; D.render(); }
  function acao(a: string, d: Record<string, string>, el: HTMLElement | null, alvo: EventTarget | null = null): boolean {
    if (!a.startsWith("cx-")) { if (pop) { pop = null; } return false; }
    if (a !== "cx-status") pop = null;
    switch (a) {
      case "cx-fechar": jan = null; break;
      case "cx-aba": aba = d.v as typeof aba; ficha = null; break;
      case "cx-ficha": case "cx-ver-ficha": ficha = d.id; fichaAba = "atividade"; fichaTipo = ""; jan = null; scrollTo(0, 0); break;
      case "cx-ficha-fechar": ficha = null; break;
      case "cx-ficha-aba": fichaAba = d.v as typeof fichaAba; break;
      case "cx-filtro": filtro = d.v; break;
      case "cx-ver-atividade": aba = "atividade"; at = { pessoa: "", tipo: "", per: "hoje", aluno: "" }; break;
      case "cx-pedir2fa": {
        const ids = d.id ? [d.id] : semFa().map((c) => c.id);
        const um = ids.length === 1 ? colab(ids[0]) : null;
        const texto = um ? preencher(MSG_2FA, um, null) : MSG_2FA.replace("Oi, {primeiro_nome}! Tudo bem?", "Oi, pessoal! Tudo bem?").replace(/\{painel\}/g, painelUrl());
        jan = { tipo: "pedir2fa", ids, texto }; break;
      }
      case "cx-sessoes": jan = { tipo: "confirmar", id: d.id, oque: "sessoes" }; break;
      case "cx-sessoes-ok": void exec(async () => { const n = await D.rpc("encerrar_sessoes_de", { p_id: d.id }); jan = null; D.toast(Number(n) ? "Sessões encerradas." : "Não havia sessão aberta."); await lerSessoes(); }); break;
      case "cx-exportar": exportar(d.id); return true;
      case "cx-fechar-fundo": if (alvo !== el) return true; jan = null; break;
      case "cx-novo": f = vazio(); erroJan = ""; jan = { tipo: "novo" }; break;
      case "cx-fn": f.funcao = d.v; if (d.v !== "__outro") f.funcaoOutro = ""; break;
      case "cx-com": f.com = !f.com; break;
      case "cx-tirar-foto": if (d.v === "foto") f.foto = ""; else f.fotoCom = ""; break;
      case "cx-modo": f.modo = d.v; break;
      case "cx-tipo": f.tipo = d.v; break;
      case "cx-area": { const [k, v] = d.v.split("|"); f.areas[k] = v; break; }
      case "cx-grupo": { const [g, v] = d.v.split("|"); (AREAS_GRUPOS.find(([n]) => n === g)?.[1] || []).forEach(([k]) => { f.areas[k] = v; }); break; }
      case "cx-prodtodos": f.prodTodos = d.v === "1"; break;
      case "cx-acesso": { const c = colab(d.id); if (c && !c.dono) abrirAcesso(c); break; }
      case "cx-opcoes": jan = { tipo: "opcoes", id: d.id }; break;
      case "cx-dados": case "cx-dados-perfil": case "cx-dados-coment": { const c = colab(d.id); jan = null; if (c) D.editarMembro({ ...c, areas: { ...(c.areas || {}) }, produtos: c.produtos ? [...c.produtos] : null }, a === "cx-dados-coment" ? "coment" : "perfil"); return true; }
      case "cx-reenviar": { const c = colab(d.id); if (c) void exec(async () => { await abrirCopiar(c); const s0 = jan as Jan | null; if (s0?.tipo === "sucesso") jan = { tipo: "reenviar", id: c.id, link: s0.link, texto: s0.texto, whats: true, email: false }; }); break; }
      case "cx-canal": { const j = jan; if (j?.tipo === "reenviar") { const t = document.querySelector<HTMLTextAreaElement>("[data-cx-sucesso]"); if (t) j.texto = t.value; if (d.v === "whats") j.whats = !j.whats; else j.email = !j.email; } break; }
      case "cx-enviar-agora": {
        const j = jan; if (j?.tipo !== "reenviar") break;
        const c = colab(j.id); if (!c) break;
        const t = document.querySelector<HTMLTextAreaElement>("[data-cx-sucesso]")?.value ?? j.texto;
        if (j.whats) { const cel = D.celular(c.id); window.open("https://wa.me/" + (cel ? "55" + cel : "") + "?text=" + encodeURIComponent(t), "_blank", "noopener"); }
        if (j.email) void exec(async () => { await D.chamar("colaboradores", { acao: "enviar_link_senha", id: c.id }); jan = null; D.toast(j.whats ? "WhatsApp aberto e e-mail enviado." : "E-mail enviado."); });
        else { jan = null; D.toast("WhatsApp aberto com a mensagem."); }
        break;
      }
      case "cx-status": { if (pop?.id === d.id) { pop = null; break; } const r = el?.getBoundingClientRect(); if (r) pop = { id: d.id, x: Math.max(8, Math.min(r.left, innerWidth - 200)), y: r.bottom + 100 > innerHeight ? Math.max(8, r.top - 96) : r.bottom + 6 }; break; }
      case "cx-ativar": { const c = colab(d.id); if (c && c.bloqueado) void exec(async () => { await D.chamar("colaboradores", { acao: "ativar", id: c.id }); D.toast("Colaborador ativo de novo."); await recarregar(); }); break; }
      case "cx-bloquear": { const c = colab(d.id); if (c && !c.bloqueado && !c.dono) jan = { tipo: "confirmar", id: c.id, oque: "bloquear" }; break; }
      case "cx-bloquear-ok": void exec(async () => { await D.chamar("colaboradores", { acao: "bloquear", id: d.id }); jan = null; D.toast("Colaborador bloqueado."); await recarregar(); }); break;
      case "cx-remover": jan = { tipo: "confirmar", id: d.id, oque: "remover" }; break;
      case "cx-remover-ok": void exec(async () => { await D.chamar("colaboradores", { acao: "remover", id: d.id }); jan = null; ficha = null; D.toast("Colaborador removido!"); await recarregar(); }); break;
      case "cx-copiar": { const c = colab(d.id); if (c) void exec(async () => { await abrirCopiar(c); }); break; }
      case "cx-copiar-texto": void copiarTexto(d.v, d.ok || "Copiado."); return true;
      case "cx-whats-link": { const c = jan?.tipo === "linksenha" ? colab(jan.id) : null; window.open("https://wa.me/" + (c && D.celular(c.id) ? "55" + D.celular(c.id) : "") + "?text=" + encodeURIComponent((c ? "Olá, " + c.nome.split(/\s+/)[0] + "! " : "") + "Crie a sua nova senha do painel AION neste link (vale 7 dias, funciona uma vez): " + d.v), "_blank", "noopener"); return true; }
      case "cx-reenviar-email": { const c = colab(d.id); if (c) void exec(async () => { const r = await D.chamar("colaboradores", { acao: "reenviar", id: c.id }); jan = null; D.toast(r.pendente ? "Convite reenviado!" : "Enviamos um link para a pessoa definir uma nova senha."); }); break; }
      case "cx-hpessoa": at.pessoa = at.pessoa === d.id ? "" : d.id; break;
      case "cx-ver-historico": aba = "atividade"; ficha = null; jan = null; at = { pessoa: d.id, tipo: "", per: "7", aluno: "" }; scrollTo(0, 0); break;
      case "cx-copiar-msg": { const t = (document.querySelector<HTMLTextAreaElement>("[data-cx-sucesso]")?.value) ?? (jan?.tipo === "sucesso" ? jan.texto : ""); void copiarTexto(t, "Acesso copiado! Agora é só colar e enviar."); return true; }
      case "cx-whats": { const t = (document.querySelector<HTMLTextAreaElement>("[data-cx-sucesso]")?.value) ?? ""; window.open("https://wa.me/?text=" + encodeURIComponent(t), "_blank", "noopener"); return true; }
      case "cx-link-senha": void exec(async () => { const r = await D.chamar("colaboradores", { acao: "link_senha", id: d.id }); jan = { tipo: "linksenha", id: d.id, link: String(r.link || "") }; }); break;
      case "cx-enviar-senha": void exec(async () => { await D.chamar("colaboradores", { acao: "enviar_link_senha", id: d.id }); jan = null; D.toast("Link de nova senha enviado por e-mail."); }); break;
      case "cx-msgs": f = vazio(); jan = { tipo: "msgs", aba: d.v || "link" }; break;
      case "cx-msg-aba": if (jan?.tipo === "msgs") jan.aba = d.v; break;
      case "cx-msg-padrao": f.msg[d.v] = MENSAGENS_PADRAO[d.v]; break;
      case "cx-msg-salvar": void exec(async () => { await D.salvarMensagens(f.msg); msgs = { ...MENSAGENS_PADRAO, ...f.msg }; jan = null; D.toast("Mensagens salvas"); }); break;
      case "cx-salvar-dados": { const j = jan; if (j?.tipo !== "dados") break; if (!f.nomeDados.trim()) { D.toast("Escreva o nome."); return true; } void exec(async () => { await D.chamar("colaboradores", { acao: "salvar_nome", id: j.id, nome: f.nomeDados.trim() }); jan = null; D.toast("Colaborador editado com sucesso!"); await recarregar(); }); break; }
      case "cx-salvar-acesso": { const j = jan; if (j?.tipo !== "acesso") break; void exec(async () => { await D.chamar("colaboradores", { acao: "salvar_acesso", id: j.id, acesso: f.tipo, areas: areasDoForm(), produtos: f.prodTodos ? null : f.prods }); jan = null; D.toast("Acesso atualizado. Já vale para a pessoa, na hora."); await recarregar(); }); break; }
      case "cx-criar": {
        const funcao = f.funcao === "__outro" ? f.funcaoOutro.trim() : f.funcao;
        const nomeTodo = (f.nome.trim() + " " + f.snome.trim()).trim();
        if (!f.nome.trim()) { avisoNovo("O nome é obrigatório"); return true; }
        if (!f.snome.trim()) { avisoNovo("Preencha o sobrenome."); return true; }
        if (nomeTodo.length < 3 || nomeTodo.length > 50) { avisoNovo("O nome deve ter entre 3 e 50 caracteres"); return true; }
        { const r = D.conferirCel(f.cel); if (r[0] !== "ok") { avisoNovo("Celular / WhatsApp: " + r[1]); return true; } }
        if (!f.email.trim()) { avisoNovo("O e-mail é obrigatório"); return true; }
        if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(f.email.trim())) { avisoNovo("O e-mail deve ser válido"); return true; }
        if (f.com && f.nomeCom.trim() && (f.nomeCom.trim().length < 2 || f.nomeCom.trim().length > 60)) { avisoNovo("O nome para comentários precisa ter de 2 a 60 letras."); return true; }
        if (!f.prodTodos && !f.prods.length) { avisoNovo("Escolha pelo menos um produto, ou marque Todos os produtos."); return true; }
        void exec(async () => {
          const r = await D.chamar("colaboradores", { acao: "convidar", modo: f.modo, nome: nomeTodo, email: f.email.trim(), funcao, acesso: f.tipo, areas: areasDoForm(), produtos: f.prodTodos ? null : f.prods });
          const nid = String(r.id);
          // Contato, foto e perfil dos comentários: se algo falhar, o cadastro continua e avisa.
          try { await D.rpc("salvar_contato_colaborador", { p_id: nid, p_celular: f.cel.replace(/\D/g, ""), p_email: f.email.trim().toLowerCase(), p_obs: "" }); } catch { D.toast("Cadastro feito, mas o celular não foi salvo. Edite os dados da pessoa."); }
          if (f.foto) try { await D.rpc("salvar_foto_aluna", { p_aluna: nid, p_foto: f.foto, p_original: null, p_ajuste: null }); } catch { /* foto é opcional */ }
          if (f.com && (f.nomeCom.trim() || f.fotoCom)) try { await D.rpc("salvar_perfil_comentario", { p_id: nid, p_nome: f.nomeCom.trim(), p_foto: f.fotoCom || null }); } catch { /* opcional */ }
          await recarregar();
          const c = colab(String(r.id));
          if (c) await abrirCopiar(c, "Cadastro realizado com sucesso!", (r.link as string) || null);
          else jan = null;
        });
        break;
      }
      case "cx-fn-ok": { const v = (document.querySelector<HTMLInputElement>(`[data-cx-fn="${d.id}"]`)?.value || "").trim().slice(0, 40); if (!v) { D.toast("Escreva a função."); return true; } outroFn = ""; void salvarFuncao(d.id, v); break; }
      default: return false;
    }
    D.render();
    return true;
  }
  async function recarregar() { try { lista = ((await D.rpc("colaboradores_lista")) as Colab[]) || []; } catch { /* mantém */ } void lerSessoes(); }
  async function lerSessoes() { try { sessAbertas = ((await D.rpc("equipe_sessoes_abertas")) as Record<string, number>) || {}; D.render(); } catch { /* sem a contagem */ } }
  async function salvarFuncao(id: string, v: string) {
    try { await D.chamar("colaboradores", { acao: "salvar_funcao", id, funcao: v }); const c = colab(id); if (c) c.funcao = v; D.toast("Colaborador editado com sucesso!"); }
    catch (e) { D.toast(e instanceof Error ? e.message : "Não foi possível salvar."); }
    D.render();
  }

  /** Digitação e escolhas nos campos (sem redesenhar a cada tecla). */
  /** Foto escolhida: recorta no centro, quadrada, 400 px, JPEG. */
  function lerFoto(arq: File, onde: "foto" | "fotoCom") {
    if (!/^image\/(jpeg|png|webp)$/.test(arq.type)) { D.toast("Use JPG, PNG ou WEBP."); return; }
    if (arq.size > 8e6) { D.toast("Foto grande demais (máximo 8 MB)."); return; }
    const img = new Image(); const url = URL.createObjectURL(arq);
    img.onload = () => {
      const lado = Math.min(img.width, img.height), cv = document.createElement("canvas"); cv.width = cv.height = 400;
      cv.getContext("2d")!.drawImage(img, (img.width - lado) / 2, (img.height - lado) / 2, lado, lado, 0, 0, 400, 400);
      f[onde] = cv.toDataURL("image/jpeg", 0.85); URL.revokeObjectURL(url); D.render();
    };
    img.onerror = () => { URL.revokeObjectURL(url); D.toast("Não foi possível ler esta imagem."); };
    img.src = url;
  }
  function campo(el: HTMLElement): boolean {
    const t = el as HTMLInputElement;
    if (t.dataset.cxArq) { const a = t.files?.[0]; if (a) lerFoto(a, t.dataset.cxArq as "foto" | "fotoCom"); t.value = ""; return true; }
    if (t.dataset.cx) {
      const k = t.dataset.cx as "nome" | "snome" | "cel" | "nomeCom" | "email" | "funcao" | "funcaoOutro" | "nomeDados";
      f[k] = t.value;
      if (k === "funcao") D.render();
      return true;
    }
    if (t.dataset.cxMsg) { f.msg[t.dataset.cxMsg] = t.value; const pv = document.querySelector(".cx-previa"); if (pv) pv.textContent = preencher(t.value, { nome: "Maria Silva", email: "maria@exemplo.com", produtos: null }, painelUrl() + "#/convite?t=…"); return true; }
    if (t.dataset.cxProdtodos !== undefined) { f.prods = t.checked ? D.produtos().map((p) => p.id) : []; D.render(); return true; }
    if (t.dataset.cxProd) { const id = t.dataset.cxProd; f.prods = t.checked ? [...new Set([...f.prods, id])] : f.prods.filter((x) => x !== id); D.render(); return true; }
    if (t.dataset.cxSucesso !== undefined) { if (jan?.tipo === "sucesso") jan.texto = t.value; return true; }
    if (t.dataset.cxBusca !== undefined) { busca = t.value; const pos = t.selectionStart; D.render(); const n = document.querySelector<HTMLInputElement>("[data-cx-busca]"); if (n) { n.focus(); try { n.setSelectionRange(pos, pos); } catch { /* */ } } return true; }
    if (t.dataset.cxOrdem !== undefined) { ordem = t.value; D.render(); return true; }
    if (t.dataset.cxFichatipo !== undefined) { fichaTipo = t.value; D.render(); return true; }
    if (t.dataset.cxAt) {
      const k = t.dataset.cxAt as keyof typeof at; at[k] = t.value; D.render();
      if (k === "aluno") { const n = document.querySelector<HTMLInputElement>('[data-cx-at="aluno"]'); if (n) { n.focus(); n.setSelectionRange(n.value.length, n.value.length); } }
      return true;
    }
    if (t.dataset.cxFuncao) {
      const id = t.dataset.cxFuncao;
      if (t.value === "__outro") { outroFn = id; D.render(); setTimeout(() => document.querySelector<HTMLInputElement>(`[data-cx-fn="${id}"]`)?.focus(), 30); }
      else if (t.value) void salvarFuncao(id, t.value);
      return true;
    }
    return false;
  }
  function exportar(id?: string) {
    const itens = id ? acoesDe(id) : filtrarAtividade();
    const esc = (v: string) => '"' + String(v ?? "").replace(/"/g, '""') + '"';
    const csv = "\ufeffQuando;Quem;O que fez;Aluno;Tipo\n" + itens.map((x) => [dataHora(x.quando), x.quem, x.texto, D.nomeAluno(x.aluna), tipoDe(x.texto).map((k) => TIPOS_AT.find(([t]) => t === k)?.[1]).join(", ")].map(esc).join(";")).join("\n");
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
    a.download = "atividade-equipe" + (id ? "-" + (colab(id)?.nome || "").toLowerCase().replace(/\s+/g, "-") : "") + ".csv";
    document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 2000);
    D.toast(itens.length + (itens.length === 1 ? " ação exportada." : " ações exportadas."));
  }
  function fecharPop() { if (pop) { pop = null; D.render(); } }
  /** Depois de cadastrar pela janela "Adicionar membro": abre o "Cadastro realizado com sucesso!". */
  async function abrirSucesso(id: string, link: string | null) {
    await recarregar(); const c = colab(id);
    if (c) await abrirCopiar(c, "Cadastro realizado com sucesso!", link);
    D.render();
  }
  return { tela, janela, acao, campo, fecharPop, abrirSucesso, porId: (id: string) => colab(id), recarregar: () => { lista = null; }, abrirFicha: (id: string) => { ficha = id; fichaAba = "atividade"; }, temJanela: () => !!jan };
}
