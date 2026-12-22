/*
 * Tela de entrada do app (Experiência do aluno → Menu inicial, 0156).
 * O painel grava em `configuracoes.entrada`; o app lê pela função
 * `entrada_publica()` (antes do login). Campo vazio = o visual de sempre.
 */
export type Entrada = Partial<Record<keyof typeof ENTRADA_PADRAO, string>>;

/** Os textos de sempre (o que aparece quando o campo fica vazio). */
export const ENTRADA_PADRAO = {
  logo: "", logoTam: "", sobre: "Mentoria", frase1: "CAMINHO DO DESBLOQUEIO", frase2: "PARA BÊNÇÃOS ILIMITADAS",
  titulo: "Bem-vindo(a)", rotNome: "Seu nome", rotCodigo: "Seu código", phNome: "Digite seu nome", phCodigo: "Digite seu código",
  botaoTexto: "Entrar na mentoria", nota: "Acesso reservado aos alunos da mentoria.",
  selo1: "Acesso protegido", selo2: "Dados privados", selo3: "Turma verificada", selos: "sim",
  fundo: "", sobreCor: "", fraseCor: "", fraseTam: "", cartaoFundo: "", cartaoBorda: "", tituloCor: "", rotCor: "",
  campoFundo: "", campoBorda: "", campoTexto: "", botaoFundo: "", botaoTextoCor: "", notaCor: "", selosCor: "",
};

/** Texto de um campo (vazio = o padrão). */
export const txtEntrada = (e: Entrada, k: keyof typeof ENTRADA_PADRAO) => {
  const v = (e[k] ?? "").toString().trim();
  return v || ENTRADA_PADRAO[k];
};

const cor = (v?: string) => (/^#[0-9a-f]{6}$/i.test(v || "") ? v! : "");
const num = (v: string | undefined, min: number, max: number) => { const n = Number(v); return Number.isFinite(n) && n >= min && n <= max ? n : 0; };

/** Só o que foi mudado vira CSS; o resto continua o visual do app. */
export function cssEntrada(e: Entrada): string {
  const r: string[] = [];
  const add = (sel: string, decl: string) => r.push(`html ${sel}{${decl}}`);
  if (cor(e.fundo)) add(".entrada", `background:${cor(e.fundo)}!important`);
  const lt = num(e.logoTam, 40, 260);
  if (lt) add(".ent-logo", `height:${lt}px!important;width:auto!important;aspect-ratio:1.36/1`);
  if (cor(e.sobreCor)) add(".ent-sobre", `color:${cor(e.sobreCor)}!important`);
  if (cor(e.fraseCor)) add(".ent-nome", `color:${cor(e.fraseCor)}!important`);
  const ft = num(e.fraseTam, 12, 40);
  if (ft) add(".ent-nome", `font-size:${ft}px!important`);
  if (cor(e.cartaoFundo)) add(".ent-cartao", `background:${cor(e.cartaoFundo)}!important`);
  if (cor(e.cartaoBorda)) add(".ent-cartao", `border-color:${cor(e.cartaoBorda)}!important`);
  if (cor(e.tituloCor)) add(".ent-cartao h1", `color:${cor(e.tituloCor)}!important`);
  if (cor(e.rotCor)) add(".ent-rot", `color:${cor(e.rotCor)}!important`);
  if (cor(e.campoFundo)) add(".ent-campo input", `background:${cor(e.campoFundo)}!important`);
  if (cor(e.campoBorda)) add(".ent-campo input", `border-color:${cor(e.campoBorda)}!important`);
  if (cor(e.campoTexto)) { add(".ent-campo input", `color:${cor(e.campoTexto)}!important`); add(".ent-campo input::placeholder", `color:${cor(e.campoTexto)}!important;opacity:.6`); }
  if (cor(e.botaoFundo)) add(".ent-entrar", `background:${cor(e.botaoFundo)}!important`);
  if (cor(e.botaoTextoCor)) add(".ent-entrar", `color:${cor(e.botaoTextoCor)}!important`);
  if (cor(e.notaCor)) add(".ent-nota", `color:${cor(e.notaCor)}!important`);
  if (cor(e.selosCor)) add(".ent-selos span, html .ent-selos i", `color:${cor(e.selosCor)}!important;border-color:${cor(e.selosCor)}!important`);
  return r.join("");
}
