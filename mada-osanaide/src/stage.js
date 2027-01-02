/* ============================================================
   stage : 上半分の「さし絵」を毎フレーム描く
   ============================================================ */
const cv = $('#cv'), stageEl = $('#stage');
const St = { mode: 'none', W: 168, H: 130, k: 3, t: 0, g: cv.getContext('2d', { willReadFrequently: true }), shake: 0, parts: [], pops: [], inv: 0, cover: 0, coverCol: '#0d0818', draw: {} };
/* UIの1ドット（--u）と 文字（--t / --tb）を、画素の整数倍に決める。ここがずれると 線の太さが ばらつく */
function units() {
  const d = devicePixelRatio || 1, vw = innerWidth, st = document.documentElement.style, wide = game.classList.contains('wide'), roomy = wide && innerHeight >= 620, U = Math.max(1, wide ? Math.round((roomy ? 3 : 2.2) * d) : Math.floor(Math.min(vw * d / 158, 3.2 * d)));
  /* ねらいの大きさに いちばん近い整数倍。とおすぎる画面（等倍のPCなど）だけ 半分きざみも ゆるす */
  const pick = (px, tol) => { const k = px * d / 16, n = Math.max(1, Math.round(k)); return 16 * (Math.abs(n - k) <= k * tol ? n : Math.round(k * 2) / 2) / d; }, t = pick(roomy ? 24 : 16, .2), tb = pick(roomy ? 32 : 22, .15); game.classList.toggle('roomy', roomy);
  st.setProperty('--u', U / d + 'px'); st.setProperty('--t', t + 'px'); st.setProperty('--tb', tb + 'px'); const n = (px, odd) => Math.round(px * d / U) | odd; st.setProperty('--na', n(46, 1)); st.setProperty('--nl', n(50, 0)); st.setProperty('--nv', n(vw < 345 ? 38 : 43, 0)); skin(U, game.dataset.area);
}
function fit() {
  units(); measure(); const w = stageEl.clientWidth || 390, h = stageEl.clientHeight || 300, d = devicePixelRatio || 1;
  const k = Math.max(1, Math.floor(Math.min(w * d / 158, h * d / (game.classList.contains('full') ? 236 : 118)))); St.k = k;
  const W = Math.ceil(w * d / k), H = Math.ceil(h * d / k); if (W !== St.W || H !== St.H) { St.W = cv.width = W; St.H = cv.height = H; }
  cv.style.width = W * k / d + 'px'; cv.style.height = H * k / d + 'px'; St.g.imageSmoothingEnabled = false; St.css = k / d; game.style.setProperty('--s', St.css + 'px'); layTitle();
  if (cur?.M) { for (const k2 in cur.hs) cur.hs[k2].tile.style.transition = 'none'; relayout(cur.M); } for (const k2 in Pk) dressPocket(Pk[k2]);
}
const R1 = () => Math.random();

/* ---- コマを焼く（1枚ずつ。タイトル画面のあいだに進める）---- */
const Film = {}; const bakeJobs = [];
const FILM = {
  moji: [8, i => drawMoji(i / 8), () => ({ hurt: drawMoji(0, 1) })], botsu: [8, i => drawBotsu(i / 8)], shime: [8, i => drawShime(i / 8), () => ({ s1: drawShime(.2, .5), s2: drawShime(.2, 1) })],
  oshi: [8, i => drawOshi(i / 8), () => ({ sad: drawOshi(.2, 1) })], hero: [6, i => drawHeroBack(i / 6), () => ({ p1: drawHeroBack(.1, 1), p2: drawHeroBack(.1, 2), p3: drawHeroBack(.1, 3), p4: drawHeroBack(.1, 4) })],
};
function bake(id) { const f = Film[id] ||= { fr: [], x: null }, [n, fn, ex] = FILM[id]; while (f.fr.length < n) f.fr.push(fn(f.fr.length)); if (ex && !f.x) f.x = ex(); f.x ||= {}; return f; }
function bakeStep() { for (const id of ['hero', 'oshi', 'moji', 'botsu', 'shime']) { const f = Film[id] ||= { fr: [], x: null }, [n, fn, ex] = FILM[id]; if (f.fr.length < n) { f.fr.push(fn(f.fr.length)); return true; } if (!f.x) { f.x = ex ? ex() : {}; return true; } } return false; }

/* ダメージ数字（太いドット） */
const DG = {
  '0': '.#####./#######/##...##/##...##/##...##/##...##/##...##/##...##/#######/.#####.',
  '1': '...##../..###../.####../.####../...##../...##../...##../...##../.######/.######',
  '2': '.#####./#######/##...##/.....##/....###/...###./..###../.###.../#######/#######',
  '3': '.#####./#######/##...##/.....##/..####./..####./.....##/##...##/#######/.#####.',
  '4': '....##./...###./..####./.##.##./##..##./##..##./#######/#######/....##./....##.',
  '5': '#######/#######/##...../######./#######/.....##/.....##/##...##/#######/.#####.',
  '6': '.#####./#######/##...../######./#######/##...##/##...##/##...##/#######/.#####.',
  '7': '#######/#######/##...##/....##./....##./...##../...##../..##.../..##.../..##...',
  '8': '.#####./#######/##...##/##...##/.#####./#######/##...##/##...##/#######/.#####.',
  '9': '.#####./#######/##...##/##...##/#######/.######/.....##/.....##/#######/.#####.',
  '+': '......./......./..##.../..##.../######./######./..##.../..##.../......./.......',
  '?': '.#####./#######/##...##/.....##/....##./...##../...##../......./...##../...##..',
};
const numC = {};
function numPic(s, col) { const k = s + col; if (numC[k]) return numC[k]; const n = s.length, c = mkc(n * 8 + 3, 13), g = c.getContext('2d'), put = (dx, dy) => [...s].forEach((ch, i) => (DG[ch] || DG['?']).split('/').forEach((r, y) => { for (let x = 0; x < 7; x++) if (r[x] === '#') g.fillRect(1 + i * 8 + x + dx, 1 + y + dy, 1, 1); })); g.fillStyle = INK; for (let y = -1; y < 3; y++) for (let x = -1; x < 2; x++) put(x, y); g.fillStyle = col; put(0, 0); return numC[k] = c; }
/* ---- つぶ・数字 ---- */
function puff(x, y, n, cols, o = {}) { if (TEST) return; for (let i = 0; i < n; i++) { const a = o.a ?? R1() * TAU, v = (o.v ?? 1.4) * (.4 + R1()); St.parts.push({ x: x + rj(o.r ?? 8), y: y + rj(o.r ?? 8), vx: Math.cos(a) * v + (o.vx || 0), vy: Math.sin(a) * v + (o.vy || 0), g: o.g ?? .06, l: (o.l ?? 34) * (.6 + R1() * .7), c: cols[i % cols.length], s: o.s ?? 2, ch: o.ch ? o.ch[i % o.ch.length] : 0 }); } }
function pop(x, y, s, col, big) { if (TEST) return; St.pops.push({ x, y, s: String(s), col, big, t: 0 }); }
function drawParts(g) {
  St.parts = St.parts.filter(p => { p.x += p.vx; p.y += p.vy; p.vy += p.g; p.l--; if (p.l < 0) return false; if (p.ch) { if (p.l > 6 || p.l & 1) g.drawImage(glyph(p.ch, p.c), Math.round(p.x - 8), Math.round(p.y - 8)); } else { g.fillStyle = p.c; const s = p.l < 8 ? 1 : p.s; g.fillRect(Math.round(p.x), Math.round(p.y), s, s); } return true; });
  St.pops = St.pops.filter(p => {
    p.t++; const im = numPic(p.s, p.col); if (p.big) { const z = p.t < 6 ? 5 - p.t * .5 : 2 + (p.s.length < 5 && St.W > 150 ? 1 : 0), w = im.width * z, h = im.height * z; g.drawImage(im, Math.round(clamp(p.x - w / 2, 2, Math.max(2, St.W - w - 2))), Math.round(p.y - h / 2), Math.round(w), Math.round(h)); return p.t < 64; }
    const y = p.y - Math.abs(Math.sin(Math.min(p.t / 13, 1) * Math.PI)) * 13 - Math.min(p.t, 40) * .12; g.drawImage(im, Math.round(clamp(p.x - im.width / 2, 2, St.W - im.width - 2)), Math.round(y - 7)); return p.t < 52;
  });
}
const ICON = { dmg: ['....K....', '...KrK...', '.KKKrKKK.', '.KrrrrrK.', 'KrrrwrrrK', '.KrrrrrK.', '.KKKrKKK.', '...KrK...', '....K....'], heal: ['..KKKKK..', '..KgggK..', 'KKKgggKKK', 'KgggwgggK', 'KggwwwggK', 'KgggwgggK', 'KKKgggKKK', '..KgggK..', '..KKKKK..'], exp: ['....K....', '...KyK...', 'KKKyyyKKK', 'KyyyzyyyK', '.KyyzyyK.', '..KyyyK..', '.KyyKyyK.', '.KyK.KyK.', '..K...K..'], gold: ['..KKKKK..', '.KyyyyyK.', 'KyyzzyyYK', 'KyzyyyyYK', 'KyzyKyyYK', 'KyyyKyyYK', 'KyyyyyyYK', '.KYYYYYK.', '..KKKKK..'], psn: ['..KKK....', '.KvvvK.KK', '.KvwvKKvK', '.KvvvK.KK', '..KKKKKK.', 'KK..KvvvK', 'KvK.KvwvK', 'KKK.KvvvK', '.....KKK.'], ink: ['....K....', '...KrK...', '...KrK...', '..KrrrK..', '.KrrrrrK.', '.KqrrrrK.', '.KqqrrrK.', '..KrrrK..', '...KKK...'], any: ['.KKKKKKK.', 'KwwwwwwwK', 'KwwKKKwwK', 'KwwwwKwwK', 'KwwwKwwwK', 'KwwwwwwwK', 'KwwwKwwwK', 'KwwwwwwwK', '.KKKKKKK.'] };
const icons = {}; const icon = k => icons[k] ||= spr(ICON[k], P);
const ECOL = { dmg: '#ff5a44', heal: '#7dff7a', exp: '#ffe14a', gold: '#ffd23c', psn: '#c98aff', ink: '#ff8a70', any: '#fffefa' };
/* まだ起きていないこと：網点で透けた予告 */
function drawGhost(g, gh, x, y) { const on = calm || Math.floor(St.t / 300) & 1, im = numPic(String(gh.n), on ? ECOL[gh.e] : '#fffefa'), ic = icon(gh.e), w = im.width + 12, X = Math.round(clamp(x - w / 2, 2, St.W - w - 2)), Y = Math.round(y + 4 + (calm ? 0 : Math.sin(St.t / 180) * 2)); g.drawImage(on ? ic : tint(ic, '#fffefa'), X, Y + 2); g.drawImage(im, X + 11, Y); }
function ringAt(g, x, y, rx, ry, col) { g.fillStyle = col; const n = 26, o = St.t / 700; for (let i = 0; i < n; i++) { if (i % 3 === 2) continue; const a = i / n * TAU + o; g.fillRect(Math.round(x + Math.cos(a) * rx), Math.round(y + Math.sin(a) * ry), 2, 1); } }

/* ============ バトル ============ */
const B = {};
function resetB(bg) { Object.assign(B, { bg, foe: null, clones: 0, cloneSpr: null, min: null, ghost: null, hx: 0, hy: 0, pose: 0, hf: 0, fx: 0, fy: 0, ff: 0, fpose: null, diss: 0, slash: null, cam: null, dark: 0, big: 0, zzz: false, appear: 0, sky: 0, still: false }); }
const foeX = () => St.W * (St.W > 230 ? .6 : B.foe === 'oshi' ? .585 : .655), foeY = () => { const f = B.foe && Film[B.foe]?.fr[0]; const tall = clamp((St.H - 128) / 60, 0, 1), base = lerp({ moji: .86, botsu: .84, shime: .93, oshi: 1.0 }[B.foe] ?? .86, { moji: .76, botsu: .72, shime: .8, oshi: .9 }[B.foe] ?? .76, tall); return Math.round(St.H * base + (f && f.height > St.H - 4 ? (f.height - St.H) * .55 : 0)); };
const heroX = () => St.W > 230 ? St.W * .27 : 40, heroTop = () => St.H - 66;
const spot = id => id === 'hero' ? [heroX() + 4, heroTop() + 6] : id === B.foe ? [foeX(), foeY() - (Film[B.foe]?.fr[0].height || 60) * .56] : [St.W * .5, 26];
St.draw.battle = (g, W, H) => {
  const t = St.t; g.drawImage(battleBg(B.bg, W, H), 0, 0);
  if (B.bg === 'throne') { for (let i = 0; i < W / 11; i++) { const sp = .006 + hash2(i, 3) * .011, y = (hash2(i, 1) * 400 + (calm ? 0 : t * sp)) % (H * .72 + 24) - 20, ch = KANA[(i * 7 + Math.floor((hash2(i, 1) * 400 + t * sp) / (H * .72 + 24)) * 5) % KANA.length]; g.drawImage(glyph(ch, i & 1 ? '#c02430' : '#ff7a4e'), Math.round(hash2(i, 2) * W - 8), Math.round(y)); } }
  if (B.bg === 'meadow' && !calm) { for (let i = 0; i < 3; i++) { const x = (t * .012 * (1 + i * .3) + i * 70) % (W + 40) - 20, y = H * .5 + Math.sin(t / 400 + i * 2) * 9 + i * 8, f = Math.floor(t / 110 + i) & 1; g.fillStyle = ['#fffefa', '#ffd23c', '#ff9dbd'][i]; g.fillRect(x | 0, y | 0, 1, 2); g.fillRect((x | 0) - (f ? 2 : 1), (y | 0) - f, f ? 2 : 1, 2); g.fillRect((x | 0) + 1, (y | 0) - f, f ? 2 : 1, 2); } }
  if (B.bg === 'dusk' && !calm) for (let i = 0; i < 12; i++) { const x = (hash2(i, 5) * W + Math.sin(t / 900 + i) * 9) | 0, y = (H * .5 + hash2(i, 6) * H * .4 + Math.sin(t / 600 + i * 2) * 5) | 0; if (Math.sin(t / 260 + i * 3) > .1) { g.fillStyle = '#ffe9a0'; g.fillRect(x, y, 1, 1); } }
  if (B.dark) { g.fillStyle = '#0d0818'; for (let y = 0; y < H; y++) for (let x = (y & 1); x < W; x++) if (bay(x, y) < B.dark) g.fillRect(x, y, 1, 1); }
  const X = foeX(), Y = foeY();
  if (B.min && B.min.n) { const im = B.min.spr, n = Math.min(B.min.n, 46); for (let i = 0; i < n; i++) { const r = Math.floor(i / 8), x = W * .2 + ((i % 8) * 23 + r * 11 + hash2(i, 9) * 5) % (W * .82), y = H * .62 + (n > 6 ? r * 7 : 8) + Math.abs(Math.sin(t / 220 + i * 1.7)) * -3; g.drawImage(im, Math.round(x - im.width / 2), Math.round(y - im.height)); } }
  if (B.foe) {
    const f = Film[B.foe], im = B.fpose && f.x[B.fpose] || f.fr[B.still || calm ? 0 : Math.floor(t / 125) % f.fr.length], x = Math.round(X - im.width / 2 + B.fx), y = Math.round(Y - im.height + B.fy);
    if (B.foe !== 'oshi' && !B.diss) { g.fillStyle = 'rgba(43,33,64,.32)'; const sw = im.width * .32; for (let j = -3; j <= 3; j++) { const hw = Math.round(sw * Math.sqrt(1 - j * j / 12)); g.fillRect(Math.round(X + B.fx - hw), Y - 1 + j + (B.foe === 'botsu' ? 9 : 0), hw * 2, 1); } }
    if (B.diss > 0) { const c = drawDiss(im, B.diss); g.drawImage(c, x, y); } else g.drawImage(B.ff ? tint(im, B.ff === 2 ? '#ee3b24' : '#fffefa') : im, x, y);
    if (B.zzz) for (let i = 0; i < 3; i++) { const u = (t / 1400 + i / 3) % 1; g.drawImage(glyph('ｚ', '#fffefa'), Math.round(X + 18 + u * 20 + Math.sin(u * 9) * 3), Math.round(Y - im.height * .72 - u * 26)); }
  }
  if (B.book) drawBook(g, X, Math.min(H - 24, Y - 14), B.book.u);
  if (B.cam) g.drawImage(B.cam.im, Math.round(B.cam.x), Math.round(B.cam.y), B.cam.im.width * 2, B.cam.im.height * 2);
  if (B.slash) drawSlash(g, B.slash);
  /* 味方（勇者は手前） */
  const hf = Film.hero, him = B.pose ? hf.x['p' + B.pose] : hf.fr[calm ? 0 : Math.floor(t / 150) % hf.fr.length], hx = Math.round(heroX() - 36 + B.hx), hy = Math.round(heroTop() - 6 + B.hy);
  if (B.clones) { const n = Math.min(B.clones, 60), sm = B.cloneSpr; for (let i = n - 1; i >= 0; i--) { if (!sm) { const r = Math.floor(i / 6); const x = hx + 26 + (i % 6) * 24 - r * 5, y = hy - 4 - r * 9 + (i % 2) * 3; g.drawImage(B.pose === 2 ? hf.x.p2 : hf.fr[(Math.floor(t / 150) + i) % hf.fr.length], x + (B.pose === 2 ? B.hx * .5 : 0), y); } else { const x = 46 + (i % 7) * 20 + (Math.floor(i / 7) & 1) * 9, y = H - 26 - Math.floor(i / 7) * 9 - Math.abs(Math.sin(t / 200 + i)) * 3; g.drawImage(sm, Math.round(x), Math.round(y)); } } }
  if (S.follow) { const c = Math.sin(t / 300) > 0 ? SP.tama : SP.tama; g.drawImage(c, hx + 62, H - 17); }
  g.drawImage(B.hf ? tint(him, B.hf === 2 ? '#fffefa' : '#ee3b24') : him, hx, hy);
  if (B.ghost) { const q = B.ghost, [x, y] = spot(q.to), here = q.to === 'hero' || q.to === B.foe; if (here) ringAt(g, x, q.to === 'hero' ? H - 6 : Math.min(H - 5, Y - 2), q.to === 'hero' ? 24 : 30, q.to === 'hero' ? 5 : 7, '#fffefa'); drawGhost(g, q, here ? x : W * .5, q.to === 'hero' ? heroTop() - 26 : here ? Math.max(30, Y - (Film[B.foe].fr[0].height) - 6) : 34); }
};
function drawBook(g, x, y, u) { /* ひらく本 */ x = Math.round(x); y = Math.round(y); const w = Math.round(50 * u), h = 15; for (const d of [-1, 1]) for (let i = 0; i < w; i++) { const c = Math.round(Math.sin(i / Math.max(1, w) * Math.PI) * 6 + i * .06), X = x + d * i - (d < 0 ? 1 : 0); g.fillStyle = '#160e2a'; g.fillRect(X, y - c - 2, 1, h + 6); g.fillStyle = '#b3243a'; g.fillRect(X, y - c + h, 1, 3); g.fillStyle = i < 3 ? '#e9d3e6' : '#fffefa'; g.fillRect(X, y - c - 1, 1, h + 1); if (i > 5 && i < w - 5) { g.fillStyle = '#caa9bc'; for (let k = 0; k < 3; k++) if (hash2(i >> 2, k + d) > .25) g.fillRect(X, y - c + 2 + k * 4, 1, 1); } } }
function drawDiss(im, u) { const c = drawDiss.c ||= mkc(140, 130), q = c.getContext('2d'); q.clearRect(0, 0, 140, 130); q.drawImage(im, 0, 0); q.globalCompositeOperation = 'destination-out'; q.fillStyle = '#000'; for (let y = 0; y < im.height; y++) for (let x = 0; x < im.width; x++) if (bay(x, y) * .5 + (y / im.height) * .5 < u) q.fillRect(x, y, 1, 1); q.globalCompositeOperation = 'source-over'; return c; }
function drawSlash(g, s) { /* 赤えんぴつの一閃 */
  const u = s.u, a = Math.max(0, u - .4) / .6, b = Math.min(1, u / .42), N = 110;
  for (const [ex, col] of [[2, '#fffefa'], [0, '#ee3b24']]) { g.fillStyle = col; for (let i = Math.floor(a * N); i < b * N; i++) { const v = i / N, x = s.x + 40 - v * 80, y = s.y - 32 + v * 62 + Math.sin(v * 7) * 3, w = 1.5 + Math.sin(v * Math.PI) * 6.5 + ex; g.fillRect(Math.round(x - w / 2), Math.round(y - w / 2), Math.ceil(w), Math.ceil(w)); } }
}

/* ============ フレーム ============ */
function frame(now) {
  requestAnimationFrame(frame); runTweens(now); St.t = now;
  if (Pochi.last === undefined || now - Pochi.last > 90) { Pochi.last = now; Pochi.draw(now); }
  const g = St.g, W = St.W, H = St.H; if (St.mode === 'none') return;
  g.save(); if (St.shake > .3) { g.translate(Math.round(rj(St.shake * 2)), Math.round(rj(St.shake * 2))); St.shake *= .88; } else St.shake = 0;
  St.draw[St.mode]?.(g, W, H); drawParts(g); g.restore();
  if (St.inv) { const im = g.getImageData(0, 0, W, H), d = new Uint32Array(im.data.buffer), a = pack(St.inv === 1 ? '#ee3b24' : INK), b = pack('#fffefa'); for (let i = 0, p = im.data; i < d.length; i++) { const k = i * 4, l = p[k] * .3 + p[k + 1] * .59 + p[k + 2] * .11; d[i] = l > 118 ? a : b; } g.putImageData(im, 0, 0); }
  if (St.cover > 0) drawCover(g, W, H, St.cover);
}
/* インクがにじむ場面転換（しみの形は画面サイズごとに1回だけ計算） */
let covF = null;
function drawCover(g, W, H, u) {
  if (u >= 1) { g.fillStyle = St.coverCol; return g.fillRect(0, 0, W, H); }
  if (!covF || covF.W !== W || covF.H !== H) { const m = Math.hypot(W, H) * .62, f = new Float32Array(W * H); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) f[y * W + x] = (1 - Math.hypot(x - W / 2, y - H / 2) / m) * .55 + (noise2(x * .07, y * .07) * .55 + noise2(x * .21, y * .21) * .18) * .75 + bay(x, y) * .05; covF = { W, H, f }; }
  g.fillStyle = St.coverCol; const f = covF.f, q = u * 1.28 - .02; for (let y = 0, i = 0; y < H; y++) { let run = -1; for (let x = 0; x < W; x++, i++) { const on = f[i] < q; if (on && run < 0) run = x; else if (!on && run >= 0) { g.fillRect(run, y, x - run, 1); run = -1; } } if (run >= 0) g.fillRect(run, y, W - run, 1); }
}
const noise2 = (x, y) => { const i = Math.floor(x), j = Math.floor(y), f = x - i, h = y - j, s = f * f * (3 - 2 * f), v = h * h * (3 - 2 * h); return lerp(lerp(hash2(i, j), hash2(i + 1, j), s), lerp(hash2(i, j + 1), hash2(i + 1, j + 1), s), v); };
const coverIn = (ms = 420, col = '#0d0818') => { St.coverCol = col; return tween(calm ? 1 : ms, u => St.cover = u); };
const coverOut = (ms = 420) => tween(calm ? 1 : ms, u => St.cover = 1 - u);
