// Segmentación de la poza de fusión en el navegador. Repite el pre y posproceso de app/streamlit_app.py:
// gris -> corrección gamma -> reducción por área a 160 x 128 -> normalización -> U-Net (ONNX) -> sigmoide ->
// ampliación bilineal al tamaño original -> umbral 0,5 -> componente más grande -> relleno de huecos.
(function (raiz) {
  const ALTO = 128, ANCHO = 160;
  const GAMMA = new Uint8Array(256);
  for (let i = 0; i < 256; i++) GAMMA[i] = Math.floor(Math.pow(i / 255, 2) * 255);

  // Equivalente a cv2.resize(..., INTER_AREA) al reducir: promedio ponderado por el área de cada píxel de origen
  function reducirArea(src, w, h, W, H) {
    const out = new Float32Array(W * H), sx = w / W, sy = h / H;
    for (let Y = 0; Y < H; Y++) {
      const y0 = Y * sy, y1 = y0 + sy;
      for (let X = 0; X < W; X++) {
        const x0 = X * sx, x1 = x0 + sx;
        let suma = 0, peso = 0;
        for (let y = Math.floor(y0); y < Math.min(h, Math.ceil(y1)); y++) {
          const wy = Math.min(y + 1, y1) - Math.max(y, y0);
          for (let x = Math.floor(x0); x < Math.min(w, Math.ceil(x1)); x++) {
            const wx = Math.min(x + 1, x1) - Math.max(x, x0);
            suma += src[y * w + x] * wx * wy; peso += wx * wy;
          }
        }
        out[Y * W + X] = Math.round(suma / peso);
      }
    }
    return out;
  }

  // Equivalente a cv2.resize(..., INTER_LINEAR) con centros de píxel en 0,5
  function ampliarBilineal(src, W, H, w, h) {
    const out = new Float32Array(w * h), sx = W / w, sy = H / h;
    for (let y = 0; y < h; y++) {
      let fy = (y + 0.5) * sy - 0.5; fy = Math.max(0, Math.min(H - 1, fy));
      const y0 = Math.floor(fy), y1 = Math.min(H - 1, y0 + 1), dy = fy - y0;
      for (let x = 0; x < w; x++) {
        let fx = (x + 0.5) * sx - 0.5; fx = Math.max(0, Math.min(W - 1, fx));
        const x0 = Math.floor(fx), x1 = Math.min(W - 1, x0 + 1), dx = fx - x0;
        out[y * w + x] = (src[y0 * W + x0] * (1 - dx) + src[y0 * W + x1] * dx) * (1 - dy)
                       + (src[y1 * W + x0] * (1 - dx) + src[y1 * W + x1] * dx) * dy;
      }
    }
    return out;
  }

  // Componente conexa más grande (vecindad 4, como scipy.ndimage.label) y relleno de huecos
  function postProceso(m, w, h) {
    const etiqueta = new Int32Array(w * h), pila = [];
    let mejor = 0, mejorTam = 0, n = 0;
    for (let i = 0; i < w * h; i++) {
      if (!m[i] || etiqueta[i]) continue;
      n++; let tam = 0; etiqueta[i] = n; pila.push(i);
      while (pila.length) {
        const p = pila.pop(); tam++;
        const x = p % w, y = (p - x) / w;
        for (const q of [x > 0 ? p - 1 : -1, x < w - 1 ? p + 1 : -1, y > 0 ? p - w : -1, y < h - 1 ? p + w : -1]) {
          if (q >= 0 && m[q] && !etiqueta[q]) { etiqueta[q] = n; pila.push(q); }
        }
      }
      if (tam > mejorTam) { mejorTam = tam; mejor = n; }
    }
    const out = new Uint8Array(w * h);
    if (!n) return out;
    // Fondo conectado al borde (vecindad 4): lo que no se alcanza desde el borde es hueco y se rellena
    const fuera = new Uint8Array(w * h);
    const borde = (i) => { if (etiqueta[i] !== mejor && !fuera[i]) { fuera[i] = 1; pila.push(i); } };
    for (let x = 0; x < w; x++) { borde(x); borde((h - 1) * w + x); }
    for (let y = 0; y < h; y++) { borde(y * w); borde(y * w + w - 1); }
    while (pila.length) {
      const p = pila.pop(), x = p % w, y = (p - x) / w;
      if (x > 0) borde(p - 1); if (x < w - 1) borde(p + 1); if (y > 0) borde(p - w); if (y < h - 1) borde(p + w);
    }
    for (let i = 0; i < w * h; i++) out[i] = fuera[i] ? 0 : 1;
    return out;
  }

  // Largo y ancho por componentes principales, en píxeles
  function geometria(m, w, h) {
    let n = 0, mx = 0, my = 0;
    for (let i = 0; i < w * h; i++) if (m[i]) { n++; mx += i % w; my += Math.floor(i / w); }
    if (n < 20) return null;
    mx /= n; my /= n;
    let sxx = 0, syy = 0, sxy = 0;
    for (let i = 0; i < w * h; i++) if (m[i]) { const x = i % w - mx, y = Math.floor(i / w) - my; sxx += x * x; syy += y * y; sxy += x * y; }
    const ang = 0.5 * Math.atan2(2 * sxy, sxx - syy), c = Math.cos(ang), s = Math.sin(ang);
    let a0 = Infinity, a1 = -Infinity, b0 = Infinity, b1 = -Infinity;
    for (let i = 0; i < w * h; i++) if (m[i]) {
      const x = i % w - mx, y = Math.floor(i / w) - my, a = x * c + y * s, b = -x * s + y * c;
      a0 = Math.min(a0, a); a1 = Math.max(a1, a); b0 = Math.min(b0, b); b1 = Math.max(b1, b);
    }
    const largo = a1 - a0 + 1, ancho = b1 - b0 + 1;   // eje mayor y eje menor de la covarianza
    return {area: n, largo, ancho, relacion: largo / ancho};
  }

  async function segmentar(sesion, ort, gris, w, h) {
    const g = new Uint8Array(w * h);
    for (let i = 0; i < w * h; i++) g[i] = GAMMA[gris[i]];
    const r = reducirArea(g, w, h, ANCHO, ALTO);
    const x = new Float32Array(ANCHO * ALTO);
    for (let i = 0; i < x.length; i++) x[i] = (r[i] / 255 - 0.5) / 0.25;
    const t = performance.now();
    const salida = await sesion.run({imagen: new ort.Tensor("float32", x, [1, 1, ALTO, ANCHO])});
    const ms = performance.now() - t;
    const logits = salida[sesion.outputNames[0]].data;
    const prob = new Float32Array(logits.length);
    for (let i = 0; i < logits.length; i++) prob[i] = 1 / (1 + Math.exp(-logits[i]));
    const p = ampliarBilineal(prob, ANCHO, ALTO, w, h);
    const m = new Uint8Array(w * h);
    for (let i = 0; i < w * h; i++) m[i] = p[i] > 0.5 ? 1 : 0;
    const mascara = postProceso(m, w, h);
    return {mascara, ms, geo: geometria(mascara, w, h)};
  }

  const api = {segmentar, geometria, postProceso, reducirArea, ampliarBilineal};
  if (typeof module !== "undefined" && module.exports) module.exports = api; else raiz.Poza = api;
})(this);
