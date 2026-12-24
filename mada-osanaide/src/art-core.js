/* ============================================================
   art-core : 低解像度キャンバスに「刷った絵」を描くための道具
   ============================================================ */
const INK = '#2b2140';
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map(v => (v + .5) / 16);
const bay = (x, y) => BAYER[(y & 3) * 4 + (x & 3)];
const TAU = Math.PI * 2;
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const lerp = (a, b, t) => a + (b - a) * t;
const hash2 = (x, y) => { let h = (x * 374761393 + y * 668265263) | 0; h = (h ^ (h >>> 13)) * 1274126177 | 0; return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
const rgb = s => [parseInt(s.slice(1, 3), 16), parseInt(s.slice(3, 5), 16), parseInt(s.slice(5, 7), 16)];
const pack = s => { const [r, g, b] = rgb(s); return (255 << 24 | b << 16 | g << 8 | r) >>> 0; };
const mkc = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };

/* 形（ベクター）→ 陰影つきドット絵。
   layer: { p(g) 図形を塗る, c:[暗…明] 色, k ふくらみ(px), d ディザ量, flat 固定色番号, ol 内側の線, tex(x,y,i) 模様 } */
const FS = 4;
function forge(w, h, layers, o = {}) {
  const big = forge.c && forge.c.width >= w * FS && forge.c.height >= h * FS ? forge.c : (forge.c = mkc(Math.max(w * FS, 420), Math.max(h * FS, 420)));
  const g = big.getContext('2d', { willReadFrequently: true });
  const out = new Uint32Array(w * h), n = w * h, line = pack(o.line || INK);
  const L = o.light || [-.46, -.72, .52];
  for (const l of layers) {
    if (!l) continue;
    g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, w * FS, h * FS);
    g.setTransform(FS, 0, 0, FS, 0, 0); g.fillStyle = g.strokeStyle = '#000'; g.lineCap = g.lineJoin = 'round'; g.lineWidth = 1;
    l.p(g);
    const a = g.getImageData(0, 0, w * FS, h * FS).data;
    const m = new Uint8Array(n), D = new Float32Array(n);
    const th = (l.th || .46) * FS * FS * 255;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      let s = 0; for (let j = 0; j < FS; j++) { let i = ((y * FS + j) * w * FS + x * FS) * 4 + 3; for (let q = 0; q < FS; q++, i += 4) s += a[i]; }
      m[y * w + x] = s >= th ? 1 : 0;
    }
    if (l.ol) for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const i = y * w + x; if (m[i] || !out[i]) continue;
      if ((x && m[i - 1]) || (x < w - 1 && m[i + 1]) || (y && m[i - w]) || (y < h - 1 && m[i + w])) out[i] = l.ol === true ? line : pack(l.ol);
    }
    const C = l.c.map(pack), k = l.k || 7;
    if (l.flat === undefined) {
      const F = 1e6;
      for (let i = 0; i < n; i++) D[i] = m[i] ? F : 0;
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = y * w + x; if (!D[i]) continue; let v = D[i]; v = Math.min(v, (x ? D[i - 1] : 0) + 1, (y ? D[i - w] : 0) + 1, (x && y ? D[i - w - 1] : 0) + 1.41, (x < w - 1 && y ? D[i - w + 1] : 0) + 1.41); D[i] = v; }
      for (let y = h - 1; y >= 0; y--) for (let x = w - 1; x >= 0; x--) { const i = y * w + x; if (!D[i]) continue; let v = D[i]; v = Math.min(v, (x < w - 1 ? D[i + 1] : 0) + 1, (y < h - 1 ? D[i + w] : 0) + 1, (x < w - 1 && y < h - 1 ? D[i + w + 1] : 0) + 1.41, (x && y < h - 1 ? D[i + w - 1] : 0) + 1.41); D[i] = v; }
      for (let i = 0; i < n; i++) { const q = 1 - Math.min(D[i] / k, 1); D[i] = k * Math.sqrt(1 - q * q); }
      for (let pass = 0; pass < (l.sm ?? 2); pass++) { const E = D.slice(); for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) { const i = y * w + x; D[i] = (E[i] * 2 + E[i - 1] + E[i + 1] + E[i - w] + E[i + w]) / 6; } }
    }
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const i = y * w + x; if (!m[i]) continue;
      let q;
      if (l.flat !== undefined) q = l.flat;
      else {
        const dx = (x < w - 1 ? D[i + 1] : 0) - (x ? D[i - 1] : 0), dy = (y < h - 1 ? D[i + w] : 0) - (y ? D[i - w] : 0);
        const nz = 1.6, len = Math.hypot(dx, dy, nz);
        const lum = clamp((-dx * L[0] - dy * L[1] + nz * L[2]) / len, 0, 1);
        q = Math.floor(clamp(lum * 1.08 + (l.b || 0) + (bay(x, y) - .5) * (l.d ?? .16), 0, .999) * C.length);
      }
      if (l.rim) { const e = l.rim, xx = x + e.dx, yy = y + (e.dy || 0), j = yy * w + xx, edge = q2 => q2 < 0 || xx < 0 || xx >= w || yy < 0 || yy >= h || !m[j]; if (edge(0) && (!e.f || e.f(x, y))) { out[i] = pack(e.c); continue; } }
      if (l.tex) { q = l.tex(x, y, q); if (typeof q === 'string') { out[i] = pack(q); continue; } if (q < 0) continue; }
      out[i] = C[clamp(q, 0, C.length - 1)];
    }
  }
  if (o.outline !== false) {
    const src = out.slice(), ol = pack(o.outline || INK);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const i = y * w + x; if (src[i]) continue;
      if ((x && src[i - 1]) || (x < w - 1 && src[i + 1]) || (y && src[i - w]) || (y < h - 1 && src[i + w])) out[i] = ol;
    }
  }
  const c = mkc(w, h), cg = c.getContext('2d'), im = cg.createImageData(w, h);
  new Uint32Array(im.data.buffer).set(out); cg.putImageData(im, 0, 0);
  return c;
}
/* 図形ヘルパー */
const ell = (x, y, rx, ry, r = 0) => g => { g.beginPath(); g.ellipse(x, y, rx, ry ?? rx, r, 0, TAU); g.fill(); };
const poly = (...p) => g => { g.beginPath(); for (let i = 0; i < p.length; i += 2) g.lineTo(p[i], p[i + 1]); g.closePath(); g.fill(); };
const stroke = (w, ...p) => g => { g.lineWidth = w; g.beginPath(); g.moveTo(p[0], p[1]); for (let i = 2; i < p.length; i += 2) g.lineTo(p[i], p[i + 1]); g.stroke(); };
const curve = (w, x0, y0, ...p) => g => { g.lineWidth = w; g.beginPath(); g.moveTo(x0, y0); for (let i = 0; i < p.length; i += 4) g.quadraticCurveTo(p[i], p[i + 1], p[i + 2], p[i + 3]); g.stroke(); };
const blob = (x0, y0, ...p) => g => { g.beginPath(); g.moveTo(x0, y0); for (let i = 0; i < p.length; i += 6) g.bezierCurveTo(p[i], p[i + 1], p[i + 2], p[i + 3], p[i + 4], p[i + 5]); g.closePath(); g.fill(); };
const many = (...f) => g => f.forEach(q => q(g));
const at = (x, y, r, f, s = 1) => g => { g.save(); g.translate(x, y); g.rotate(r); g.scale(s, s); f(g); g.restore(); };

/* 文字で書いたドット絵 */
function spr(rows, pal) {
  if (typeof rows === 'string') rows = rows.split('\n').filter(r => r.length);
  const w = Math.max(...rows.map(r => r.length)), h = rows.length, c = mkc(w, h), g = c.getContext('2d');
  rows.forEach((r, y) => { for (let x = 0; x < r.length; x++) { const q = pal[r[x]]; if (q) { g.fillStyle = q; g.fillRect(x, y, 1, 1); } } });
  return c;
}
const flip = c => { const d = mkc(c.width, c.height), g = d.getContext('2d'); g.translate(c.width, 0); g.scale(-1, 1); g.drawImage(c, 0, 0); return d; };
/* シルエット塗り（被弾フラッシュ・影） */
const tintCache = new Map();
function tint(c, col) {
  let m = tintCache.get(c); if (!m) tintCache.set(c, m = {});
  if (m[col]) return m[col];
  const d = mkc(c.width, c.height), g = d.getContext('2d'); g.drawImage(c, 0, 0); g.globalCompositeOperation = 'source-in'; g.fillStyle = col; g.fillRect(0, 0, c.width, c.height);
  return m[col] = d;
}
