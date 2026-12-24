/* ============================================================
   art-scene : 空・地面・建物・城
   ============================================================ */
/* 網点グラデーション */
function grad(g, x, y, w, h, cols, ease = 1) {
  const c = mkc(w, h), q = c.getContext('2d'), im = q.createImageData(w, h), px = new Uint32Array(im.data.buffer), C = cols.map(pack), n = C.length - 1;
  for (let j = 0; j < h; j++) { const u = Math.pow(j / Math.max(1, h - 1), ease) * n; for (let i = 0; i < w; i++) { const k = clamp(Math.floor(u + bay(i, j) * .98), 0, n); px[j * w + i] = C[k]; } }
  q.putImageData(im, 0, 0); g.drawImage(c, x, y);
}
/* 円形の網点 */
function halo(g, cx, cy, r0, r1, col, pw = 1) {
  g.fillStyle = col;
  for (let y = Math.floor(cy - r1); y <= cy + r1; y++) for (let x = Math.floor(cx - r1); x <= cx + r1; x++) { const d = Math.hypot(x - cx, y - cy); if (d > r1) continue; const v = d < r0 ? 1 : Math.pow(1 - (d - r0) / (r1 - r0), pw); if (v > bay(x, y)) g.fillRect(x, y, 1, 1); }
}
const noise1 = (x, s) => { const i = Math.floor(x), f = x - i, a = hash2(i, s), b = hash2(i + 1, s); return a + (b - a) * f * f * (3 - 2 * f); };
function hill(g, W, y0, amp, freq, seed, H, cols) { /* cols:[面, 影] */
  for (let x = 0; x < W; x++) { const y = Math.round(y0 - amp * noise1(x * freq, seed) - amp * .35 * noise1(x * freq * 3.1, seed + 9)); g.fillStyle = cols[0]; g.fillRect(x, y, 1, H - y); if (cols[1]) { g.fillStyle = cols[1]; for (let j = y; j < H; j++) if ((j - y) / 26 > bay(x, j)) g.fillRect(x, j, 1, 1); } if (cols[2]) { g.fillStyle = cols[2]; g.fillRect(x, y, 1, 1); } }
}
const A = {}; /* 焼いた部品 */
/* タイトルに要るものだけ先に。残りは表示したあとで */
function buildSceneFirst() {
  const cloud = (w, h, seed, ramp) => forge(w, h, [{ p: g => { for (let i = 0; i < 9; i++) { const u = i / 8, r = h * (.22 + .24 * Math.sin(u * Math.PI)) * (0.8 + .5 * hash2(i, seed)); ell(w * (.12 + .76 * u), h * .82 - r * .7, r * 1.15, r)(g); } g.clearRect(0, h * .84, w, h); }, c: ramp, k: h * .32, d: .3 }], { outline: false });
  A.cloudD = [cloud(74, 30, 1, ['#b9d9f2', '#dff1fa', '#fffefa']), cloud(52, 20, 5, ['#b9d9f2', '#dff1fa', '#fffefa'])];
  A.cloudT = [cloud(96, 36, 2, ['#f58a7a', '#ffb592', '#ffe3c0']), cloud(64, 22, 7, ['#e8738a', '#ff9f8a', '#ffd3b0'])];
  A.cloudN = [cloud(80, 26, 3, ['#5a3a86', '#8a4f9c', '#c06a9c']), cloud(56, 18, 8, ['#5a3a86', '#8a4f9c', '#c06a9c'])];
  A.castle = drawCastle();
}
function buildSceneRest() {
  const tree = (ramp, trunk, seed = 0) => forge(26, 34, [
    { p: many(poly(10.5, 22, 15.5, 22, 16.5, 32, 9.5, 32)), c: trunk, k: 3 },
    { p: many(ell(13, 14, 10.5, 10), ell(7, 18, 6, 5.5), ell(19, 18, 6, 5.5), ell(12 + seed, 7, 6, 5)), c: ramp, k: 9, d: .42, ol: true },
  ]);
  A.tree = [tree(['#1f6b55', '#2f8f5b', '#58b958', '#a9e070'], ['#5a3040', '#8a4a38', '#b5683c']), tree(['#1f6b55', '#2f8f5b', '#58b958', '#a9e070'], ['#5a3040', '#8a4a38', '#b5683c'], 3)];
  A.treeN = [tree(['#241a48', '#3d2a68', '#6a3f86', '#b0608f'], ['#241a3a', '#3d2a4c', '#5a3a5c']), tree(['#241a48', '#3d2a68', '#6a3f86', '#b0608f'], ['#241a3a', '#3d2a4c', '#5a3a5c'], 3)];
  const house = (roof, wall, sym) => forge(54, 58, [
    { p: poly(6, 28, 48, 28, 48, 56, 6, 56), c: wall, k: 3, d: .1 },
    { p: g => { for (let i = 0; i < 5; i++) g.fillRect(6, 34 + i * 5 + .1, 42, .9); }, c: ['#d9cbd8'], flat: 0 },
    { p: many(poly(8, 28, 11, 28, 11, 56, 8, 56), poly(43, 28, 46, 28, 46, 56, 43, 56)), c: ['#7a4030', '#b5683c'], k: 2 },
    { p: poly(41, 4, 47, 4, 47, 16, 41, 16), c: ['#8f9ac6', '#cdd6ec'], k: 3, ol: true },
    { p: poly(27, 3, 53, 28, 50, 32, 4, 32, 1, 28), c: roof, k: 7, ol: true, d: .12, tex: (x, y, i) => (y % 6 === 5 || (x + (Math.floor(y / 6) & 1) * 4) % 8 === 0) && y > 6 ? Math.max(0, i - 1) : i },
    { p: many(ell(27, 44, 6.5, 6.5), poly(20.5, 44, 33.5, 44, 33.5, 56, 20.5, 56)), c: ['#5a3040', '#8a4a38', '#b5683c'], k: 4, ol: true },
    { p: ell(30.4, 50, 1, 1), c: ['#ffc83a'], flat: 0 },
    { p: many(poly(12.5, 40, 18.5, 40, 18.5, 47, 12.5, 47), poly(35.5, 40, 41.5, 40, 41.5, 47, 35.5, 47)), c: ['#ffe28a'], flat: 0, ol: '#7a4030' },
    { p: many(stroke(.9, 15.5, 40, 15.5, 47), stroke(.9, 38.5, 40, 38.5, 47), stroke(.9, 12.5, 43.5, 18.5, 43.5), stroke(.9, 35.5, 43.5, 41.5, 43.5)), c: ['#7a4030'], flat: 0, th: .4 },
    sym ? { p: many(ell(27, 20, 6.4, 6.4)), c: ['#cdd6ec', '#fffefa'], k: 4, ol: true } : null,
    sym ? { p: at(27, 20, .8, many(poly(-1.4, 4.4, 1.4, 4.4, 1.4, -2, -1.4, -2), poly(-1.4, -2, 1.4, -2, 0, -4.8))), c: ['#ee3b24'], flat: 0 } : null,
  ]);
  A.house = [house(R.red, ['#e6d6e0', '#fbf3ee', '#fffefa']), house(['#b5641e', '#e8942a', '#ffc83a', '#ffe58a'], ['#e6d6e0', '#fbf3ee', '#fffefa'], 1)];
  A.bush = forge(18, 14, [{ p: many(ell(9, 8, 7, 5), ell(5, 9, 4, 4), ell(13, 9, 4, 4)), c: ['#1f6b55', '#2f8f5b', '#58b958', '#a9e070'], k: 6, d: .3 }]);
  A.rock = forge(16, 12, [{ p: blob(2, 11, 1, 5, 5, 1, 9, 2, 14, 3, 15, 7, 14, 11, 10, 11.5, 6, 11.5, 2, 11), c: ['#6f79a8', '#9fa9cf', '#cdd6ec', '#fffefa'], k: 6 }]);
  A.fence = spr(['................', '..KKK......KKK..', '.KnBBK....KnBBK.', '.KnBBKKKKKKnBBK.', '.KnBnnnnnnnnBBK.', '.KnBBBBBBBBnBBK.', '.KnBBKKKKKKnBBK.', '.KnBnnnnnnnnBBK.', '.KnBBBBBBBBnBBK.', '.KnBBKKKKKKnBBK.', '.KnBBK....KnBBK.', '..KKK......KKK..'], P);
  A.pillar = forge(20, 46, [{ p: poly(4, 6, 16, 6, 16, 40, 4, 40), c: ['#2b2348', '#463a74', '#6a5aa6', '#a596dd'], k: 6 }, { p: many(poly(2, 2, 18, 2, 17, 8, 3, 8), poly(2, 38, 18, 38, 19, 45, 1, 45)), c: ['#2b2348', '#463a74', '#6a5aa6', '#a596dd'], k: 3, ol: true }]);
  A.hand = [0, 1].map(k => forge(74, 96, [
    { p: g => { g.beginPath(); g.moveTo(22, -4); g.bezierCurveTo(18, 20, 26, 34, 24, 52); g.lineTo(52, 52); g.bezierCurveTo(50, 34, 58, 20, 52, -4); g.closePath(); g.fill(); }, c: R.dark, k: 9, d: .2 },
    { p: blob(20, 50, 16, 44, 58, 44, 55, 50, 58, 62, 54, 70, 38, 71, 22, 70, 17, 62, 20, 50), c: ['#b98fb8', '#e9d3e6', W0], k: 9, ol: '#160e2a' },
    { p: many(...(k ? [[24, 66, 20, 78, 27, 84], [32, 69, 31, 82, 34, 88], [41, 69, 42, 82, 40, 88], [50, 66, 54, 77, 47, 84]] : [[23, 65, 13, 76, 14, 88], [32, 69, 29, 82, 30, 93], [42, 69, 45, 82, 45, 93], [51, 65, 61, 75, 61, 87]]).map(a => curve(7, a[0], a[1], a[2], a[3], a[4], a[5]))), c: ['#b98fb8', '#e9d3e6', W0], k: 4, ol: '#160e2a' },
    { p: k ? curve(7, 55, 54, 66, 58, 57, 70) : curve(7, 55, 54, 68, 56, 70, 68), c: ['#b98fb8', '#e9d3e6', W0], k: 4, ol: '#160e2a' },
  ], { outline: '#160e2a' }));
}
function drawCastle() {
  const W = 176, H = 128, b = 122, wall = ['#241c42', '#3a2f68', '#574a92', '#8878c8'], roof = R.red;
  const tower = (x, w, top, r) => [
    { p: poly(x - w / 2, top, x + w / 2, top, x + w / 2, b, x - w / 2, b), c: wall, k: 7, ol: true, d: .16, tex: (px, py, i) => ((py % 7 === 0) || ((px + (Math.floor(py / 7) & 1) * 5) % 10 === 0)) ? Math.max(0, i - 1) : i },
    { p: g => { for (let i = 0; i < 3; i++) g.fillRect(x - w / 2 - 2 + i * ((w + 4) / 2.5), top - 5, (w + 4) / 5, 6); g.fillRect(x - w / 2 - 2, top - 1, w + 4, 5); }, c: wall, k: 3, ol: true },
    r ? { p: poly(x, top - r, x + w / 2 + 4, top - 2, x - w / 2 - 4, top - 2), c: roof, k: 7, ol: true, d: .14 } : null,
    r ? { p: many(stroke(1.2, x, top - r - 9, x, top - r + 1), poly(x, top - r - 9, x + 9, top - r - 6, x, top - r - 3)), c: ['#ffc83a'], flat: 0, ol: true } : null,
    { p: many(ell(x, top + 14, 2.6, 3), poly(x - 2.6, top + 14, x + 2.6, top + 14, x + 2.6, top + 21, x - 2.6, top + 21)), c: ['#ffe28a'], flat: 0, ol: '#1a1230' },
  ].filter(Boolean);
  return forge(W, H, [
    ...tower(64, 26, 34, 26), ...tower(112, 26, 34, 26),
    { p: poly(30, 62, 146, 62, 146, b, 30, b), c: wall, k: 8, ol: true, d: .14, tex: (px, py, i) => ((py % 7 === 0) || ((px + (Math.floor(py / 7) & 1) * 5) % 10 === 0)) ? Math.max(0, i - 1) : i },
    { p: g => { for (let i = 0; i < 9; i++) g.fillRect(28 + i * 13.6, 55, 8, 8); g.fillRect(28, 60, 120, 5); }, c: wall, k: 3, ol: true },
    ...tower(20, 30, 50, 30), ...tower(156, 30, 50, 30),
    { p: poly(68, 48, 108, 48, 108, b, 68, b), c: wall, k: 8, ol: true, d: .14, tex: (px, py, i) => ((py % 7 === 0) || ((px + (Math.floor(py / 7) & 1) * 5) % 10 === 0)) ? Math.max(0, i - 1) : i },
    { p: g => { for (let i = 0; i < 4; i++) g.fillRect(65 + i * 12.4, 40, 8, 9); g.fillRect(65, 46, 46, 5); }, c: wall, k: 3, ol: true },
    { p: g => { g.lineWidth = 3.4; g.beginPath(); g.arc(88, 67, 8, -1, 4.9); g.stroke(); }, c: [W0], flat: 0, ol: '#1a1230' },
    { p: many(ell(88, 98, 14, 14), poly(74, 98, 102, 98, 102, b, 74, b)), c: ['#1a1230', '#2b2140'], k: 6, ol: '#0f0920' },
    { p: many(ell(88, 99, 10.5, 11), poly(77.5, 99, 98.5, 99, 98.5, b, 77.5, b)), c: ['#5a3040', '#8a4a38', '#b5683c'], k: 5, ol: true, tex: (x, y, i) => (x === 87 || x === 88) ? '#2b2140' : (y % 9 === 0 ? 0 : i) },
    { p: many(ell(85, 108, 1.2, 1.6), ell(91, 108, 1.2, 1.6)), c: ['#ffc83a'], flat: 0 },
    { p: many(poly(50, 78, 56, 78, 56, 88, 50, 88), poly(120, 78, 126, 78, 126, 88, 120, 88)), c: ['#ffe28a'], flat: 0, ol: '#1a1230' },
  ]);
}
/* ---- 戦闘背景：静止部分を焼いて、動く部分は毎フレーム重ねる ---- */
const bgCache = {};
function battleBg(id, W, H) {
  const key = id + W + 'x' + H; if (bgCache[key]) return bgCache[key];
  for (const k in bgCache) if (k.startsWith(id)) delete bgCache[k];
  const c = mkc(W, H), g = c.getContext('2d'), hz = Math.round(H * .56);
  if (id === 'meadow') {
    grad(g, 0, 0, W, hz + 8, ['#54bdf0', '#7fd3f4', '#b2e8f4', '#e9fbee', '#fff6d8']);
    halo(g, W * .82, H * .16, 9, 30, '#fff6c8', 1.6);
    g.drawImage(A.cloudD[0], Math.round(W * .02), hz - 40); g.drawImage(A.cloudD[1], Math.round(W * .62), hz - 34); g.drawImage(A.cloudD[0], Math.round(W * .74), hz - 30);
    hill(g, W, hz + 3, 18, .022, 3, H, ['#9ed8d2', '#86c9c8']);
    hill(g, W, hz + 6, 12, .035, 8, H, ['#7ccb86', '#5fb878', '#a9e49a']);
    for (let i = 0; i < W / 13; i++) { const x = Math.round(hash2(i, 4) * W), y = hz + 4 - Math.round(hash2(i, 6) * 5); halo(g, x, y, 2, 4, '#3a9568'); }
    hill(g, W, hz + 12, 5, .02, 5, H, ['#8fd96c', '#6fc45f', '#c4f08c']);
    for (let i = 0; i < W * .7; i++) { const x = hash2(i, 11) * W | 0, y = hz + 14 + (hash2(i, 12) ** .7) * (H - hz - 14) | 0; g.fillStyle = hash2(i, 13) > .5 ? '#4fae58' : '#b5ea82'; g.fillRect(x, y, 1, 2); g.fillRect(x + 1, y + 1, 1, 1); }
    for (let i = 0; i < W / 9; i++) { const x = hash2(i, 21) * W | 0, y = hz + 18 + hash2(i, 22) * (H - hz - 24) | 0; g.fillStyle = ['#fffefa', '#ffd23c', '#ff9dbd'][i % 3]; g.fillRect(x - 1, y, 3, 1); g.fillRect(x, y - 1, 1, 3); g.fillStyle = '#e8942a'; g.fillRect(x, y, 1, 1); }
  } else if (id === 'dusk') {
    grad(g, 0, 0, W, hz + 8, ['#2f2768', '#553a92', '#9a4f9c', '#e0688a', '#ff9f74', '#ffd79a'], .9);
    for (let i = 0; i < W / 6; i++) { const x = hash2(i, 31) * W | 0, y = hash2(i, 32) * hz * .5 | 0; g.fillStyle = i % 4 ? '#c9aef7' : '#fffefa'; g.fillRect(x, y, 1, 1); }
    halo(g, W * .2, H * .2, 8, 22, '#ffe9c0', 2.2); g.fillStyle = '#fff6dc'; ell(W * .2, H * .2, 8, 8)(g);
    g.drawImage(A.cloudN[0], Math.round(W * .42), 8); g.drawImage(A.cloudN[1], Math.round(W * .02), hz - 34);
    hill(g, W, hz + 4, 16, .024, 14, H, ['#7a4490', '#643680']);
    hill(g, W, hz + 8, 9, .05, 17, H, ['#4e2c70', '#40245f']);
    for (let i = 0; i < W / 22 + 1; i++) { const x = Math.round(i * 23 - 8 + hash2(i, 41) * 9); if (Math.abs(x + 13 - W * .62) < 30) continue; g.drawImage(A.treeN[i & 1], x, hz - 20 + Math.round(hash2(i, 42) * 5)); }
    hill(g, W, hz + 14, 4, .02, 19, H, ['#5a3878', '#482c66', '#8a5a9c']);
    /* 道 */
    for (let y = hz + 13; y < H; y++) { const u = (y - hz - 13) / (H - hz - 13), w = 7 + u * u * W * .34, m = W * .58 - u * W * .1; g.fillStyle = '#c98a94'; for (let x = Math.floor(m - w); x < m + w; x++) { const e = Math.min(1, (w - Math.abs(x - m)) / 7); if (e > bay(x, y)) g.fillRect(x, y, 1, 1); } g.fillStyle = '#a56a8a'; for (let x = Math.floor(m - w); x < m + w; x++) if (hash2(x, y) > .93) g.fillRect(x, y, 2, 1); }
    for (let i = 0; i < W * .5; i++) { const x = hash2(i, 51) * W | 0, y = hz + 16 + hash2(i, 52) * (H - hz - 16) | 0; g.fillStyle = hash2(i, 53) > .4 ? '#3a2458' : '#9a6aa8'; g.fillRect(x, y, 1, 2); }
  } else if (id === 'sunset') {
    grad(g, 0, 0, W, hz + 10, ['#8f1f3a', '#c8332f', '#ee5a2c', '#ff8a3a', '#ffb84a'], .85);
    const sx = Math.round(W * .62), sy = Math.round(hz * .66), sr = Math.round(Math.min(H * .4, W * .36));
    halo(g, sx, sy, sr, sr * 1.35, '#ffc85a', 1.8); g.fillStyle = '#ffe58a'; ell(sx, sy, sr, sr)(g); halo(g, sx + sr * .2, sy + sr * .25, 0, sr * .9, '#fff3b8', 1.2);
    g.fillStyle = '#f0982f'; for (let i = 0; i < 60; i++) { const a = i / 60 * TAU, l = i % 5 ? 2 : 6; for (let k = 0; k < l; k++) g.fillRect(Math.round(sx + Math.sin(a) * (sr - 3 - k)), Math.round(sy - Math.cos(a) * (sr - 3 - k)), i % 5 ? 1 : 2, i % 5 ? 1 : 2); }
    g.drawImage(A.cloudT[0], Math.round(W * -.08), Math.round(H * .1)); g.drawImage(A.cloudT[1], Math.round(W * .74), Math.round(H * .04));
    /* 城の影 */
    const cs = tint(shrink(A.castle, 66), '#5e1838'); g.drawImage(cs, Math.round(W * .02 - 8), hz - 52);
    hill(g, W, hz + 8, 6, .04, 27, H, ['#6b1f42', '#561638']);
    hill(g, W, hz + 14, 4, .02, 29, H, ['#a8433f', '#8a2f42', '#e8744a']);
    for (let i = 0; i < W * .6; i++) { const x = hash2(i, 61) * W | 0, y = hz + 16 + hash2(i, 62) * (H - hz - 16) | 0; g.fillStyle = hash2(i, 63) > .4 ? '#6b1f42' : '#ff9a5a'; g.fillRect(x, y, 1, 2); }
  } else if (id === 'throne') {
    grad(g, 0, 0, W, H, ['#a81c2c', '#d42c28', '#ee3b24', '#f4522f', '#ee3b24', '#c42630']);
    /* 最後のページ（床） */
    const fy = Math.round(H * .66), vx = W * .56;
    for (let y = fy; y < H; y++) {
      const u = (y - fy) / (H - fy), half = W * (.3 + u * .62), curl = Math.round(Math.pow(Math.abs(u - .5) * 2, 2) * 2);
      for (let x = 0; x < W; x++) {
        const d = (x - vx) / half; if (Math.abs(d) > 1) { if (Math.abs(d) < 1.03) { g.fillStyle = '#7a1230'; g.fillRect(x, y, 1, 1); } continue; }
        const near = Math.abs(d) < .035; let col = '#fff4ee'; if (Math.abs(d) < .12 && (.12 - Math.abs(d)) * 7 > bay(x, y)) col = '#f0c4c0'; if (near) col = '#c98a94';
        g.fillStyle = col; g.fillRect(x, y, 1, 1);
      }
    }
    g.fillStyle = '#7a1230'; g.fillRect(Math.round(vx - W * .3), fy - 1, Math.round(W * .6), 1);
    for (let r = 0; r < 9; r++) { const u = Math.pow((r + .7) / 9.4, 1.5), y = Math.round(fy + u * (H - fy)), half = W * (.3 + u * .62), cw = 1 + u * 3.4, hh = Math.max(1, Math.round(u * 3)); for (const sd of [-1, 1]) for (let k = 0; k < 14; k++) { if (hash2(r * 31 + k, sd + 5) < .26) continue; const d = sd * (.12 + k * .06); if (Math.abs(d) > .92) break; g.fillStyle = '#caa9bc'; g.fillRect(Math.round(vx + d * half), y, Math.max(1, Math.round(cw * 1.3)), hh); } }
  } else if (id === 'black') { g.fillStyle = '#0d0818'; g.fillRect(0, 0, W, H); }
  return bgCache[key] = c;
}
/* 文字のしずく（魔王の間に降る、書きかけのことば） */
const KANA = 'あいうえおかきくけこさしすせそたちつてとなにぬねのはひふへほまみむめもやゆよらりるれろわをん';
const glyphCache = {};
function glyph(ch, col, sz = 16) {
  const k = ch + col + sz; if (glyphCache[k]) return glyphCache[k];
  const w = /[\x20-\x7e]/.test(ch) ? sz / 2 : sz, c = mkc(w, sz + 2), g = c.getContext('2d', { willReadFrequently: true });
  g.font = `16px "Dot", monospace`; g.textBaseline = 'alphabetic'; g.fillStyle = '#000'; if (sz !== 16) g.scale(sz / 16, sz / 16); g.fillText(ch, 0, 14);
  const im = g.getImageData(0, 0, w, sz + 2), p = pack(col), d = new Uint32Array(im.data.buffer); for (let i = 0; i < d.length; i++) d[i] = (d[i] >>> 24) > (sz < 16 ? 70 : 110) ? p : 0; g.putImageData(im, 0, 0);
  return glyphCache[k] = c;
}
function dotText(g, s, x, y, col, ol, bold) {
  s = String(s); let w = 0; for (const ch of s) w += /[\x20-\x7e]/.test(ch) ? 8 : 16; let X = Math.round(x - w / 2); y = Math.round(y);
  const pass = (c, dx, dy) => { let q = X; for (const ch of s) { const im = glyph(ch, c); g.drawImage(im, q + dx, y + dy); q += im.width; } };
  if (ol) for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1], [-1, -1], [1, 1], [1, -1], [-1, 1], [2, 0], [2, 1], [0, 2], [1, 2], [2, 2]]) pass(ol, dx, dy);
  pass(col, 0, 0); if (bold !== false) pass(col, 1, 0);
}
