/*
 * Tela de entrada do app (Experiência do aluno → Menu inicial, 0156).
 * O painel grava em `configuracoes.entrada`; o app lê pela função
 * `entrada_publica()` (antes do login). Campo vazio = o visual de sempre.
 * Estilo dos textos (`est`) e visual das partes (`vis`) seguem o desenho da
 * "Aparência do card" dos produtos.
 */
export interface EstTexto { f: string; t: number; n: boolean; i: boolean; a: string; c: string; sh: boolean; shc: string; shb: number; sho: number }
export interface VisParte { tipo?: string; fundo2?: string; ang?: number; img?: string; imgInfo?: string; esc?: number; fundo: string; borda: string; esp: number; raio: number; sh: boolean; shc: string; shx: number; shy: number; shb: number; sho: number; largura?: string; icone?: boolean }
export type Entrada = Partial<Record<keyof typeof ENTRADA_PADRAO, string>> & { est?: Record<string, Partial<EstTexto>>; vis?: Record<string, Partial<VisParte>> };

/** Os textos de sempre (o que aparece quando o campo fica vazio). */
export const ENTRADA_PADRAO = {
  logo: "", logoTam: "", sobre: "Mentoria", frase1: "CAMINHO DO DESBLOQUEIO", frase2: "PARA BÊNÇÃOS ILIMITADAS",
  titulo: "Bem-vindo(a)", rotNome: "Seu nome", rotCodigo: "Seu código", phNome: "Digite seu nome", phCodigo: "Digite seu código",
  botaoTexto: "Entrar na mentoria", nota: "Acesso reservado aos alunos da mentoria.",
  selo1: "Acesso protegido", selo2: "Dados privados", selo3: "Turma verificada", selos: "sim",
};

/** Os textos que têm "Aa Estilo" (com o visual de sempre do app como padrão). */
export const EST_BASE: Record<string, EstTexto & { nome: string; sel: string }> = {
  sobre: { nome: "Nome da mentoria", sel: ".ent-sobre", f: "Lato", t: 12, n: false, i: false, a: "center", c: "#e8e6e1", sh: false, shc: "#000000", shb: 6, sho: 40 },
  frase: { nome: "Frase", sel: ".ent-nome", f: "Cormorant Garamond", t: 24, n: false, i: false, a: "center", c: "#e8cf9a", sh: false, shc: "#000000", shb: 6, sho: 40 },
  titulo: { nome: "Título do card", sel: ".ent-cartao h1", f: "Lato", t: 28, n: true, i: false, a: "center", c: "#f4f1ea", sh: false, shc: "#000000", shb: 6, sho: 40 },
  rotulos: { nome: "Rótulos dos campos", sel: ".ent-rot", f: "Lato", t: 16, n: true, i: false, a: "left", c: "#c9c5bd", sh: false, shc: "#000000", shb: 6, sho: 40 },
  campos: { nome: "Texto dos campos", sel: ".ent-campo input", f: "Lato", t: 18, n: false, i: false, a: "left", c: "#e8e6e1", sh: false, shc: "#000000", shb: 6, sho: 40 },
  botao: { nome: "Texto do botão", sel: ".ent-entrar", f: "Lato", t: 18, n: true, i: false, a: "center", c: "#1a1408", sh: false, shc: "#000000", shb: 6, sho: 40 },
  nota: { nome: "Frase embaixo do botão", sel: ".ent-nota", f: "Lato", t: 14, n: false, i: false, a: "center", c: "#8a8378", sh: false, shc: "#000000", shb: 6, sho: 40 },
  selos: { nome: "Selos", sel: ".ent-selos span", f: "Lato", t: 12, n: false, i: false, a: "center", c: "#c9c5bd", sh: false, shc: "#000000", shb: 6, sho: 40 },
};

/** As partes com "Editar" (fundo, borda, cantos, sombra…). */
export const VIS_BASE: Record<string, VisParte & { nome: string; sub: string; sel: string }> = {
  tela: { nome: "Fundo da tela", sub: "Cor de fundo da tela de entrada", sel: ".entrada", fundo: "#000000", borda: "#000000", esp: 0, raio: 0, sh: false, shc: "#000000", shx: 0, shy: 0, shb: 0, sho: 0 },
  card: { nome: "Card", sub: "Fundo, borda, sombra e cantos", sel: ".ent-cartao", fundo: "#141217", borda: "#4a3f2a", esp: 1, raio: 22, sh: true, shc: "#000000", shx: 0, shy: 20, shb: 60, sho: 60 },
  campos: { nome: "Campos", sub: "Fundo, borda e cantos dos campos", sel: ".ent-campo input", fundo: "#0b0a0d", borda: "#5a4a2e", esp: 1, raio: 14, sh: false, shc: "#000000", shx: 0, shy: 0, shb: 8, sho: 40 },
  botao: { nome: "Botão", sub: "Cor, borda, cantos, sombra e ícone", sel: ".ent-entrar", fundo: "#d6b36a", borda: "#d6b36a", esp: 0, raio: 14, sh: false, shc: "#000000", shx: 0, shy: 8, shb: 20, sho: 40, largura: "cheia", icone: true },
};

/** Texto de um campo: sem valor salvo = o padrão; em branco = não aparece. */
export const txtEntrada = (e: Entrada, k: keyof typeof ENTRADA_PADRAO) => {
  const v = e[k];
  if (v === undefined || v === null) return ENTRADA_PADRAO[k];
  const t = String(v).trim();
  return k === "frase2" && t === "-" ? "" : t;
};
/** Os campos de texto (vazio = não aparece no app). */
export const TEXTOS_ENTRADA = ["sobre", "frase1", "frase2", "titulo", "rotNome", "rotCodigo", "phNome", "phCodigo", "botaoTexto", "nota", "selo1", "selo2", "selo3"] as const;

const cor = (v?: string) => (/^#[0-9a-f]{6}$/i.test(v || "") ? v! : "");
const num = (v: unknown, min: number, max: number) => { const n = Number(v); return Number.isFinite(n) && n >= min && n <= max ? n : null; };
const rgba = (hex: string, op: number) => { const n = parseInt(hex.slice(1), 16); return `rgba(${n >> 16},${(n >> 8) & 255},${n & 255},${Math.max(0, Math.min(100, op)) / 100})`; };
const fonteOk = (f?: string) => (f && /^[A-Za-z0-9 ]{2,40}$/.test(f) ? f : "");

/** As fontes usadas (para o app carregar). */
export const fontesEntrada = (e: Entrada) => Object.values(e.est || {}).map((x) => fonteOk(x?.f)).filter(Boolean);

/** Menu central do Início (0158): o texto dos botões, o card e o ícone, no mesmo padrão da tela de entrada. */
export const MC_EST_BASE: Record<string, EstTexto & { nome: string; sel: string }> = {
  texto: { nome: "Texto dos botões", sel: ".mca > button > span, .mca > a > span", f: "Lato", t: 11, n: false, i: false, a: "center", c: "#e8ecf3", sh: false, shc: "#000000", shb: 6, sho: 40 },
};
export const MC_VIS_BASE: Record<string, VisParte & { nome: string; sub: string; sel: string; soCor?: boolean }> = {
  card: { nome: "Card do botão", sub: "Fundo (cor, degradê), borda, cantos e sombra", sel: ".mca > button, .mca > a", fundo: "#0b0b0e", borda: "#26262b", esp: 1, raio: 14, sh: false, shc: "#000000", shx: 0, shy: 6, shb: 16, sho: 40 },
  icone: { nome: "Ícones", sub: "Cor dos ícones", sel: ".mca i", soCor: true, fundo: "#e8be63", borda: "#e8be63", esp: 0, raio: 0, sh: false, shc: "#000000", shx: 0, shy: 0, shb: 0, sho: 0 },
};
/** CSS do Menu central (só o que foi mudado). */
export function cssMenuCentral(mc: { est?: Entrada["est"]; vis?: Entrada["vis"] }): string { return cssPartes(mc.est, mc.vis, MC_EST_BASE, MC_VIS_BASE); }

/** Só o que foi mudado vira CSS; o resto continua o visual do app. */
export function cssEntrada(e: Entrada): string {
  const lt = num(e.logoTam, 40, 260);
  return (lt ? `html .ent-logo{height:${lt}px!important;width:auto!important;aspect-ratio:1.36/1}` : "") + cssPartes(e.est, e.vis, EST_BASE, VIS_BASE);
}
function cssPartes(est: Entrada["est"], vis: Entrada["vis"], EB: Record<string, EstTexto & { sel: string }>, VB: Record<string, VisParte & { sel: string; soCor?: boolean }>): string {
  const r: string[] = [];
  const add = (sel: string, decl: string) => { if (decl) r.push(sel.split(",").map((x) => "html " + x.trim()).join(",") + "{" + decl + "}"); };
  for (const [k, x] of Object.entries(est || {})) {
    const B = EB[k]; if (!B || !x) continue; const d: string[] = [];
    const f = fonteOk(x.f); if (f) d.push(`font-family:"${f}",sans-serif!important`);
    const t = num(x.t, 8, 60); if (t) d.push(`font-size:${t}px!important`);
    if (x.n !== undefined) d.push(`font-weight:${x.n ? 700 : 400}!important`);
    if (x.i !== undefined) d.push(`font-style:${x.i ? "italic" : "normal"}!important`);
    if (x.a && /^(left|center|right|justify)$/.test(x.a)) d.push(`text-align:${x.a}!important`);
    if (cor(x.c)) d.push(`color:${cor(x.c)}!important`);
    if (x.sh !== undefined) d.push(x.sh && cor(x.shc) ? `text-shadow:0 1px ${num(x.shb, 0, 40) ?? 6}px ${rgba(cor(x.shc), num(x.sho, 0, 100) ?? 40)}!important` : "text-shadow:none!important");
    add(B.sel, d.join(";"));
    if (k === "campos" && cor(x.c)) add(".ent-campo input::placeholder", `color:${cor(x.c)}!important;opacity:.6`);
    if (k === "selos" && cor(x.c)) add(".ent-selos i", `color:${cor(x.c)}!important;border-color:${cor(x.c)}!important`);
    if (k === "botao" && x.a && x.a !== "center") add(".ent-entrar", `justify-content:${x.a === "left" ? "flex-start" : x.a === "right" ? "flex-end" : "center"}!important`);
  }
  for (const [k, x] of Object.entries(vis || {})) {
    const B = VB[k]; if (!B || !x) continue; const d: string[] = [];
    if (B.soCor) { if (cor(x.fundo)) add(B.sel, `color:${cor(x.fundo)}!important`); continue; }
    const img = typeof x.img === "string" && /^https:\/\/[^"'()\s]+$/.test(x.img) ? x.img : "";
    if (x.tipo === "imagem" && img) {
      const esc = (num(x.esc, 0, 95) ?? 40) / 100;
      d.push(`background:linear-gradient(rgba(0,0,0,${esc}),rgba(0,0,0,${esc})),url("${img}") center/cover no-repeat,${cor(x.fundo) || "#000"}!important`);
    } else if (x.tipo === "degrade" && cor(x.fundo) && cor(x.fundo2)) {
      const ang = num(x.ang, -1, 360) ?? 180;
      d.push(`background:${ang < 0 ? `radial-gradient(circle at 50% 25%,${cor(x.fundo)},${cor(x.fundo2)} 75%)` : `linear-gradient(${ang}deg,${cor(x.fundo)},${cor(x.fundo2)})`}!important`);
    } else if (cor(x.fundo)) d.push(`background:${cor(x.fundo)}!important`);
    if (B !== VIS_BASE.tela) {
      const esp = num(x.esp, 0, 10); if (esp !== null) d.push(`border-width:${esp}px!important;border-style:solid!important`);
      if (cor(x.borda)) d.push(`border-color:${cor(x.borda)}!important`);
      const raio = num(x.raio, 0, 60); if (raio !== null) d.push(`border-radius:${raio}px!important`);
      if (x.sh !== undefined) d.push(x.sh && cor(x.shc) ? `box-shadow:${num(x.shx, -40, 40) ?? 0}px ${num(x.shy, -40, 40) ?? 0}px ${num(x.shb, 0, 100) ?? 12}px ${rgba(cor(x.shc), num(x.sho, 0, 100) ?? 40)}!important` : "box-shadow:none!important");
    }
    if (k === "botao" && x.largura === "texto") d.push("width:auto!important;margin-left:auto!important;margin-right:auto!important;padding-left:32px!important;padding-right:32px!important");
    add(B.sel, d.join(";"));
    if (k === "botao" && x.icone === false) add(".ent-entrar > span", "display:none!important");
  }
  return r.join("");
}
