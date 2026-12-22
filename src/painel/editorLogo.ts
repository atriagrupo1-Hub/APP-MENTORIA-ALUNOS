/*
 * Editor da logo do Menu inicial (modelo aprovado 22/12/2026): janela na frente
 * da tela com quadro de recorte, arrastar, zoom (barra, − / + e roda do mouse),
 * Ajustar ao quadro, Centralizar, Girar e Fundo (transparente ou cor), com a
 * prévia da tela de entrada ao lado. Devolve um PNG novo (600 × 440) ou null.
 */
const OUT_W = 600, OUT_H = 440;

export interface PreviaLogo { sobre: string; frase1: string; frase2: string }

export function editarLogo(fonte: File | string, previa: PreviaLogo, escolherOutra: () => Promise<File | null>): Promise<File | null> {
  return new Promise((resolve) => {
    const JW = 340, JH = Math.round(JW * OUT_H / OUT_W);
    const F = { w: 1, h: 1, z: 1, x: 0, y: 0, rot: 0, fundo: "" };
    const esc = (t: string) => t.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]!));
    const sv = (d: string) => `<svg viewBox="0 0 24 24" aria-hidden="true">${d}</svg>`;
    const caixa = document.createElement("div");
    caixa.className = "el-fundo";
    caixa.innerHTML = `
      <div class="el-caixa" role="dialog" aria-modal="true" aria-labelledby="elTit">
        <div class="el-cab"><div><h2 id="elTit">Editar logo</h2><p>Arraste para posicionar e use o zoom. A prévia mostra como fica no app.</p></div><button type="button" class="el-x" data-el="cancelar" aria-label="Fechar">${sv('<path d="M6 6l12 12M18 6L6 18"/>')}</button></div>
        <div class="el-corpo">
          <div class="el-ed">
            <div class="el-tela"><div class="el-quadro" style="width:${JW}px;height:${JH}px"><canvas width="${OUT_W}" height="${OUT_H}"></canvas><i class="el-c el-c1"></i><i class="el-c el-c2"></i><i class="el-c el-c3"></i><i class="el-c el-c4"></i></div><span class="el-dica">Arraste para mover</span></div>
            <div class="el-zoom"><button type="button" data-el="menos" aria-label="Diminuir o zoom">−</button><input type="range" min="0.1" max="4" step="0.01" value="1" aria-label="Zoom" /><button type="button" data-el="mais" aria-label="Aumentar o zoom">+</button><b class="el-pct">100%</b></div>
            <div class="el-ops">
              <button type="button" class="el-bt" data-el="ajustar">${sv('<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>')}Ajustar ao quadro</button>
              <button type="button" class="el-bt" data-el="centro">${sv('<circle cx="12" cy="12" r="7"/><circle cx="12" cy="12" r="1.5"/>')}Centralizar</button>
              <button type="button" class="el-bt" data-el="girar">${sv('<path d="M4.5 12a7.5 7.5 0 1 0 2.2-5.3M4.5 4.5v4h4"/>')}Girar</button>
              <label class="el-bt el-fsel">Fundo: <select aria-label="Fundo da logo"><option value="">transparente</option><option value="#000000">preto</option><option value="#ffffff">branco</option><option value="cor">outra cor…</option></select><input type="color" value="#101113" hidden aria-label="Cor do fundo" /></label>
            </div>
          </div>
          <div class="el-pv"><p>Prévia no app</p><div class="el-fone"><img alt="" /><span class="el-s">${esc(previa.sobre)}</span><span class="el-t">${esc(previa.frase1)}${previa.frase2 && previa.frase2 !== "-" ? "<br>" + esc(previa.frase2) : ""}</span><span class="el-k"><b>Bem-vindo(a)</b><i></i><i></i><u></u></span></div></div>
        </div>
        <div class="el-pe"><button type="button" class="el-bt" data-el="outra">${sv('<path d="M4 16v3h16v-3M12 4v11M7.5 8.5L12 4l4.5 4.5"/>')}Escolher outra imagem</button><span class="el-esp"></span><button type="button" class="el-bt" data-el="cancelar">Cancelar</button><button type="button" class="el-bt el-ouro" data-el="salvar">Salvar logo</button></div>
        <p class="el-erro" hidden></p>
      </div>`;
    document.body.append(caixa);
    const cv = caixa.querySelector("canvas")!, ctx = cv.getContext("2d")!;
    const zoom = caixa.querySelector<HTMLInputElement>('input[type="range"]')!, pct = caixa.querySelector(".el-pct")!;
    const sel = caixa.querySelector("select")!, corIn = caixa.querySelector<HTMLInputElement>('input[type="color"]')!;
    const pv = caixa.querySelector<HTMLImageElement>(".el-fone img")!, erro = caixa.querySelector<HTMLElement>(".el-erro")!;
    let img = new Image(), url = "";
    // Escala em que a imagem inteira cabe no quadro (zoom 100%).
    const caber = () => { const g = F.rot % 180 !== 0; return Math.min(OUT_W / (g ? F.h : F.w), OUT_H / (g ? F.w : F.h)); };
    let tPv: ReturnType<typeof setTimeout> | undefined;
    function desenhar() {
      ctx.clearRect(0, 0, OUT_W, OUT_H);
      if (F.fundo) { ctx.fillStyle = F.fundo; ctx.fillRect(0, 0, OUT_W, OUT_H); }
      if (!img.naturalWidth) return;
      const s = caber() * F.z;
      ctx.save(); ctx.translate(OUT_W / 2 + F.x, OUT_H / 2 + F.y); ctx.rotate(F.rot * Math.PI / 180);
      ctx.drawImage(img, -F.w * s / 2, -F.h * s / 2, F.w * s, F.h * s); ctx.restore();
      zoom.value = String(F.z); pct.textContent = Math.round(F.z * 100) + "%";
      clearTimeout(tPv); tPv = setTimeout(() => { try { pv.src = cv.toDataURL("image/png"); } catch { /* imagem de outro site: sem prévia */ } }, 60);
    }
    function carregar(f: File | string) {
      erro.hidden = true;
      if (url) URL.revokeObjectURL(url);
      url = typeof f === "string" ? "" : URL.createObjectURL(f);
      img = new Image(); img.crossOrigin = "anonymous";
      img.onload = () => { F.w = img.naturalWidth; F.h = img.naturalHeight; F.z = 1; F.x = 0; F.y = 0; F.rot = 0; desenhar(); };
      img.onerror = () => { erro.textContent = "Não consegui abrir essa imagem. Use PNG, JPG, WEBP ou SVG."; erro.hidden = false; };
      img.src = typeof f === "string" ? f : url;
    }
    carregar(fonte);
    const zoomPara = (z: number) => { F.z = Math.max(0.1, Math.min(4, z)); desenhar(); };
    zoom.addEventListener("input", () => zoomPara(Number(zoom.value)));
    caixa.querySelector(".el-quadro")!.addEventListener("wheel", (e) => { e.preventDefault(); zoomPara(F.z * ((e as WheelEvent).deltaY < 0 ? 1.06 : 1 / 1.06)); }, { passive: false });
    // Arrastar: a distância na tela vira distância no tamanho final.
    const k = OUT_W / JW; let arr: { x: number; y: number; fx: number; fy: number } | null = null;
    cv.addEventListener("pointerdown", (e) => { arr = { x: e.clientX, y: e.clientY, fx: F.x, fy: F.y }; cv.setPointerCapture(e.pointerId); });
    cv.addEventListener("pointermove", (e) => { if (!arr) return; F.x = arr.fx + (e.clientX - arr.x) * k; F.y = arr.fy + (e.clientY - arr.y) * k; desenhar(); });
    const soltar = () => { arr = null; };
    cv.addEventListener("pointerup", soltar); cv.addEventListener("pointercancel", soltar);
    sel.addEventListener("change", () => { if (sel.value === "cor") { corIn.hidden = false; F.fundo = corIn.value; corIn.click(); } else { corIn.hidden = true; F.fundo = sel.value; } desenhar(); });
    corIn.addEventListener("input", () => { F.fundo = corIn.value; desenhar(); });
    const fechar = (r: File | null) => { if (url) URL.revokeObjectURL(url); caixa.remove(); document.removeEventListener("keydown", tecla); resolve(r); };
    const tecla = (e: KeyboardEvent) => { if (e.key === "Escape") fechar(null); };
    document.addEventListener("keydown", tecla);
    caixa.addEventListener("click", (e) => {
      if (e.target === caixa) { fechar(null); return; }
      const b = (e.target as HTMLElement).closest<HTMLButtonElement>("[data-el]"); if (!b) return;
      const a = b.dataset.el;
      if (a === "cancelar") fechar(null);
      else if (a === "menos") zoomPara(F.z / 1.1);
      else if (a === "mais") zoomPara(F.z * 1.1);
      else if (a === "ajustar") { F.z = 1; F.x = 0; F.y = 0; desenhar(); }
      else if (a === "centro") { F.x = 0; F.y = 0; desenhar(); }
      else if (a === "girar") { F.rot = (F.rot + 90) % 360; desenhar(); }
      else if (a === "outra") void escolherOutra().then((f) => { if (f) carregar(f); });
      else if (a === "salvar") {
        if (!img.naturalWidth) { erro.textContent = "Escolha uma imagem primeiro."; erro.hidden = false; return; }
        try {
          cv.toBlob((bl) => { if (!bl) { erro.textContent = "Não consegui salvar a logo. Tente de novo."; erro.hidden = false; return; } fechar(new File([bl], "logo.png", { type: "image/png" })); }, "image/png");
        } catch { erro.textContent = "Esta imagem não pode ser editada aqui. Use Trocar e escolha o arquivo do computador."; erro.hidden = false; }
      }
    });
  });
}

/** "Remover a logo?" — confirmação pequena, na frente da tela. */
export function confirmarRemoverLogo(): Promise<boolean> {
  return new Promise((resolve) => {
    const c = document.createElement("div");
    c.className = "el-fundo";
    c.innerHTML = `<div class="el-caixa el-conf" role="alertdialog" aria-modal="true" aria-labelledby="elcT"><h2 id="elcT">Remover a logo?</h2><p>A tela de entrada volta a usar a logo padrão do AIŌN.</p><div class="el-pe"><span class="el-esp"></span><button type="button" class="el-bt" data-r="0">Cancelar</button><button type="button" class="el-bt el-perigo" data-r="1">Remover logo</button></div></div>`;
    document.body.append(c);
    const fim = (v: boolean) => { c.remove(); document.removeEventListener("keydown", tecla); resolve(v); };
    const tecla = (e: KeyboardEvent) => { if (e.key === "Escape") fim(false); };
    document.addEventListener("keydown", tecla);
    c.addEventListener("click", (e) => { if (e.target === c) return fim(false); const b = (e.target as HTMLElement).closest<HTMLElement>("[data-r]"); if (b) fim(b.dataset.r === "1"); });
    c.querySelector<HTMLButtonElement>('[data-r="0"]')!.focus();
  });
}

/** Abre o seletor de arquivo do computador. */
export function escolherImagem(): Promise<File | null> {
  return new Promise((resolve) => {
    const i = document.createElement("input"); i.type = "file"; i.accept = "image/png,image/jpeg,image/webp,image/svg+xml";
    i.addEventListener("change", () => resolve(i.files?.[0] ?? null), { once: true });
    i.addEventListener("cancel", () => resolve(null), { once: true });
    i.click();
  });
}
