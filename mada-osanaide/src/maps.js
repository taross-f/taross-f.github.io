/* ============================================================
   maps : 村・野道・城、そして歩くしくみ
   ============================================================ */
const PALS = {
  day: { g: '#86d06a', gl: '#a3e07c', gd: '#72c05e', tuft: '#4fa855', p: '#f3d9a6', pl: '#fdebc4', pd: '#e2bd86', pe: '#c99a62', w: '#4fbdf0', wl: '#9fe2fb', wd: '#2f8fd0' },
  dusk: { g: '#6d5a9e', gl: '#8470b4', gd: '#5d4b8d', tuft: '#4a3878', p: '#e0a596', pl: '#f0c0a8', pd: '#c98a86', pe: '#9a5f7c', w: '#4a5ac0', wl: '#8a9af0', wd: '#3a4290' },
};
/* 升目の地図 → なめらかな地面 */
function paintGround(w, h, at, pal, ox = 0, oy = 0) {
  const c = mkc(w * 16, h * 16), g = c.getContext('2d'), im = g.createImageData(w * 16, h * 16), d = new Uint32Array(im.data.buffer), C = {}; for (const k in pal) C[k] = pack(pal[k]);
  const mask = (ch, X, Y) => { const u = (X - 8) / 16, v = (Y - 8) / 16, i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j, q = (x, y) => at(x, y) === ch ? 1 : 0; return lerp(lerp(q(i, j), q(i + 1, j), a), lerp(q(i, j + 1), q(i + 1, j + 1), a), b); };
  const W = w * 16, H = h * 16, path = new Uint8Array(W * H), wat = new Uint8Array(W * H);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const X = x + ox * 16, Y = y + oy * 16, i = y * W + x, n = (noise2(X * .23 + 50, Y * .23 + 90) - .5) * .42; path[i] = mask(':', X, Y) + n > .47 ? 1 : 0; wat[i] = mask('~', X, Y) + n * .5 > .5 ? 1 : 0; }
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const X = x + ox * 16, Y = y + oy * 16, i = y * W + x; let k;
    if (wat[i]) { const up = y > 2 && !wat[i - W * 3], near = (y && !wat[i - W]) || (x && !wat[i - 1]) || (x < W - 1 && !wat[i + 1]) || (y < H - 1 && !wat[i + W]); k = near ? C.wl : up ? C.wd : noise2(X * .12, Y * .3) + bay(X, Y) * .2 > .82 ? C.wl : C.w; }
    else if (path[i]) { const eg = (y && !path[i - W]) || (x && !path[i - 1]), eb = y < H - 1 && !path[i + W], v = noise2(X * .1, Y * .1) + bay(X, Y) * .24; k = eg ? C.pe : eb ? C.pl : v > .86 ? C.pl : v < .36 ? C.pd : C.p; if (hash2(X, Y) > .991) k = C.pe; }
    else { const v = noise2(X * .045, Y * .045) + bay(X, Y) * .2; k = v > .82 ? C.gl : v < .36 ? C.gd : C.g; }
    d[i] = k;
  }
  g.putImageData(im, 0, 0);
  g.fillStyle = pal.tuft; for (let ty = 0; ty < h; ty++) for (let tx = 0; tx < w; tx++) for (let q = 0; q < 3; q++) { const r = hash2((tx + ox) * 7 + q, (ty + oy) * 13 + q * 5); if (r > .55) continue; const x = tx * 16 + (r * 1000 | 0) % 14, y = ty * 16 + (r * 7777 | 0) % 13, i = y * W + x; if (path[i] || wat[i] || path[i + 2] || wat[i + 2]) continue; g.fillStyle = pal.tuft; g.fillRect(x, y, 1, 3); g.fillRect(x + 2, y + 1, 1, 2); g.fillRect(x + 1, y + 2, 1, 1); if (r < .1) { g.fillStyle = pal.gl; g.fillRect(x + 5, y, 1, 1); } }
  return c;
}
/* ---- 歩く ---- */
const Mp = { def: null, x: 0, y: 0, px: 0, py: 0, dir: 'u', mv: null, path: [], held: null, free: false, w: null, goal: null, trail: [], n: 0, cam: null };
const DIR = { u: [0, -1], d: [0, 1], l: [-1, 0], r: [1, 0] };
const objAt = (x, y) => Mp.def.objs.find(o => !o.gone && o.x === x && o.y === y);
const blocked = (x, y) => Mp.def.solid(x, y) || (() => { const o = objAt(x, y); return o && !o.pass; })();
function enterMap(def, x, y, dir = 'u') { Object.assign(Mp, { def, x, y, px: x, py: y, dir, mv: null, path: [], goal: null, trail: [], cam: null, free: false, down: false }); St.mode = TEST ? 'none' : 'map'; }
function mapEvent() { const w = waiter(); Mp.w = w; Mp.free = true; padOn(true); if (TEST && window.__bot) queueMicrotask(() => window.__bot('map', Mp)); return w.p; }
function fire(e) { if (!Mp.free) return; Mp.free = false; Mp.path = []; Mp.goal = null; padOn(false); Mp.w.done(e); }
function facing() { const [dx, dy] = DIR[Mp.dir]; let o = objAt(Mp.x + dx, Mp.y + dy); if (o && o.talk) return o; for (const k of 'udlr') { const q = objAt(Mp.x + DIR[k][0], Mp.y + DIR[k][1]); if (q && q.talk) { o = q; return q; } } return null; }
function mapAct() { if (!Mp.free || Mp.mv) return; const o = facing(); if (!o) { Sfx.no(); return; } face(o); fire({ type: 'talk', o }); }
function face(o) { const dx = o.x - Mp.x, dy = o.y - Mp.y; if (dx || dy) Mp.dir = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'r' : 'l') : dy > 0 ? 'd' : 'u'; }
function tryStep(k) { Mp.dir = k; const [dx, dy] = DIR[k], x = Mp.x + dx, y = Mp.y + dy; if (blocked(x, y)) return false; Mp.mv = { x0: Mp.x, y0: Mp.y, x, y, t: St.t }; Mp.trail.unshift([Mp.x, Mp.y, k]); Mp.trail.length = Math.min(4, Mp.trail.length); return true; }
const STEP = 145;
function mapUpdate() {
  if (Mp.mv) { const u = (St.t - Mp.mv.t) / STEP; if (u >= 1) { Mp.x = Mp.px = Mp.mv.x; Mp.y = Mp.py = Mp.mv.y; Mp.mv = null; Mp.n++; if (Mp.n & 1) Sfx.step(); const e = Mp.free && Mp.def.onStep?.(Mp.x, Mp.y); if (e) return fire(e); updateAct(); } else { Mp.px = lerp(Mp.mv.x0, Mp.mv.x, u); Mp.py = lerp(Mp.mv.y0, Mp.mv.y, u); } }
  if (!Mp.free || Mp.mv) return;
  if (Mp.held) { Mp.path = []; Mp.goal = null; tryStep(Mp.held); updateAct(); return; }
  if (Mp.path.length) { const k = Mp.path.shift(); if (!tryStep(k)) Mp.path = []; } else if (Mp.goal) { const o = Mp.goal; Mp.goal = null; if (Math.abs(o.x - Mp.x) + Math.abs(o.y - Mp.y) === 1) { face(o); Sfx.ok(); fire({ type: 'talk', o }); } }
}
function route(tx, ty, near) { /* 幅優先。near なら となりまで */
  const key = (x, y) => x + ',' + y, from = new Map([[key(Mp.x, Mp.y), null]]), q = [[Mp.x, Mp.y]]; let end = null, best = null, bd = 1e9;
  while (q.length && from.size < 1400) { const [x, y] = q.shift(), d = Math.abs(x - tx) + Math.abs(y - ty); if (near ? d === 1 : d === 0) { end = [x, y]; break; } if (d < bd) { bd = d; best = [x, y]; } for (const k of 'uldr') { const X = x + DIR[k][0], Y = y + DIR[k][1]; if (Math.abs(Y - Mp.y) > 16 || from.has(key(X, Y)) || blocked(X, Y)) continue; from.set(key(X, Y), [x, y, k]); q.push([X, Y]); } }
  end ||= best; const p = []; for (let c = end; c;) { const f = from.get(key(c[0], c[1])); if (!f) break; p.unshift(f[2]); c = f; } return p;
}
cv.addEventListener('pointerdown', e => {
  if (St.mode !== 'map' || !Mp.free) return; const r = cv.getBoundingClientRect(), X = (e.clientX - r.left) / St.css + Mp.cx, Y = (e.clientY - r.top) / St.css + Mp.cy, tx = Math.floor(X / 16), ty = Math.floor(Y / 16);
  let o = null, bd = 20; for (const q of Mp.def.objs) { if (q.gone || !q.talk) continue; const d = Math.hypot(q.x * 16 + 8 - X, q.y * 16 + 5 - Y); if (d < bd) { bd = d; o = q; } }
  Mp.goal = o; Mp.path = o ? (Math.abs(o.x - Mp.x) + Math.abs(o.y - Mp.y) === 1 ? [] : route(o.x, o.y, true)) : route(tx, ty); Mp.mark = { x: o ? o.x * 16 + 8 : tx * 16 + 8, y: o ? o.y * 16 + 14 : ty * 16 + 10, t: St.t };
});
function padOn(on) {
  if (!on) { Mp.held = null; $('.pad')?.querySelectorAll('button').forEach(b => { b.disabled = true; b.classList.remove('held'); }); ctlOn(false); return; }
  ctlOn(true);
  if (!$('.pad')) {
    ctl.innerHTML = '<div class="pad"><div class="dp"><button class="u key" aria-label="うえ"><i></i></button><button class="l key" aria-label="ひだり"><i></i></button><button class="r key" aria-label="みぎ"><i></i></button><button class="d key" aria-label="した"><i></i></button></div><button id="act" class="key red"><i class="i"></i><span></span></button></div>';
    for (const k of 'ulrd') { const b = $('.dp .' + k), dn = e => { e.preventDefault(); if (b.disabled) return; Mp.held = k; b.classList.add('held'); try { b.setPointerCapture(e.pointerId); } catch { } }, up = () => { if (Mp.held === k) Mp.held = null; b.classList.remove('held'); }; b.addEventListener('pointerdown', dn); for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) b.addEventListener(n, up); }
    $('#act').addEventListener('click', mapAct);
  }
  $('.pad').querySelectorAll('.dp button').forEach(b => b.disabled = false); updateAct();
}
function updateAct() { const a = $('#act'); if (!a) return; const o = facing(); a.disabled = !o || !Mp.free; a.firstChild.className = 'i ' + (o && !o.verb ? 'talk' : 'look'); a.lastChild.textContent = o ? o.verb || 'はなす' : 'しらべる'; }

/* たおれた すがた（90度 たおすだけ） */
const lying = () => lying.c ||= (() => { const im = SP.hd0, c = mkc(im.height, im.width), g = c.getContext('2d'); g.translate(0, im.width); g.rotate(-Math.PI / 2); g.drawImage(im, 0, 0); return c; })();
/* ---- 描く ---- */
St.draw.map = (g, W, H) => {
  mapUpdate(); const D = Mp.def, t = St.t; if (!D) return; const cam = Mp.cam || [Mp.px * 16 + 8, Mp.py * 16 + 4];
  let cx = cam[0] - W / 2, cy = cam[1] - H / 2; if (D.w * 16 > W) cx = clamp(cx, 0, D.w * 16 - W); else cx = (D.w * 16 - W) / 2; if (D.h) { const u = D.up || 0, h = D.h * 16; cy = h + u > H ? clamp(cy, -u, h - H) : (h - u - H) / 2; } cx = Math.round(cx); cy = Math.round(cy); Mp.cx = cx; Mp.cy = cy;
  g.fillStyle = D.void || '#0d0818'; g.fillRect(0, 0, W, H); D.ground(g, cx, cy, W, H, t);
  if (Mp.mark && t - Mp.mark.t < 340) { const u = (t - Mp.mark.t) / 340, r = 3 + u * 6; g.fillStyle = '#ee3b24'; for (let i = 0; i < 16; i++) if (i % 2) { const a = i / 16 * TAU; g.fillRect(Math.round(Mp.mark.x - cx + Math.cos(a) * r), Math.round(Mp.mark.y - cy + Math.sin(a) * r * .6), 2, 1); } }
  const L = []; const add = (im, x, y, z, o) => L.push({ im, x, y, z: z ?? y, o });
  D.things?.(add, cx, cy, W, H, t);
  D.objs.forEach((o, i) => { if (o.gone || !o.im) return; const im = typeof o.im === 'function' ? o.im(t) : o.im, bob = o.bob && !calm ? (Math.floor(t / 460 + i * .7) & 1) : 0; add(im, o.x * 16 + 8 + (o.ox || 0), o.y * 16 + 15 + (o.oy || 0), o.y * 16 + 15 + (o.oz || 0), { bob, sh: o.sh }); });
  if (!D.noHero) {
    const wk = Mp.mv ? (Math.floor((t - Mp.mv.t) / (STEP / 2)) + Mp.n) & 1 : 0, dk = Mp.dir === 'l' ? 's' : Mp.dir === 'r' ? 'r' : Mp.dir; add(Mp.down ? lying() : SP['h' + dk + wk], Mp.px * 16 + 8, Mp.py * 16 + 15, Mp.py * 16 + 15.1, { sh: 1 });
    if (S.follow && Mp.trail.length) { const a = Mp.trail[0], b = Mp.trail[1] || a, u = Mp.mv ? clamp((t - Mp.mv.t) / STEP, 0, 1) : 1, x = lerp(b[0], a[0], u), y = lerp(b[1], a[1], u); add(a[2] === 'r' ? SP.tamaR : SP.tama, x * 16 + 8, y * 16 + 15, y * 16 + 14.5, { sh: 1, bob: Mp.mv ? wk : 0 }); }
  }
  L.sort((a, b) => a.z - b.z); for (const q of L) { const x = Math.round(q.x - q.im.width / 2) - cx, y = Math.round(q.y) - q.im.height - cy; if (x > W || y > H || x + q.im.width < 0 || y + q.im.height < 0) continue; if (q.o?.sh !== 0 && q.o) { g.fillStyle = 'rgba(43,33,64,.25)'; g.fillRect(x + 3, y + q.im.height - 2, q.im.width - 6, 2); g.fillRect(x + 5, y + q.im.height, q.im.width - 10, 1); } g.drawImage(q.im, x, y - (q.o?.bob || 0)); }
  D.over?.(g, cx, cy, W, H, t);
  const f = Mp.free && !Mp.mv ? facing() : null; if (f && f.talk) { const y = f.y * 16 - (f.tip ?? 9) - cy - (Math.floor(t / 260) & 1), x = f.x * 16 + 8 - cx + (f.ox || 0); g.fillStyle = INK; g.fillRect(x - 6, y - 6, 12, 9); g.fillRect(x - 2, y + 3, 4, 2); g.fillStyle = '#fffefa'; g.fillRect(x - 5, y - 5, 10, 7); g.fillRect(x - 1, y + 2, 2, 2); g.fillStyle = '#ee3b24'; for (const k of [-3, 0, 3]) g.fillRect(x + k - (k > 0 ? 1 : 0), y - 2, 2, 2); }
};

/* ============ はじまりの村 ============ */
const VIL = ['######::######', '#....#::#....#', '#.hhh.::.hhh.#', '#.hhh.::.hhh.#', '#.hhh.::.hhh.#', '#..::::::::..#', '#.....::.....#', '#.....::..~~~#', '#.....::..~~~#', '#.....::.....#', '#..::::::::..#', '#.....::.....#', '#.....::.....#', '####..::..####', '######::######', '######::######'];
const vat = (x, y) => VIL[y]?.[x] ?? '#';
function osaSprite() { const a = S.f.age; return a <= 3 ? SP.osaBaby : a <= 14 ? SP.osaKid : a <= 45 ? SP.osaYoung : a <= 150 ? SP.osa : a <= 500 ? SP.osaSage : SP.osaStone; }
let vilCache = null, flowerCv = null, flowerN = -1;
const flowerPos = () => flowerPos.c ||= (() => { const out = []; for (let i = 0; out.length < 760 && i < 9000; i++) { const x = Math.floor(hash2(i, 71) * 14 * 16), y = Math.floor(hash2(i, 72) * 16 * 16), tx = x >> 4, ty = y >> 4, ok = (a, b) => vat(a, b) === '.'; if (!ok(tx, ty) || !ok((x + 4) >> 4, (y + 4) >> 4) || !ok((x - 3) >> 4, ty)) continue; out.push([x, y, i % 4]); } out.sort((p, q) => Math.hypot(p[0] - 40, p[1] - 132) - Math.hypot(q[0] - 40, q[1] - 132)); return out; })();
function flowers(n) { const m = Math.min(760, n); if (m === flowerN && flowerCv) return flowerCv; flowerN = m; const c = flowerCv ||= mkc(14 * 16, 16 * 16), g = c.getContext('2d'); g.clearRect(0, 0, c.width, c.height); const fp = flowerPos(); for (let i = 0; i < m; i++) { const [x, y, k] = fp[i]; g.drawImage(SP.flow[k], x - 1, y - 3); } return c; }
function crowd(n) { const out = [], sp = []; for (let y = 1; y < 14; y++) for (let x = 1; x < 13; x++) if (vat(x, y) === '.' || vat(x, y) === ':') sp.push([x, y, hash2(x * 3, y * 5)]); sp.sort((a, b) => a[2] - b[2]); for (const [x, y] of sp) { if (out.length >= n) break; if (Mp.def?.objs.some(o => o.x === x && o.y === y)) continue; if ((x === 6 || x === 7) && y > 12) continue; out.push({ x, y, k: Math.floor(hash2(x, y * 9) * 16), dx: (hash2(x, y) - .5) * 7, dy: (hash2(y, x) - .5) * 6 }); } return out; }
function villageDef(o = {}) {
  vilCache ||= paintGround(14, 16, vat, PALS.day);
  const D = {
    id: 'village', w: 14, h: 16, objs: [], show: { fl: S.f.flowers, extra: S.f.pop > 5 ? crowd(Math.min(120, S.f.pop - 5)) : [] },
    solid: (x, y) => { const c = vat(x, y); return c === '#' || c === 'h' || c === '~' || (y === 1 && (x === 6 || x === 7) && !S.f.gate) || y > 15 || y < 0; },
    ground(g, cx, cy, W, H, t) { if (cx < 0) { g.fillStyle = PALS.day.gd; g.fillRect(0, 0, W, H); } g.drawImage(vilCache, -cx, -cy); if (!calm) for (let i = 0; i < 7; i++) { const x = 162 + hash2(i, 2) * 44, y = 116 + hash2(i, 4) * 26; if (Math.sin(t / 300 + i * 2.1) > .3) { g.fillStyle = '#fffefa'; g.fillRect(Math.round(x) - cx, Math.round(y) - cy, 3, 1); } } g.drawImage(flowers(D.show.fl), -cx, -cy); },
    things(add, cx, cy, W) {
      for (let y = 0; y < 17; y++) for (let x = Math.min(0, Math.floor(cx / 16) - 1); x < Math.max(14, (cx + W) / 16 + 1); x++) if (vat(x, y) === '#') add(A.tree[(x * 3 + y) & 1], x * 16 + 8 + (hash2(x, y) - .5) * 4, y * 16 + 17, y * 16 + 17);
      add(A.house[0], 3 * 16 + 24 - 16, 5 * 16 + 1, 5 * 16 - 4); add(A.house[1], 10 * 16 + 24 - 16, 5 * 16 + 1, 5 * 16 - 4);
      add(A.fence, 5 * 16 + 8, 14 * 16 - 2); add(A.fence, 8 * 16 + 8, 14 * 16 - 2);
      for (const e of D.show.extra) add(SP.vill[e.k], e.x * 16 + 8 + e.dx, e.y * 16 + 14 + e.dy, e.y * 16 + 14 + e.dy, { bob: calm ? 0 : Math.floor(St.t / 420 + e.k) & 1, sh: 1 });
    },
    over(g, cx, cy, W, H, t) { /* 遮断機 */ const x = 90 - cx, y = 1 * 16 + 5 - cy, op = S.f.gate || S.f.pop === 0; g.fillStyle = INK; g.fillRect(x - 3, y - 8, 7, 18); g.fillStyle = '#cdd6ec'; g.fillRect(x - 2, y - 7, 5, 16); if (!op) { g.fillStyle = INK; g.fillRect(x + 2, y - 4, 45, 6); for (let i = 0; i < 6; i++) { g.fillStyle = i & 1 ? '#fffefa' : '#ee3b24'; g.fillRect(x + 3 + i * 7, y - 3, 7, 4); } } else { g.fillStyle = INK; g.fillRect(x - 2, y - 46, 6, 40); for (let i = 0; i < 5; i++) { g.fillStyle = i & 1 ? '#fffefa' : '#ee3b24'; g.fillRect(x - 1, y - 45 + i * 7, 4, 7); } } if (!calm) { const cl = t * .006 % 420; g.fillStyle = 'rgba(43,33,64,.10)'; g.beginPath(); g.ellipse(cl - 90, 70 - cy * .4, 60, 22, 0, 0, TAU); g.fill(); } },
    onStep(x, y) { if (y <= 0) return { type: 'exit' }; },
  };
  return D;
}

/* ============ 夕ぐれの野道 ============ r=看板からの行（北が負） */
const roadAt = (x, y) => (x === 6 || x === 7) ? ':' : '.';
const fChunk = new Map();
const wood = (x, r) => { if (x === 6 || x === 7 || x < 0 || x > 13) return x < 0 || x > 13; if (x <= 2 || x >= 11) return hash2(x * 5, r * 3) > .16; if (x === 3 || x === 10) return hash2(x, r * 7) > .62; return false; };
function fieldDef() {
  const D = {
    id: 'field', w: 14, h: 0, objs: [], castle: -300, sky: 0,
    solid: (x, y) => x < 1 || x > 12 || y > 13 || wood(x, y) || y <= D.castle - 1 || (y === D.castle && x !== 6 && x !== 7),
    ground(g, cx, cy, W, H) { if (cx < 0) { g.fillStyle = PALS.dusk.gd; g.fillRect(0, 0, W, H); } for (let c = Math.floor(cy / 128); c <= Math.floor((cy + H) / 128); c++) { let im = fChunk.get(c); if (!im) { im = paintGround(14, 8, roadAt, PALS.dusk, 0, c * 8); fChunk.set(c, im); if (fChunk.size > 12) fChunk.delete(fChunk.keys().next().value); } g.drawImage(im, -cx, c * 128 - cy); } },
    things(add, cx, cy, W, H) {
      for (let r = Math.floor(cy / 16) - 1; r <= Math.floor((cy + H) / 16) + 2; r++) { if (r <= D.castle) continue; for (let x = Math.min(0, Math.floor(cx / 16) - 1); x < Math.max(14, (cx + W) / 16 + 1); x++) if (wood(x, r)) add(A.treeN[(x + r) & 1], x * 16 + 8 + (hash2(x, r) - .5) * 6, r * 16 + 17); else if ((x === 4 || x === 9) && hash2(x * 11, r) > .8) add(tint2(A.rock), x * 16 + 8, r * 16 + 13); }
      add(A.castle, 112, D.castle * 16 + 16, D.castle * 16 + 6);
    },
    over(g, cx, cy, W, H, t) { if (calm) return; for (let i = 0; i < 9; i++) { const x = (hash2(i, 5) * W + Math.sin(t / 900 + i) * 9) | 0, y = ((hash2(i, 6) * H * 1.2 + Math.sin(t / 600 + i * 2) * 5 - cy * .5) % H + H) % H | 0; if (Math.sin(t / 260 + i * 3) > .1) { g.fillStyle = '#ffe9a0'; g.fillRect(x, y, 2, 1); g.fillRect(x, y - 1, 1, 3); } } },
    onStep(x, y) { return D.watch?.(x, y); },
  };
  return D;
}
const tint2 = im => tint2.c ||= (() => { const c = mkc(im.width, im.height), g = c.getContext('2d'); g.drawImage(im, 0, 0); g.globalCompositeOperation = 'source-atop'; g.fillStyle = 'rgba(110,50,140,.42)'; g.fillRect(0, 0, 99, 99); return c; })();

/* ============ おしまいの城 ============ */
const HAL = ['#########', '#...:...#', '#...:...#', '#P..:..P#', '#...:...#', '#P..:..P#', '#...:...#', '#P..:..P#', '#...:...#', '#P..:..P#', '#...:...#', '####:####'];
const hat = (x, y) => HAL[y]?.[x] ?? '#', HLAMP = [[1, 3], [7, 3], [1, 5], [7, 5], [1, 7], [7, 7], [1, 9], [7, 9]];
let halCache = null;
const HUP = 32; /* つきあたりの かべを、地図の上へ のばす ぶん */
const hallLight = () => hallLight.c ||= (() => { const f = new Float32Array(144 * (192 + HUP)); for (let y = 0; y < 192 + HUP; y++) for (let x = 0; x < 144; x++) f[y * 144 + x] = .33 - Math.hypot(Math.max(0, 15 - x, x - 128), Math.max(0, 5 - y, y - HUP - 177)) * .03; return f; })();
function hallDark(cx, cy, W, H, t) { /* くらやみ：明かりの届かない所を網点で塗る */
  const M = hallDark; if (!M.c || M.W !== W || M.H !== H) { M.c = mkc(W, H); M.W = W; M.H = H; M.g = M.c.getContext('2d'); M.im = M.g.createImageData(W, H); M.d = new Uint32Array(M.im.data.buffer); M.at = 0; }
  if (t - M.at < 60 && M.x === cx && M.y === cy) return M.c; M.at = t; M.x = cx; M.y = cy;
  const F0 = hallLight(), d = M.d, k = pack('#0d0818'), hx = Mp.px * 16 + 8 - cx, hy = Mp.py * 16 - cy, r2 = 1 / (66 + (calm ? 0 : Math.sin(t / 240) * 2));
  for (let y = 0, i = 0; y < H; y++) { const my = y + cy, dy = (y - hy) * 1.1, in1 = my >= -HUP && my < 192; for (let x = 0; x < W; x++, i++) { const mx = x + cx, l = in1 && mx >= 0 && mx < 144 ? F0[(my + HUP) * 144 + mx] : -1; if (l >= .32) { d[i] = 0; continue; } const dx = x - hx, v = Math.max(l, 1 - Math.sqrt(dx * dx + dy * dy) * r2); d[i] = v < .32 && v * 2.4 + .22 < BAYER[(y & 3) * 4 + (x & 3)] ? k : 0; } }
  M.g.putImageData(M.im, 0, 0); return M.c;
}
/* つきあたりの とびら。ひらいた戸の むこうの あかい光を せおって、あいつが 立っている */
function hallDoor(g) {
  const R = (c, x, y, w, h) => { g.fillStyle = c; g.fillRect(x, y, w, h); }; R(INK, 34, -28, 76, 75); R('#8a7fc0', 35, -27, 74, 74); R('#6a5ca6', 37, -25, 70, 72); R('#574a92', 105, -25, 2, 72); R(INK, 39, -23, 66, 70);
  for (const y of [-12, 4, 20, 36]) { R('#574a92', 35, y, 4, 1); R('#4a3d80', 105, y, 4, 1); } R('#a99fd8', 66, -28, 12, 5); R('#8a7fc0', 67, -24, 10, 2);
  for (let y = -22; y < 47; y++) for (let x = 40; x < 104; x++) { const v = (y + 22) / 69 * .8 + .32 - ((x - 71.5) / 32) ** 2 * .4 + (bay(x, y) - .5) * .24; R(v > .9 ? '#ff7a52' : v > .6 ? '#ee3b24' : v > .32 ? '#b3243a' : '#701731', x, y, 1, 1); }
  for (const [x, a, b] of [[40, '#4c3f80', '#2b2150'], [97, '#3a2f68', '#211840']]) { R(a, x, -22, 7, 69); R(b, x + 1, -18, 5, 26); R(b, x + 1, 14, 5, 27); R(INK, x < 72 ? x + 7 : x - 1, -22, 1, 69); }
  for (let y = 47; y < 86; y++) { const u = (y - 47) / 39, h = 33 + u * 14; for (let x = Math.round(72 - h); x < 72 + h; x++) { const d = Math.abs(x - 71.5); if (d > 7.5 && (1 - u) * (1.15 - d / h * .55) > bay(x, y) + .04) R(u < .3 ? '#8c3a62' : '#6a3a6c', x, y, 1, 1); } }
  for (let y = 38; y < 47; y++) for (let x = 48; x < 96; x++) if (1 - Math.hypot((x - 71.5) / 22, (y - 43) / 4) > bay(x, y) * .7) R('#3a1028', x, y, 1, 1);
}
function hallDef() {
  halCache ||= (() => { const c = mkc(9 * 16, 12 * 16 + HUP), g = c.getContext('2d'); g.translate(0, HUP); for (let y = -2; y < 12; y++) for (let x = 0; x < 9; x++) { const k = hat(x, y), X = x * 16, Y = y * 16; if (k === '#') { const w = y < 1 && x > 0 && x < 8; g.fillStyle = w ? '#3a2f68' : '#1a1230'; g.fillRect(X, Y, 16, 16); if (w) { g.fillStyle = '#574a92'; for (let j = 0; j < 3; j++) for (let i = 0; i < 2; i++) g.fillRect(X + i * 8 + (j & 1) * 4 - 1, Y + j * 5 + 1, 6, 3); } continue; } g.fillStyle = (x + y) & 1 ? '#463a74' : '#3d3268'; g.fillRect(X, Y, 16, 16); g.fillStyle = '#574a8c'; g.fillRect(X, Y, 16, 1); g.fillRect(X, Y, 1, 16); g.fillStyle = '#2f2654'; g.fillRect(X, Y + 15, 16, 1); if (k === ':') { g.fillStyle = '#c92a2f'; g.fillRect(X, Y, 16, 16); g.fillStyle = '#ee3b24'; g.fillRect(X + 3, Y, 10, 16); g.fillStyle = '#ffc83a'; g.fillRect(X + 1, Y, 1, 16); g.fillRect(X + 14, Y, 1, 16); } }
    /* ゆかは、燭台から はなれるほど 暗い色に */ const im = g.getImageData(16, HUP + 16, 112, 160), d = im.data; for (let y = 0; y < 160; y++) for (let x = 0; x < 112; x++) { if (Math.abs(x - 55.5) < 8) continue; let v = -1; for (const [a, b] of HLAMP) v = Math.max(v, 1 - Math.hypot(x + 8 - a * 16, y + 33 - b * 16) / 40); v += (bay(x, y) - .5) * .2; const m = v > .3 ? 1 : v > .06 ? .86 : .74, i = (y * 112 + x) * 4; for (let k = 0; k < 3; k++) d[i + k] *= m; } g.putImageData(im, 16, HUP + 16); hallDoor(g); return c; })();
  return {
    id: 'hall', w: 9, h: 12, up: HUP - 2, objs: [], void: '#0f0a1c', solid: (x, y) => hat(x, y) === '#' || hat(x, y) === 'P' || y > 11,
    ground(g, cx, cy) { g.drawImage(halCache, -cx, -cy - HUP); },
    things(add) { for (let y = 0; y < 12; y++) for (let x = 0; x < 9; x++) if (hat(x, y) === 'P') add(A.pillar, x * 16 + 8, y * 16 + 17); },
    over(g, cx, cy, W, H, t) { const L = HLAMP.map(([x, y]) => [x * 16 + 8 - cx, y * 16 - 17 - cy]); for (const [x, y] of L) { const f = calm ? 0 : Math.floor(t / 110 + x) % 3; g.fillStyle = '#ee3b24'; g.fillRect(x - 2, y - 2 - f, 4, 5 + f); g.fillStyle = '#ffc83a'; g.fillRect(x - 1, y - f, 2, 3 + f); g.fillStyle = '#fff6dc'; g.fillRect(x - 1, y + 1, 2, 1); } g.drawImage(hallDark(cx, cy, W, H, t), 0, 0); },
    onStep(x, y) { if (y <= 4) return { type: 'boss' }; },
  };
}

/* ============ タイトルのさし絵 ============ */
let ttl = null;
St.draw.title = (g, W, H) => {
  const t = St.t; if (!ttl || ttl.W !== W || ttl.H !== H) {
    const c = mkc(W, H), hz = Math.round(H * .66), f = mkc(W, H); let q = c.getContext('2d'); ttl = { W, H, c, f, hz };
    grad(q, 0, 0, W, hz + 6, ['#2a4fc4', '#3b78e2', '#62aef0', '#a5dcf4', '#ffe9c6', '#ffc09a', '#ff9a86'], 1.05);
    const low = H < 210 || W > H, cx = Math.round(W * (W > H * 1.15 ? .36 : low ? .64 : .3)), cy = hz - Math.round(H * (low ? .24 : .16)), r = Math.round(Math.min(W * .34, H * (low ? .27 : .2))); ttl.low = low; ttl.hx = W > H * 1.15 ? .17 : low ? .25 : .27;
    halo(q, cx, cy, r * .9, r * 1.55, '#ffe9c6', 2);
    for (let i = 0; i < 120; i++) { const u = i / 120, a = -1.15 + u * TAU * .965, w = r * .19 * (1 - u * .72); q.fillStyle = '#fffefa'; ell(cx + Math.cos(a) * r, cy + Math.sin(a) * r, w * .5 + .8, w * .5 + .8)(q); }
    ttl.cl = [[A.cloudD[0], .5, .5, 1.1], [A.cloudT[1], -.1, .2, .8], [A.cloudT[0], .62, 1 - 44 / hz, 1.6], ...(W > 230 ? [[A.cloudD[1], .06, .42, 1.3]] : [])];
    q = f.getContext('2d'); hill(q, W, hz + 2, 14, .02, 3, H, ['#8fa8dc', '#7d92d0']);
    q.drawImage(shrink(A.castle, 62), cx - 43, hz - 58);
    hill(q, W, hz + 8, 9, .03, 8, H, ['#4fa9a0', '#3f918f', '#83d0b4']);
    hill(q, W, hz + 17, 6, .02, 5, H, ['#6cc46a', '#4fa85e', '#b0ea86']);
    for (let y = hz + 12; y < H; y++) { const u = (y - hz - 12) / (H - hz - 12), w = 2 + u * u * W * .3, m = cx + Math.sin(u * 5.2) * W * .1 * (1 - u) + u * W * .12; for (let x = Math.floor(m - w); x < m + w; x++) { const e = Math.min(1, (w - Math.abs(x - m)) / (2 + u * 5)); if (e > bay(x, y)) { q.fillStyle = hash2(x >> 1, y >> 1) > .9 ? '#e2bd86' : '#f6deae'; q.fillRect(x, y, 1, 1); } } }
    for (let i = 0; i < W * 2.2; i++) { const x = hash2(i, 11) * W | 0, y = hz + 20 + hash2(i, 12) ** .8 * (H - hz - 20) | 0; q.fillStyle = hash2(i, 13) > .5 ? '#3f9455' : '#b8f08c'; q.fillRect(x, y, 1, 2 + (y > H * .85 ? 1 : 0)); }
    for (let i = 0; i < W / 4; i++) { const x = hash2(i, 21) * W | 0, y = hz + 26 + hash2(i, 22) * (H - hz - 32) | 0; q.drawImage(SP.flow[i % 4], x, y); }
  }
  /* 空 → 雲 → ことばの はしくれ → 城と野原。文字は 城のうしろを とおす */
  g.drawImage(ttl.c, 0, 0); for (const [im, x, y, v] of ttl.cl) { const n = W + im.width + 30; g.drawImage(im, Math.round(((W * x + im.width + (calm ? 0 : t * v * .0016)) % n + n) % n - im.width), Math.round(ttl.hz * y)); }
  if (!calm) for (let i = 0; i < 7; i++) { const u = (t * (.00003 + hash2(i, 7) * .00003) + i / 7) % 1, x = (1.06 - u * 1.2) * W + Math.sin(t / 900 + i) * 5, y = ttl.hz * (.16 + hash2(i, 9) * .5) + u * ttl.hz * .2 + Math.sin(t / 700 + i * 2) * 3; g.drawImage(glyph(KANA[(i * 11) % KANA.length], '#fffefa'), Math.round(x), Math.round(y)); }
  g.drawImage(ttl.f, 0, 0);
  /* ボタンが 出ているあいだは、勇者が かくれないように 1歩 前へ */ const to = St.lift && H > W ? St.lift / St.css : 0; St.up = Math.abs(to - (St.up || 0)) < .5 ? to : lerp(St.up || 0, to, .18); const f = Film.hero?.fr, y = H - 14 - Math.round(St.up); if (f?.length) { const im = f[calm ? 0 : Math.floor(t / 150) % f.length]; g.fillStyle = 'rgba(30,60,60,.35)'; ell(W * ttl.hx + 1, y - 1, 24, 5)(g); g.drawImage(im, Math.round(W * ttl.hx - 36), y - im.height); if (B.last && S.follow) g.drawImage(SP.tama, Math.round(W * ttl.hx + 34), y - 14); }
  g.fillStyle = '#2f8450'; for (let x = 0; x < W; x += 1) { const h = 3 + hash2(x, 88) * 9 + (calm ? 0 : Math.sin(t / 500 + x * .3) * 1); if (hash2(x, 89) > .34) g.fillRect(x, Math.round(H - h), 1, 12); }
};
