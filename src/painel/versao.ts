/**
 * Aviso de versão nova do painel (como no Atria Track): o painel fica aberto
 * por horas, e uma publicação nova não aparece sozinha. Ao receber o sinal de
 * versão nova (ver vigiarVersao), compara o programa carregado com o que
 * está no ar; se mudou, mostra "Nova versão disponível – atualizar".
 * "Atualizar agora" recarrega na mesma tela (quem chama guarda onde estava).
 */

import { supabase } from "../data/supabase";

const PADRAO = /assets\/index-[\w-]+\.js/;
const CARGA_KEY = "aion-atualizando";

/** Tela de carga com a logo AIŌN girando: cobre a troca de versão para não piscar. */
function mostrarCarga() {
  if (document.querySelector(".versao-carga")) return;
  const el = document.createElement("div");
  el.className = "versao-carga";
  el.setAttribute("role", "status");
  el.innerHTML = `<div class="versao-carga-centro"><span class="versao-carga-anel" aria-hidden="true"></span><img src="/marca/logo-aion.png" alt="" class="versao-carga-logo" /></div><p class="versao-carga-txt">Atualizando o painel…</p>`;
  document.body.appendChild(el);
  requestAnimationFrame(() => el.classList.add("on"));
}

/** Chamado quando o painel terminou de abrir: some com a tela de carga suavemente. */
export function fimDaCarga() {
  const el = document.querySelector<HTMLElement>(".versao-carga");
  if (!el) return;
  el.classList.remove("ja");
  setTimeout(() => { el.classList.remove("on"); setTimeout(() => el.remove(), 450); }, 350);
}

// Voltando de uma atualização: a tela de carga já aparece antes do painel montar.
try { if (sessionStorage.getItem(CARGA_KEY)) { sessionStorage.removeItem(CARGA_KEY); mostrarCarga(); setTimeout(fimDaCarga, 12_000); } } catch { /* sem armazenamento */ }
let avisoAberto = false;
let ocultoAte = 0;

async function temVersaoNova(): Promise<boolean> {
  if (/[?&]previa=1/.test(location.search)) return false;
  const meu = [...document.scripts].map((s) => s.src).find((s) => PADRAO.test(s));
  if (!meu) return false;
  try {
    const html = await fetch(location.pathname + "?v=" + Date.now(), { cache: "no-store" }).then((r) => r.text());
    const noAr = html.match(PADRAO)?.[0];
    return !!noAr && !meu.includes(noAr);
  } catch {
    return false;
  }
}

function mostrar(recarregar: () => void) {
  if (avisoAberto || Date.now() < ocultoAte) return;
  avisoAberto = true;
  const el = document.createElement("div");
  el.className = "versao-aviso";
  el.setAttribute("role", "status");
  el.innerHTML = `<span class="versao-ponto" aria-hidden="true"></span><span class="versao-txt">Nova versão disponível – atualizar</span><button type="button" class="versao-bt">Atualizar agora</button><button type="button" class="versao-x" aria-label="Fechar aviso">✕</button>`;
  const bt = el.querySelector<HTMLButtonElement>(".versao-bt")!;
  bt.addEventListener("click", () => {
    bt.disabled = true;
    try { sessionStorage.setItem(CARGA_KEY, "1"); } catch { /* segue sem */ }
    el.remove();
    mostrarCarga();
    setTimeout(recarregar, 700);
  });
  el.querySelector(".versao-x")!.addEventListener("click", () => {
    // Fechou: volta a avisar no próximo sinal (ou em 5 min, se o sinal se repetir).
    el.remove(); avisoAberto = false; ocultoAte = Date.now() + 5 * 60_000;
  });
  document.body.appendChild(el);
}

/**
 * Sem ficar procurando: o painel só escuta. Quando uma versão nova é publicada,
 * `scripts/avisar-versao.sh` manda o sinal "nova" no canal `aion-versao`
 * (Supabase Realtime, broadcast) e cada painel aberto confere uma vez só.
 * Se a conexão caiu e voltou (computador dormiu), confere uma vez ao reconectar.
 */
export function vigiarVersao(recarregar: () => void) {
  let tentativas = 0, tm: ReturnType<typeof setTimeout> | null = null;
  const checar = async () => {
    if (avisoAberto) return;
    if (await temVersaoNova()) { tentativas = 0; mostrar(recarregar); return; }
    // O sinal pode chegar segundos antes do site trocar: tenta de novo algumas vezes.
    if (tentativas > 0) { tentativas--; tm = setTimeout(() => void checar(), 10_000); }
  };
  const sinal = () => { ocultoAte = 0; tentativas = 6; if (tm) clearTimeout(tm); void checar(); };
  let ligouAntes = false;
  supabase.channel("aion-versao").on("broadcast", { event: "nova" }, sinal).subscribe((st) => {
    if (st !== "SUBSCRIBED") return;
    if (ligouAntes) { tentativas = 0; void checar(); }
    ligouAntes = true;
  });
}
