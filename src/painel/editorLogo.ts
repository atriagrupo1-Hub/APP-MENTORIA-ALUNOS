/*
 * "Ajustar logo" do Menu inicial — no mesmo desenho do "Ajustar capa" dos produtos
 * (pedido do dono, 22/12/2026): quadro com arrastar, zoom, girar, Centralizar e
 * Fundo (manter, transparente = remove o fundo da imagem, preto, branco ou cor).
 * Devolve um PNG novo (600 × 440) ou null.
 */
/** O que muda entre a logo e a imagem de fundo. */
export interface OpcoesEditor { titulo: string; w: number; h: number; rec: string; salvar: string; tipo: "image/png" | "image/webp"; nome: string; maxKB?: number }
const LOGO: OpcoesEditor = { titulo: "Ajustar logo", w: 600, h: 440, rec: "<b>600 × 440 px</b> · PNG com fundo transparente", salvar: "Salvar logo", tipo: "image/png", nome: "logo.png" };

/**
 * Remove o fundo: tudo que encosta na borda da imagem e tem a cor parecida com a
 * da borda vira transparente (com a beirada suave). Bom para logos em fundo liso.
 */
function semFundo(img: HTMLImageElement, sens: number): HTMLCanvasElement {
  const k = Math.min(1, 1600 / Math.max(img.naturalWidth, img.naturalHeight));
  const w = Math.max(1, Math.round(img.naturalWidth * k)), hh = Math.max(1, Math.round(img.naturalHeight * k));
  const c = document.createElement("canvas"); c.width = w; c.height = hh;
  const x = c.getContext("2d", { willReadFrequently: true })!; x.drawImage(img, 0, 0, w, hh);
  const d = x.getImageData(0, 0, w, hh), p = d.data;
  // Cores de referência: amostras da borda.
  const ref: number[][] = [];
  const amostra = (i: number) => { const o = i * 4; if (p[o + 3] < 10) return; const cor = [p[o], p[o + 1], p[o + 2]]; if (!ref.some((r) => Math.abs(r[0] - cor[0]) + Math.abs(r[1] - cor[1]) + Math.abs(r[2] - cor[2]) < 30)) ref.push(cor); };
  for (let i = 0; i < w; i += Math.max(1, Math.floor(w / 40))) { amostra(i); amostra((hh - 1) * w + i); }
  for (let j = 0; j < hh; j += Math.max(1, Math.floor(hh / 40))) { amostra(j * w); amostra(j * w + w - 1); }
  if (!ref.length) return c;
  const tol = 18 + sens * 1.6, macio = tol * 1.6;
  const dist = (o: number) => { let m = 1e9; for (const r of ref) { const v = Math.abs(p[o] - r[0]) + Math.abs(p[o + 1] - r[1]) + Math.abs(p[o + 2] - r[2]); if (v < m) m = v; } return m; };
  const visto = new Uint8Array(w * hh), fila = new Int32Array(w * hh); let ini = 0, fim = 0;
  const por = (i: number) => { if (visto[i]) return; visto[i] = 1; fila[fim++] = i; };
  for (let i = 0; i < w; i++) { por(i); por((hh - 1) * w + i); }
  for (let j = 0; j < hh; j++) { por(j * w); por(j * w + w - 1); }
  while (ini < fim) {
    const i = fila[ini++], o = i * 4, dv = p[o + 3] < 10 ? 0 : dist(o);
    if (dv > macio) continue;
    p[o + 3] = dv <= tol ? 0 : Math.round(p[o + 3] * (dv - tol) / (macio - tol));
    if (dv > tol) continue;
    const cx = i % w, cy = (i / w) | 0;
    if (cx > 0) por(i - 1); if (cx < w - 1) por(i + 1); if (cy > 0) por(i - w); if (cy < hh - 1) por(i + w);
  }
  x.putImageData(d, 0, 0);
  return c;
}

export function editarLogo(fonte: File | string, escolherOutra: () => Promise<File | null>, O: OpcoesEditor = LOGO): Promise<File | null> {
  const OUT_W = O.w, OUT_H = O.h;
  return new Promise((resolve) => {
    const F = { w: 1, h: 1, z: 1, x: 0, y: 0, rot: 0, fundo: "manter", cor: "#101113", sens: 40 };
    const caixa = document.createElement("div");
    caixa.className = "el-fundo";
    caixa.innerHTML = `
      <div class="el-jan" role="dialog" aria-modal="true" aria-labelledby="elTit">
        <div class="el-cab"><h3 id="elTit">${O.titulo}</h3><span>Arraste a imagem para posicionar. Use o controle para aproximar.</span></div>
        <div class="el-corpo">
          <span class="el-rec">Tamanho exato: ${O.rec}</span>
          <div class="el-quadro" style="aspect-ratio:${OUT_W} / ${OUT_H};${OUT_H > OUT_W ? "width:300px" : ""}"><canvas width="${OUT_W}" height="${OUT_H}"></canvas></div>
          <div class="el-linha"><button type="button" class="el-zb" data-el="menos" aria-label="Afastar">−</button><input type="range" class="el-zoom" min="0.2" max="4" step="0.01" value="1" aria-label="Aproximar" /><button type="button" class="el-zb" data-el="mais" aria-label="Aproximar">+</button><button type="button" class="el-desf" data-el="zoom0" aria-label="Desfazer zoom" title="Voltar ao normal">↺</button></div>
          <div class="el-linha"><span class="el-gn el-gn-e">Girar</span><input type="range" class="el-giro" min="-180" max="180" step="1" value="0" aria-label="Girar" /><span class="el-gn el-gv">0°</span><button type="button" class="el-desf" data-el="giro0" aria-label="Desfazer giro" title="Voltar ao normal">↺</button></div>
          <div class="el-linha el-sens" hidden><span class="el-gn el-gn-e">Remoção</span><input type="range" class="el-sensr" min="0" max="100" step="1" value="40" aria-label="Quanto do fundo remover" /><span class="el-gn el-sv">40</span><span class="el-desf el-vazio"></span></div>
          <span class="el-dica">Arraste para mover · roda do mouse aproxima · segure Shift e gire a roda para girar</span>
          <p class="el-erro" hidden></p>
        </div>
        <div class="el-pe"><button type="button" class="el-bt" data-el="centro">Centralizar</button>
          <label class="el-bt el-fsel">Fundo: <select aria-label="Fundo da logo"><option value="manter">original</option><option value="remover">transparente</option><option value="#000000">preto</option><option value="#ffffff">branco</option><option value="cor">outra cor…</option></select><input type="color" value="#101113" hidden aria-label="Cor do fundo" /></label>
          <span class="el-esp"></span><button type="button" class="el-bt" data-el="cancelar">Cancelar</button><button type="button" class="el-bt el-ouro" data-el="salvar">${O.salvar}</button></div>
      </div>`;
    document.body.append(caixa);
    const cv = caixa.querySelector("canvas")!, ctx = cv.getContext("2d")!;
    const zoom = caixa.querySelector<HTMLInputElement>(".el-zoom")!, giro = caixa.querySelector<HTMLInputElement>(".el-giro")!, gv = caixa.querySelector(".el-gv")!;
    const sensL = caixa.querySelector<HTMLElement>(".el-sens")!, sensR = caixa.querySelector<HTMLInputElement>(".el-sensr")!, sv = caixa.querySelector(".el-sv")!;
    const sel = caixa.querySelector("select")!, corIn = caixa.querySelector<HTMLInputElement>('input[type="color"]')!, erro = caixa.querySelector<HTMLElement>(".el-erro")!;
    let img = new Image(), url = "", recorte: HTMLCanvasElement | null = null;
    const fonteAtual = (): CanvasImageSource => (F.fundo === "remover" ? (recorte ??= semFundo(img, F.sens)) : img);
    const caber = () => Math.min(OUT_W / F.w, OUT_H / F.h);
    function desenhar() {
      ctx.clearRect(0, 0, OUT_W, OUT_H);
      const cor = F.fundo === "cor" ? F.cor : /^#/.test(F.fundo) ? F.fundo : "";
      if (cor) { ctx.fillStyle = cor; ctx.fillRect(0, 0, OUT_W, OUT_H); }
      if (!img.naturalWidth) return;
      const s = caber() * F.z;
      ctx.save(); ctx.translate(OUT_W / 2 + F.x, OUT_H / 2 + F.y); ctx.rotate(F.rot * Math.PI / 180);
      try { ctx.drawImage(fonteAtual(), -F.w * s / 2, -F.h * s / 2, F.w * s, F.h * s); } catch { /* */ }
      ctx.restore();
      zoom.value = String(F.z); giro.value = String(F.rot); gv.textContent = F.rot + "°";
    }
    function carregar(f: File | string) {
      erro.hidden = true; recorte = null;
      if (url) URL.revokeObjectURL(url);
      url = typeof f === "string" ? "" : URL.createObjectURL(f);
      img = new Image(); img.crossOrigin = "anonymous";
      img.onload = () => { F.w = img.naturalWidth; F.h = img.naturalHeight; F.z = 1; F.x = 0; F.y = 0; F.rot = 0; desenhar(); };
      img.onerror = () => { erro.textContent = "Não consegui abrir essa imagem. Use PNG, JPG, WEBP ou SVG."; erro.hidden = false; };
      img.src = typeof f === "string" ? f : url;
    }
    carregar(fonte);
    const zoomPara = (z: number) => { F.z = Math.max(0.2, Math.min(4, z)); desenhar(); };
    zoom.addEventListener("input", () => zoomPara(Number(zoom.value)));
    giro.addEventListener("input", () => { F.rot = Number(giro.value); desenhar(); });
    let tS: ReturnType<typeof setTimeout> | undefined;
    sensR.addEventListener("input", () => { sv.textContent = sensR.value; clearTimeout(tS); tS = setTimeout(() => { F.sens = Number(sensR.value); recorte = null; desenhar(); }, 120); });
    cv.addEventListener("wheel", (e) => {
      e.preventDefault(); const w = e as WheelEvent;
      if (w.shiftKey) { F.rot = Math.max(-180, Math.min(180, F.rot + (w.deltaY < 0 ? 2 : -2))); desenhar(); } else zoomPara(F.z * (w.deltaY < 0 ? 1.06 : 1 / 1.06));
    }, { passive: false });
    let arr: { x: number; y: number; fx: number; fy: number } | null = null;
    cv.addEventListener("pointerdown", (e) => { arr = { x: e.clientX, y: e.clientY, fx: F.x, fy: F.y }; cv.setPointerCapture(e.pointerId); });
    cv.addEventListener("pointermove", (e) => { if (!arr) return; const k = OUT_W / cv.clientWidth; F.x = arr.fx + (e.clientX - arr.x) * k; F.y = arr.fy + (e.clientY - arr.y) * k; desenhar(); });
    const soltar = () => { arr = null; };
    cv.addEventListener("pointerup", soltar); cv.addEventListener("pointercancel", soltar);
    sel.addEventListener("change", () => {
      corIn.hidden = sel.value !== "cor"; sensL.hidden = sel.value !== "remover";
      F.fundo = sel.value; if (sel.value === "cor") { F.cor = corIn.value; corIn.click(); }
      desenhar();
    });
    corIn.addEventListener("input", () => { F.cor = corIn.value; desenhar(); });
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
      else if (a === "zoom0") zoomPara(1);
      else if (a === "giro0") { F.rot = 0; desenhar(); }
      else if (a === "centro") { F.x = 0; F.y = 0; desenhar(); }
      else if (a === "outra") void escolherOutra().then((f) => { if (f) carregar(f); });
      else if (a === "salvar") {
        if (!img.naturalWidth) { erro.textContent = "Escolha uma imagem primeiro."; erro.hidden = false; return; }
        try {
          // Imagem leve: em WEBP, baixa a qualidade aos poucos até caber no limite.
          const tentar = (q: number) => cv.toBlob((bl) => {
            if (!bl) { erro.textContent = "Não consegui salvar a imagem. Tente de novo."; erro.hidden = false; return; }
            if (O.maxKB && O.tipo === "image/webp" && bl.size > O.maxKB * 1024 && q > 0.45) { tentar(q - 0.1); return; }
            fechar(new File([bl], O.nome, { type: O.tipo }));
          }, O.tipo, q);
          tentar(0.85);
        } catch { erro.textContent = "Esta imagem não pode ser editada aqui. Use Trocar imagem e escolha o arquivo do computador."; erro.hidden = false; }
      }
    });
  });
}

/** "Remover a logo?" — card na frente da tela; só remove depois de digitar REMOVER. */
export function confirmarRemoverLogo(texto: string, titulo = "Remover a logo?"): Promise<boolean> {
  return new Promise((resolve) => {
    const c = document.createElement("div");
    c.className = "el-fundo";
    c.innerHTML = `<div class="el-jan el-conf" role="alertdialog" aria-modal="true" aria-labelledby="elcT"><div class="el-cab"><h3 id="elcT">${titulo}</h3><span>${texto}</span>
      <label class="el-cf-l" for="elcTxt">Para confirmar, digite <b>REMOVER</b></label><input class="campo el-cf-in" id="elcTxt" autocomplete="off" spellcheck="false" /></div>
      <div class="el-pe"><span class="el-esp"></span><button type="button" class="el-bt" data-r="0">Cancelar</button><button type="button" class="el-bt el-perigo" data-r="1" disabled>Remover</button></div></div>`;
    document.body.append(c);
    const inp = c.querySelector<HTMLInputElement>("#elcTxt")!, ok = c.querySelector<HTMLButtonElement>('[data-r="1"]')!;
    const fim = (v: boolean) => { c.remove(); document.removeEventListener("keydown", tecla); resolve(v); };
    const tecla = (e: KeyboardEvent) => { if (e.key === "Escape") fim(false); if (e.key === "Enter" && !ok.disabled) fim(true); };
    document.addEventListener("keydown", tecla);
    inp.addEventListener("input", () => { ok.disabled = inp.value.trim().toUpperCase() !== "REMOVER"; });
    c.addEventListener("click", (e) => { if (e.target === c) return fim(false); const b = (e.target as HTMLElement).closest<HTMLButtonElement>("[data-r]"); if (b && !b.disabled) fim(b.dataset.r === "1"); });
    inp.focus();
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

/** Tamanho do arquivo, para mostrar ao dono. */
export const tamanhoArq = (b: number) => (b >= 1024 * 1024 ? (b / 1024 / 1024).toFixed(1).replace(".", ",") + " MB" : Math.max(1, Math.round(b / 1024)) + " KB");

/**
 * Imagem pesada: avisa na tela e oferece reduzir ali mesmo (até 2000 px no lado maior, em WEBP).
 * Devolve a imagem (reduzida ou não) ou null se cancelar.
 */
export function reduzirSeGrande(f: File, limiteKB: number): Promise<File | null> {
  if (f.size <= limiteKB * 1024) return Promise.resolve(f);
  return new Promise((resolve) => {
    const c = document.createElement("div");
    c.className = "el-fundo";
    c.innerHTML = `<div class="el-jan el-conf" role="alertdialog" aria-modal="true" aria-labelledby="elrT"><div class="el-cab"><h3 id="elrT">Imagem pesada</h3><span>Esta imagem tem <b>${tamanhoArq(f.size)}</b>. O limite é ${tamanhoArq(limiteKB * 1024)}: imagem pesada deixa o app lento para abrir. Dá para reduzir aqui mesmo, sem perder qualidade na tela do celular.</span><p class="el-erro" hidden></p></div>
      <div class="el-pe"><span class="el-esp"></span><button type="button" class="el-bt" data-r="0">Cancelar</button><button type="button" class="el-bt el-ouro" data-r="1">Reduzir agora</button></div></div>`;
    document.body.append(c);
    const fim = (v: File | null) => { c.remove(); document.removeEventListener("keydown", tecla); resolve(v); };
    const tecla = (e: KeyboardEvent) => { if (e.key === "Escape") fim(null); };
    document.addEventListener("keydown", tecla);
    c.addEventListener("click", (e) => {
      if (e.target === c) return fim(null);
      const b = (e.target as HTMLElement).closest<HTMLButtonElement>("[data-r]"); if (!b) return;
      if (b.dataset.r === "0") return fim(null);
      b.disabled = true; b.textContent = "Reduzindo…";
      const url = URL.createObjectURL(f), img = new Image();
      img.onload = () => {
        const k = Math.min(1, 2000 / Math.max(img.naturalWidth, img.naturalHeight));
        const cv = document.createElement("canvas"); cv.width = Math.round(img.naturalWidth * k); cv.height = Math.round(img.naturalHeight * k);
        cv.getContext("2d")!.drawImage(img, 0, 0, cv.width, cv.height); URL.revokeObjectURL(url);
        const tentar = (q: number) => cv.toBlob((bl) => {
          if (!bl) { fim(null); return; }
          if (bl.size > limiteKB * 1024 && q > 0.4) { tentar(q - 0.1); return; }
          fim(new File([bl], f.name.replace(/\.[^.]+$/, "") + ".webp", { type: "image/webp" }));
        }, "image/webp", q);
        tentar(0.85);
      };
      img.onerror = () => { URL.revokeObjectURL(url); const er = c.querySelector<HTMLElement>(".el-erro")!; er.textContent = "Não consegui abrir essa imagem."; er.hidden = false; b.disabled = false; b.textContent = "Reduzir agora"; };
      img.src = url;
    });
  });
}
