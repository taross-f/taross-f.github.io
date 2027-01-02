/* ============================================================
   ui : 原稿用紙のメッセージウィンドウと、動かせる言葉
   ============================================================ */
const $ = s => document.querySelector(s);
const mk = (tag, cls, par, txt) => { const e = document.createElement(tag); if (cls) e.className = cls; if (txt !== undefined) put(e, txt); if (par) par.append(e); return e; };
/* 文字を入れる。▼は フォントに ないので、絵で 置きかえる */
const put = (e, t) => { for (const p of String(t).split(/([▼▽])/)) if (p === '▼' || p === '▽') { const b = mk('b', 'tri', e); b.setAttribute('role', 'img'); b.setAttribute('aria-label', '▼'); } else if (p) e.append(p); };
const setMode = c => { const k = ['wide', 'land', 'roomy', 'nav'].filter(q => game.classList.contains(q)); game.className = [...c.split(' '), ...k].filter(Boolean).join(' '); };
const TEST = !!window.__TEST__;          /* 自動プレイ検証のときだけ true */
const calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
const FW = '０１２３４５６７８９', Z = n => String(n).replace(/\d/g, d => FW[d]);

/* ---- 待つ・打ち切る ---- */
const ABORT = { abort: 1 }, pend = new Set();
function waiter() { let ok, ng; const p = new Promise((a, b) => { ok = a; ng = b; }), o = { p, done(v) { if (pend.delete(o)) ok(v); }, fail() { if (pend.delete(o)) { clearTimeout(o.tm); ng(ABORT); } } }; pend.add(o); return o; }
function sleep(ms) { if (TEST) return Promise.resolve(); const w = waiter(); w.tm = setTimeout(() => w.done(), ms); return w.p; }
const abortAll = () => [...pend].forEach(o => o.fail());
const bg = p => { p.catch(e => { if (e !== ABORT) throw e; }); };  /* 待たずに流す演出 */
const tweens = new Set();
function tween(ms, fn, ease = t => t) { if (TEST) { fn(1); return Promise.resolve(); } const w = waiter(), t = { t0: performance.now(), ms, fn, ease, w }; tweens.add(t); fn(0); return w.p; }
function runTweens(now) { for (const t of [...tweens]) { if (!pend.has(t.w)) { tweens.delete(t); continue; } const u = clamp((now - t.t0) / t.ms, 0, 1); t.fn(t.ease(u)); if (u >= 1) { tweens.delete(t); t.w.done(); } } }
const eo = t => 1 - (1 - t) ** 3, eio = t => t < .5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2, back = t => 1 + 2.2 * (t - 1) ** 3 + 1.2 * (t - 1) ** 2;

/* ---- 言葉 ----  w = { t:'name'|'num'|'eff', v } */
const EFF = { dmg: 'ダメージ', heal: 'かいふく', exp: 'けいけんち', gold: 'ゴールド', psn: 'どく', ink: 'インク', any: 'なにか' };
const NAME = { hero: () => S.name, dareka: 'だれか', moji: 'もじもじ', botsu: 'ボツ', shime: 'シメキリ', oshi: 'オシマイ', oshiH: 'おしまい', osa: 'むらおさ', hana: 'ハナ', tama: 'タマ', baba: 'おばあさん', shop: 'ぶきや', mon: 'もんばん', log: 'たびのきろく' };
const nameOf = v => typeof NAME[v] === 'function' ? NAME[v]() : NAME[v];
const label = w => w.t === 'num' ? Z(w.v) : w.t === 'eff' ? EFF[w.v] : nameOf(w.v);
const nm = v => ({ t: 'name', v }), nu = v => ({ t: 'num', v: Math.round(v) }), ef = v => ({ t: 'eff', v });
const TYPE_JA = { name: 'だれ', num: 'いくつ', eff: 'なに' };

/* ---- 原稿用紙 ---- */
const G = { cols: 14, rows: 3, cell: 25, pitch: 38, f: 21, padX: 10, padT: 13, layout: null, rows0: big => big ? 7 : 3 };
const sheet = $('#sheet'), win = $('#win'), game = $('#game'), nextB = $('#next'), pocketEl = $('#pocket'), ctl = $('#ctl'), penSvg = $('#pen');
function measure(more = 0) {
  const W = win.clientWidth || 360, big = win.classList.contains('page'), d = devicePixelRatio || 1, q = v => Math.round(v * d);
  G.more = more; G.cols = (W < 430 ? 14 : W < 560 ? 16 : 18) + more;
  /* ここからは 画素で数える。字の1ドットを 画素の整数倍にし、升目との余りも 左右で割りきれるようにする */
  let c = Math.min(Math.floor((W - 12) * d / G.cols), q(big || W > 700 ? 40 : 34)), f = Math.floor(c / 16) * 16; if (f >= c * .72) { c = Math.min(c, Math.floor(f * 1.2)); c -= c - f & 1; } else f = c * .86;
  const pit = Math.round(c * 1.5), full = more ? q(G.full) : Math.round(c * .5) * 2 + G.rows0(big) * pit - (pit - c), pt = Math.round((full - G.rows0(big) * pit + pit - c) / 2), pxl = Math.floor((q(W) - G.cols * c) / 2);
  G.rows = G.rows0(big); G.cell = c / d; G.f = f / d; G.pitch = pit / d; G.padT = pt / d; G.padX = pxl / d; G.full = full / d;
  sheet.style.setProperty('--c', G.cell + 'px'); sheet.style.setProperty('--f', G.f + 'px'); sheet.style.height = G.full + 'px';
  if (game.classList.contains('classic')) sheet.style.background = 'none';
  else { /* 升目。四すみには 紙の「とんぼ」 */
    const l = Math.max(1, Math.round(d)), w = G.cols * c, m = Math.max(2, Math.round(f / 16)), R = (x, y, a, b) => `M${x} ${y}h${a}v${b}h${-a}z`; let s = ''; for (let r = 0; r < G.rows; r++) { const y = pt + r * pit; s += R(pxl, y, w, l) + R(pxl, y + c - l, w, l); for (let i = 0; i <= G.cols; i++) s += R(Math.min(pxl + i * c, pxl + w - l), y, l, c); }
    const y1 = pt + (G.rows - 1) * pit + c, g = m * 2, n = m * 4; for (const lf of [1, 0]) for (const up of [1, 0]) s += R(lf ? pxl - g : pxl + w + g - n, up ? pt - g : y1 + g - m, n, m) + R(lf ? pxl - g : pxl + w + g - m, up ? pt - g : y1 + g - n, m, n);
    sheet.style.background = `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' width='${W}' height='${G.full}' viewBox='0 0 ${q(W)} ${full}' shape-rendering='crispEdges'><path d='${s}' fill='#c3e2da'/></svg>`)}") 0 0 no-repeat`; }
}
/* 文章の設計図：'{A}の こうげき！\n>{B}'  （空白=文節の切れ目 / > =右よせ / ▼=絵文字） */
function parse(tpl) {
  const lines = tpl.split('\n').map(l => { const right = l[0] === '>'; if (right) l = l.slice(1); const groups = []; let g = []; l.replace(/\{(\w+)\}|([\s\S])/gu, (m, k, c) => { if (k) g.push({ slot: k }); else if (c === ' ') { groups.push(g); g = []; } else g.push({ c }); return ''; }); groups.push(g); return { right, groups }; });
  return lines;
}
function arrange(plan, slots) { /* → 各要素の升目位置 */
  const pos = []; let y = 0;
  for (const L of plan) {
    let x = 0; const row0 = pos.length, y0 = y;
    for (const gr of L.groups) {
      const len = gr.reduce((a, e) => a + (e.slot ? [...label(slots[e.slot].word)].length : 1), 0);
      if (x + len > G.cols && x > 0) { x = 0; y++; }
      for (const e of gr) { pos.push({ e, x, y }); x += e.slot ? [...label(slots[e.slot].word)].length : 1; }
      x += 1;
    }
    if (L.right) { const w = x - 1, sh = G.cols - w - 1; for (let i = row0; i < pos.length; i++) if (pos[i].y === y) pos[i].x += Math.max(0, sh); }
    y++; if (y0 > 99) break;
  }
  pos.rows = y; return pos;
}
/* 長い名前や大きな数で はみ出すときだけ、升目を少し細かくする */
function arrangeFit(plan, slots) { if (G.more) measure(0); let p = arrange(plan, slots), m = 0; while (m < 6 && (p.rows > G.rows || p.some(q => q.x + (q.e.slot ? [...label(slots[q.e.slot].word)].length : 1) > G.cols))) { measure(++m); p = arrange(plan, slots); } return p; }
const px = (x, y) => `translate(${G.padX + x * G.cell}px,${G.padT + y * G.pitch}px)`;

/* 言葉のふだ */
function mkTile(h) {
  const b = mk('button', 'w ' + h.word.t); b.type = 'button'; fillTile(b, h.word); b._h = h; h.tile = b;
  b.addEventListener('pointerdown', tileDown); b.addEventListener('click', e => { if (e.detail === 0) tapTile(b._h); }); return b;
}
function fillTile(b, w) { const s = mk('span'); for (const c of label(w)) mk('i', 'on', s, c); b.replaceChildren(s); b.setAttribute('aria-label', TYPE_JA[w.t] + '：' + label(w)); }

/* 読み上げ用：升目の文字は1字ずつなので、文章は別に1本で渡す */
const srEl = $('#sr'), speak = (M) => { srEl.textContent = M.tpl.replace(/\{(\w+)\}/g, (m, k) => label(M.slots[k].word)).replace(/^>/gm, '').replace(/ /g, ''); };
/* ---- いまのメッセージ ---- */
let cur = null, sel = null;
function drawSheet(tpl, slots, instant) {
  sheet.replaceChildren(); const plan = parse(tpl), units = [];
  const M = { plan, slots, units, glyphs: [], tpl }, pos = arrangeFit(plan, slots);
  if (TEST) { const mx = Math.max(-1, ...pos.map(p => p.x + (p.e.slot ? [...label(slots[p.e.slot].word)].length : 1))); if (pos.rows > G.rows || mx > G.cols || G.more) window.__over?.(tpl, pos.rows, mx, G.more); if (pos.rows > tpl.split('\n').length) window.__wrap?.(tpl, slots); window.__seen?.(tpl, slots); }
  for (const p of pos) {
    if (p.e.slot) { const h = slots[p.e.slot], t = h.tile && h.tile.isConnected ? h.tile : mkTile(h); t.className = 'w ' + h.word.t + (instant ? ' hl' : ' typing'); t.style.width = [...label(h.word)].length * G.cell + 'px'; t.style.transform = px(p.x, p.y); sheet.append(t); if (!instant) t.querySelectorAll('i').forEach((i, k, a) => { i.classList.remove('on'); units.push({ el: i, tile: t, last: k === a.length - 1, c: 'あ' }); }); }
    else { const s = mk('span', 'g', sheet); if (p.e.c === '―') mk('b', 'dash', s); else put(s, p.e.c); s.style.transform = px(p.x, p.y); if (instant) s.classList.add('on'); else units.push({ el: s, c: p.e.c }); M.glyphs.push({ el: s, e: p.e }); }
  }
  return M;
}
function relayout(M) { /* 入れ替え後：文字がすべって詰まる */
  const pos = arrangeFit(M.plan, M.slots); let gi = 0;
  for (const p of pos) { if (p.e.slot) { const t = M.slots[p.e.slot].tile; t.style.width = [...label(M.slots[p.e.slot].word)].length * G.cell + 'px'; t.style.transform = px(p.x, p.y); t._x = p.x; t._y = p.y; } else { const g = M.glyphs[gi++]; g.el.style.transition = calm ? '' : 'transform .24s cubic-bezier(.3,1.2,.5,1)'; g.el.style.transform = px(p.x, p.y); } }
}
function toTokens(slots) { const o = {}; for (const k in slots) { const w = slots[k]; o[k] = { kind: 'slot', key: k, word: typeof w === 'object' ? { ...w } : typeof w === 'number' ? nu(w) : EFF[w] ? ef(w) : nm(w) }; o[k].orig = { ...o[k].word }; } return o; }

/* say：▼を押すまで確定しない文。返り値は確定後の言葉 */
async function say(tpl, slots = {}, o = {}) {
  unselect(); const hs = toTokens(slots), M = drawSheet(tpl, hs, TEST), has = Object.keys(hs).length > 0;
  cur = { M, hs, o, typing: true, hist: [], has, swaps: 0, pk: JSON.stringify(S.pocket) }; if (tpl) speak(M);
  S.pages = (S.pages || 0) + 1; setNext(false); if (has) inkOn = !!o.ink; drawInk();
  if (o.mood) Pochi.mood = o.mood;
  await typeOut(cur, o); cur.typing = false;
  if (has && !game.classList.contains('classic')) sheet.querySelectorAll('.w').forEach(t => t.classList.add('hl'));
  o.onReady?.(hs); o.onChange?.(hs);
  if (o.noNext) { const c = cur; return c; }
  setNext(true); const w = waiter(); cur.w = w;
  if (TEST && window.__bot) queueMicrotask(() => window.__bot('say', cur));
  const c = cur; await w.p;
  setNext(false); unselect(); hideBal(); if (cur === c) cur = null;
  sheet.querySelectorAll('.w').forEach(t => { t.classList.add('done'); t.disabled = true; });
  const r = { hs, changed: Object.values(hs).some(h => h.word.v !== h.orig.v || h.word.t !== h.orig.t) }; for (const k in hs) r[k] = hs[k].word.v; return r;
}
/* note：▼のない文。もう起きたこと。自動で流れる */
async function note(tpl, ms = 1050) {
  unselect(); setNext(false); const M = drawSheet(tpl, {}, TEST), c = { M, hs: {}, o: {}, typing: true, note: true }; cur = c; speak(M);
  await typeOut(c, { fast: true }); c.typing = false; const w = waiter(); c.w = w; if (TEST) w.done(); else w.tm = setTimeout(() => w.done(), ms + M.units.length * 14); await w.p; if (cur === c) cur = null;
}
async function typeOut(c, o) {
  const us = c.M.units; if (TEST) return; let i = 0;
  const show = u => { u.el.classList.add('on'); if (u.tile && u.last) { u.tile.classList.remove('typing'); u.tile.classList.add('hl'); } };
  const w = waiter(); c.finish = () => { while (i < us.length) show(us[i++]); clearTimeout(w.tm); w.done(); };
  const step = () => { if (i >= us.length) return w.done(); const u = us[i++]; show(u); if (i % 2 && u.c !== ' ' && !/[、。…！？「」『』]/.test(u.c)) Sfx.blip(o.voice || c.M.tpl); w.tm = setTimeout(step, /[、。…！？]/.test(u.c) && i < us.length ? 85 : o.fast ? 15 : 27); };
  step(); await w.p;
}
function finishTyping() { if (cur?.typing && cur.finish) cur.finish(); }

/* ---- ▼ ---- */
function setNext(on) { nextB.classList.toggle('on', on); if (on && !TEST) setTimeout(() => { if (nextB.classList.contains('on') && !document.activeElement?.closest?.('.w,input')) nextB.focus({ preventScroll: true }); }, 0); }
let guard = 0;
function pressNext() {
  if (!cur || cur.typing || !cur.w || cur.note || performance.now() < guard) return;
  if (cur.o.lock && cur.o.lock(cur)) { nextB.classList.remove('lock'); void nextB.offsetWidth; nextB.classList.add('lock'); Sfx.no(); return; }
  S.presses++; Sfx.next(); nextB.classList.add('press'); const c = cur, w = c.w; c.w = null;
  if (TEST) { nextB.classList.remove('press'); w.done(); return; }
  setTimeout(() => { nextB.classList.remove('press'); w.done(); }, 90);
}
nextB.addEventListener('click', e => { e.stopPropagation(); pressNext(); });
win.addEventListener('pointerdown', e => { if (e.target.closest('#next')) return; if (cur?.typing) { finishTyping(); guard = performance.now() + 160; e.preventDefault(); win._sk = 1; } else win._sk = 0; });
win.addEventListener('click', e => {
  if (win._sk || e.target.closest('#next,.w')) return;
  if (cur?.note) { cur.w?.done(); return; }
  if (cur && !cur.typing && !cur.has) pressNext();
  else if (cur?.has) { nextB.classList.remove('lock'); void nextB.offsetWidth; nextB.classList.add('lock'); }
});

/* ---- 言葉をつかむ・入れ替える ---- */
const holders = () => cur && cur.has ? [...Object.values(cur.hs), ...(pocketOn() ? Object.values(Pk) : [])] : [];
const same = (a, b) => a !== b && a.word.t === b.word.t && !(a.kind === 'pocket' && b.kind === 'pocket');
const undoable = (a, b) => { const t = cur.hist[cur.hist.length - 1]; return !!t && (t[0] === a && t[1] === b || t[0] === b && t[1] === a); };
/* インクが なくて いれかえられない組み合わせか（もどすだけなら できる） */
const short = (a, b) => cur.o.ink && S.ink < 1 && !undoable(a, b);
const fits = (a, b) => same(a, b) && !short(a, b) && !cur.o.veto?.(a, b);
/* ことばを えらぶ。いれかえる相手が ひとつも ないときは えらべない（false） */
function select(h) {
  const all = holders(), ps = all.filter(o => same(h, o) && !cur.o.veto?.(h, o)), to = ps.filter(o => fits(h, o)); if (!ps.length && all.some(o => same(h, o))) { stuck(h); return false; } if (ps.length && !to.length) { noInk(); return false; }
  unselect(); sel = h; Sfx.pick(); h.tile.classList.add('sel'); for (const o of all) if (o !== h) o.tile.classList.add(to.includes(o) ? 'can' : 'dim');
  if (cur.o.ink && to.some(o => !undoable(h, o))) inkEl.querySelector('.ds').children[S.ink - 1]?.classList.add('next'); if (!game.classList.contains('classic')) penCircle(h.tile); cur?.o.onPick?.(h); }
function unselect() { if (sel) { sel = null; } document.querySelectorAll('.w').forEach(t => t.classList.remove('sel', 'can', 'dim')); inkEl.querySelector('.next')?.classList.remove('next'); penClear('circle'); }
/* 1周目の最初の戦闘（黒い窓）では、言葉はまだ動かない。クリアすると動かせて、勝てば隠しエンディング */
const frozen = () => game.classList.contains('classic') && !meta.get().cleared;
const stuck = h => { Sfx.no(); h.tile.firstChild.animate?.([{ transform: 'translateX(-4px)' }, { transform: 'translateX(4px)' }, { transform: 'none' }], { duration: 180 }); };
function tapTile(h) {
  if (cur?.typing) return finishTyping();
  if (!cur || !cur.has || cur.note || !cur.w && !cur.o.noNext) { if (h.kind === 'pocket') { Sfx.no(); wiggle(h.tile); } return; }
  if (frozen()) return stuck(h);
  if (sel === h) return unselect(); if (!sel) return select(h);
  if (!same(sel, h)) return select(h); swap(sel, h);
}
const buzz = ms => { try { if (!TEST) navigator.vibrate?.(ms); } catch { } };
const wiggle = t => t.animate?.([{ transform: 'translateX(-4px)' }, { transform: 'translateX(4px)' }, { transform: 'none' }], { duration: 180 });
function swap(a, b, by) {
  if (!by && (cur.busy || frozen())) return false;
  const undo = !by && undoable(a, b);
  if (!by && cur.o.veto?.(a, b)) { unselect(); return false; }
  if (!by && cur.o.ink) { if (short(a, b)) { noInk(); return false; } inkFly(undo ? a.tile : null, undo ? null : a.tile); S.ink = undo ? Math.min(S.inkMax, S.ink + 1) : S.ink - 1; }
  if (by) cur.hist.length = 0; else if (undo) cur.hist.pop(); else if (!by) { cur.hist.push([a, b]); S.swaps++; }
  unselect(); const ta = a.tile, tb = b.tile, ra = ta.getBoundingClientRect(), rb = tb.getBoundingClientRect();
  [a.word, b.word] = [b.word, a.word]; a.tile = tb; b.tile = ta; ta._h = b; tb._h = a;
  const put = h => { if (h.kind === 'pocket') { dressPocket(h); } else { h.tile.style.cssText = ''; sheet.append(h.tile); h.tile.className = 'w ' + h.word.t + (game.classList.contains('classic') ? '' : ' hl'); } };
  put(a); put(b); relayout(cur.M); drawInk();
  if (!TEST) { flyFrom(ta, ra); flyFrom(tb, rb); if (!game.classList.contains('classic')) penSwap(ra, rb); }
  Sfx.swap(); buzz(12); speak(cur.M); cur.swaps++; savePocket(); cur.o.onChange?.(cur.hs); if (!by) { hideBal(); cur.o.onSwap?.(a, b, undo); } return true;
}
function flyFrom(t, r) {
  t.getAnimations?.().forEach(a => a.finish?.()); const inSheet = t.parentElement === sheet, base = inSheet ? t.style.transform : 'none', keep = t.style.transition; t.style.transition = 'none'; const q = t.getBoundingClientRect(); t.style.transition = keep;
  const dx = r.left + r.width / 2 - q.left - q.width / 2, dy = r.top + r.height / 2 - q.top - q.height / 2, up = dy === 0 ? (dx > 0 ? -34 : 30) : 0; t.classList.add('fly');
  const B = base === 'none' ? '' : base + ' ';
  t.animate([{ transform: `${B}translate(${dx}px,${dy}px)` }, { transform: `${B}translate(${dx * .45}px,${dy * .45 + up}px) scale(1.12)`, offset: .5 }, { transform: `${B}translate(0,0)` }], { duration: calm ? 1 : 270, easing: 'cubic-bezier(.35,0,.3,1)' }).onfinish = () => t.classList.remove('fly');
}
/* ドラッグでも動かせる */
let drag = null;
function tileDown(e) {
  if (e.button) return; const t = e.currentTarget, h = t._h; if (cur?.typing) { finishTyping(); guard = performance.now() + 160; return; }
  drag = { t, h, x: e.clientX, y: e.clientY, on: false, id: e.pointerId, tr: t.parentElement === sheet ? t.style.transform : '' }; try { t.setPointerCapture(e.pointerId); } catch { }
  t.addEventListener('pointermove', tileMove); t.addEventListener('pointerup', tileUp); t.addEventListener('pointercancel', tileUp);
}
function tileMove(e) {
  if (!drag) return; const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
  if (!drag.on) { if (drag.no || Math.hypot(dx, dy) < 9 || !cur?.has || cur.typing || !(cur.w || cur.o.noNext)) return; if (frozen()) { if (!drag.no) { drag.no = true; stuck(drag.h); } return; } if (sel !== drag.h && select(drag.h) === false) { drag.no = true; return; } drag.on = true; penClear('circle'); drag.t.classList.add('drag'); }
  drag.t.style.transform = `${drag.tr} translate(${dx}px,${dy}px)`; const o = under(e, drag.t); document.querySelectorAll('.w.want2').forEach(q => q.classList.remove('want2')); if (o && fits(drag.h, o)) o.tile.classList.add('want2');
}
function under(e, t) { t.style.pointerEvents = 'none'; let q = document.elementFromPoint(e.clientX, e.clientY)?.closest?.('.w,.slot'); t.style.pointerEvents = ''; if (q?.classList.contains('slot')) q = q.querySelector('.w'); if (!q && drag) { let bd = 46; for (const h of holders()) { if (h === drag.h || !fits(drag.h, h)) continue; const r = h.tile.getBoundingClientRect(), d = Math.hypot(Math.max(r.left - e.clientX, 0, e.clientX - r.right), Math.max(r.top - e.clientY, 0, e.clientY - r.bottom)); if (d < bd) { bd = d; q = h.tile; } } } return q?._h || null; }
function tileUp(e) {
  const d = drag; if (!d) return; drag = null; d.t.removeEventListener('pointermove', tileMove); d.t.removeEventListener('pointerup', tileUp); d.t.removeEventListener('pointercancel', tileUp);
  if (!d.on) { if (e.type === 'pointerup' && !d.no) tapTile(d.t._h); return; }
  const o = e.type === 'pointerup' ? under(e, d.t) : null; d.t.classList.remove('drag');
  if (o && same(o, d.h) && (cur?.w || cur?.o.noNext)) { if (!swap(d.h, o)) d.t.style.transform = d.tr; } else { d.t.style.transform = d.tr; unselect(); }
}

/* ---- ポケット ---- */
const Pk = {};
function buildPocket() {
  const box = $('#slots'); box.replaceChildren(); for (const k of ['name', 'num', 'eff']) { const s = mk('div', 'slot', box); mk('em', '', s, TYPE_JA[k]); const hole = mk('div', 'hole well', s); Pk[k] = { kind: 'pocket', key: k, word: { t: k, v: S.pocket[k] }, hole }; mkTile(Pk[k]); }
  for (const k in Pk) dressPocket(Pk[k]); /* 3枠そろってから 幅を測る */
}
function dressPocket(h) { h.hole.replaceChildren(h.tile); h.tile.className = 'w ' + h.word.t; h.tile.style.cssText = ''; h.tile.disabled = false; const n = [...label(h.word)].length, W = h.hole.clientWidth || 88, d = devicePixelRatio || 1; const most = Math.min(game.classList.contains('roomy') ? 32.5 : 24.6, W / (n - .125)); let f = 16 * Math.floor(most * d / 16) / d; if (f < most * .78) f = 16 * Math.floor(most * d / 8) / 2 / d; if (f < most * .78) f = Math.min(20, (W - 2) / n); h.tile.style.setProperty('--c', f + 'px'); h.tile.style.setProperty('--f', f + 'px'); }
const savePocket = () => { for (const k in Pk) S.pocket[k] = Pk[k].word.v; };
const pocketOn = () => !pocketEl.classList.contains('off') && !game.classList.contains('classic');
function showPocket(on) { pocketEl.classList.toggle('off', !on); }
const desk = $('#desk'), ctlOn = on => desk.classList.toggle('ctl', on);

/* ---- インク ----  のこりの数だけ いれかえられる。inkOn = いまの文は インクを つかう */
const inkEl = $('#ink'); let inkOn = false, inkN = -1, inkM = -1, dryN = 0;
const again = (e, c) => { e.classList.remove('shake', 'tell'); void e.offsetWidth; e.classList.add(c); };
function drawInk() {
  const n = S.ink, m = S.inkMax, on = inkOn && S.battle && m < 10, was = inkN; game.classList.toggle('inked', on);
  const t = cur?.hist?.[cur.hist.length - 1], dry = on && n < 1 && !!cur?.has && !!cur.o.ink; game.classList.toggle('dried', dry); for (const h of holders()) h.tile.classList.toggle('undo', !!t && t.includes(h));
  if (n === inkN && m === inkM) return; inkN = n; inkM = m; const ds = inkEl.querySelector('.ds'), b = inkEl.querySelector('canvas'), q = b.getContext('2d'); ds.replaceChildren();
  for (let i = 0; i < m && i < 9; i++) { const d = mk('i', 'drop' + (i < n ? ' on' : ''), ds); if (on && !calm && i < n && i >= was) d.animate([{ transform: 'scale(0)' }, { transform: 'scale(1.6)', offset: .6 }, { transform: 'none' }], { duration: 320, easing: 'ease-out' }); }
  q.clearRect(0, 0, 7, 10); q.fillStyle = '#ee3b24'; if (n < 10) DG[n].split('/').forEach((r, y) => [...r].forEach((c, x) => c === '#' && q.fillRect(x, y, 1, 1))); if (on && !calm && was !== n) b.animate([{ transform: 'scale(1.7)' }, { transform: 'none' }], { duration: 260, easing: 'ease-out' }); inkEl.setAttribute('aria-label', `インク ${n}。 いれかえ あと ${n}かい`);
}
/* しずくが ことばへ とんでいく（もどすときは ぎゃく） */
function inkFly(from, to) {
  if (TEST || calm) return; const g = game.getBoundingClientRect(), dr = inkEl.querySelectorAll('.drop'), at = e => { const r = (e || dr[Math.max(0, S.ink - (from ? 0 : 1))] || inkEl).getBoundingClientRect(); return [r.left - g.left + r.width / 2 - 6, r.top - g.top + r.height / 2 - 8]; }, [x, y] = at(from), [u, v] = at(to), d = mk('i', 'drop on flyd', game);
  d.animate([{ opacity: 1, transform: `translate(${x}px,${y}px) scale(1.2)` }, { opacity: 1, transform: `translate(${(x + u) / 2}px,${Math.min(y, v) - 16}px) scale(1.7)`, offset: .45 }, { opacity: 1, transform: `translate(${u}px,${v}px) scale(.7)` }], { duration: 250, easing: 'ease-in' }).onfinish = () => d.remove();
}
function noInk() { unselect(); Sfx.no(); again(inkEl, 'shake'); say1(F?.pips !== undefined ? 'インクは もう ないよ。\nいまは ▼を おそう。' : dryN++ & 1 ? '『まもる』を えらぶと\nインクが ２つ ふえるよ。' : 'インクが ないと\nいれかえられない。\nつぎの ターンで ふえるよ。', 2600); }

/* ---- コマンド ---- */
function choose(list, o = {}) {
  const w = waiter(); ctl.replaceChildren(); ctlOn(true); hideBal(); const b = mk('div', 'cmds', ctl);
  list.forEach((c, i) => { const q = mk('button', 'key', b); if (c.id && UI[c.id]) mk('i', 'i ' + c.id, q); mk('span', '', q, c.label); q.type = 'button'; q.disabled = !!c.off; q.onclick = () => { if (!pend.has(w)) return; Sfx.ok(); ctl.replaceChildren(); ctlOn(false); w.done(c.id ?? i); }; });
  if (!TEST) setTimeout(() => b.querySelector('button:not(:disabled)')?.focus({ preventScroll: true }), 0);
  if (TEST && window.__bot) queueMicrotask(() => window.__bot('choose', list, id => { ctl.replaceChildren(); ctlOn(false); w.done(id); }, o));
  return w.p;
}

/* ---- ポチの吹きだし ---- */
let balT = 0;
function say1(t, ms = 0, boss) { hideBal(); if (TEST) return; const b = mk('div', boss ? 'px boss' : 'paper', boss ? stageEl : $('#wa')); b.id = 'bal'; put(b, t); Sfx.pochi(); clearTimeout(balT); if (ms) balT = setTimeout(hideBal, ms); }
function hideBal() { clearTimeout(balT); $('#bal')?.remove(); }

/* ---- 赤ペン（プレイヤーの手の線）---- */
const rj = n => (Math.random() - .5) * n;
function penPath(d, cls, w = 3.2, ms = 200, keep) { const p = document.createElementNS('http://www.w3.org/2000/svg', 'path'); p.setAttribute('d', d); p.setAttribute('stroke-width', w); p.dataset.k = cls; penSvg.append(p); const L = p.getTotalLength(); if (!calm) { p.style.strokeDasharray = L; p.animate([{ strokeDashoffset: L }, { strokeDashoffset: 0 }], { duration: ms, easing: 'ease-out', fill: 'forwards' }); } if (keep) setTimeout(() => { const a = p.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 200, fill: 'forwards' }); a.onfinish = () => p.remove(); }, keep); return p; }
const penClear = k => penSvg.querySelectorAll(`[data-k="${k}"]`).forEach(p => p.remove());
function penCircle(t, cls = 'circle') { if (TEST) return; const r = t.getBoundingClientRect(), g = game.getBoundingClientRect(), cx = r.left - g.left + r.width / 2, cy = r.top - g.top + r.height / 2 - 6, a = r.width / 2 + 9, b = r.height / 2 + 9; const p = []; for (let i = 0; i <= 11; i++) { const u = -2.35 + i / 11 * 6.95, k = .985 + i * .008; p.push([cx + Math.cos(u) * a * k + rj(.9), cy + Math.sin(u) * b * k + rj(.9)]); } penPath(smooth(p), cls, 3.4, 240); }
/* 点のあいだを なめらかに つなぐ（Catmull-Rom） */
function smooth(p) { let d = `M${p[0].map(v => v.toFixed(1)).join(' ')}`; for (let i = 0; i < p.length - 1; i++) { const a = p[Math.max(0, i - 1)], b = p[i], c = p[i + 1], e = p[Math.min(p.length - 1, i + 2)], v = (s, t, u) => [s[0] + (t[0] - u[0]) / 6, s[1] + (t[1] - u[1]) / 6]; d += 'C' + [...v(b, c, a), ...v(c, b, e), ...c].map(v => v.toFixed(1)).join(' '); } return d; }
function penSwap(a, b) { const g = game.getBoundingClientRect(), c = r => [r.left - g.left + r.width / 2, r.top - g.top + r.height / 2], [x0, y0] = c(a), [x1, y1] = c(b), mx = (x0 + x1) / 2, my = (y0 + y1) / 2, n = Math.hypot(x1 - x0, y1 - y0) || 1, k = Math.min(46, n * .4), ox = -(y1 - y0) / n * k, oy = (x1 - x0) / n * k; penPath(`M${x0} ${y0}Q${(x0 + mx) / 2 + ox} ${(y0 + my) / 2 + oy} ${mx} ${my}T${x1} ${y1}`, 'swap', 3.4, 190, 330); }

/* ---- きろく ----  [id, なまえ, なにをした, まだのときの ヒント] */
/* はなまる：言葉を入れ替える わざ */
const FOUND = [
  ['hane', 'はねかえし', 'こうげきの「だれ」を いれかえた', 'てきが こうげきして きたら……'],
  ['kazu', 'かずどろぼう', 'てきの すうじを ポケットに いれた', 'てきの おおきな すうじは、 もらって しまおう。'],
  ['migawari', 'みがわり', '「ちからつきた」に ほかの なまえを いれた', '「ちからつきた」と でても、 まだ まにあう。'],
  ['omae', 'たおれたのは おまえだ', '「ちからつきた」に てきの なまえを いれた', 'だれが ちからつきたって？'],
  ['tobikyu', 'とびきゅう', 'レベルアップの すうじを おおきく した', 'レベルアップの すうじを よく みる。'],
  ['nigero', 'にげたのは おまえだ', '「にげだした」を てきに おしつけた', '「にげる」の ぶんしょうを よく みる。'],
  ['exp', 'いたみは けいけん', 'ダメージを けいけんちに かえた', 'たたかいの あとの ことばを、 つぎの たたかいへ。'],
  ['jobutsu', 'じょうぶつ', 'アンデッドを かいふくで たおした', 'アンデッドには、 ダメージの ぎゃくが きく。'],
  ['nobiru', 'シメキリは のびる もの', 'シメキリまでの じかんを のばした', 'のばせない シメキリは ない。'],
  ['shiro', 'おしろの でまえ', 'しろまでの きょりを ちぢめた', 'とおいなら、 きて もらおう。'],
  ['gate', 'かおパス', 'レベルが たりないのに もんを とおった', 'もんばんの ことばを よく きく。'],
  ['waka', 'わかがえり', 'むらおさを こどもに した', 'むらおさが もし ８さい だったら？'],
  ['naga', 'ながいき', 'むらおさを ２００さい いじょうに した', 'むらおさが もし ２００さい だったら？'],
  ['hana', 'おはなばたけ', 'むらを おはなで いっぱいに した', 'ハナに おおきな すうじを。'],
  ['machi', 'だいとかい', 'じんこうを ５０にん いじょうに した', 'むらの かんばんに おおきな すうじを。'],
  ['kara', 'だれも いない むら', 'じんこうを ０にんに した', 'むらの かんばんに ０を。'],
  ['negiri', 'ねぎり じょうず', 'えんぴつを やすく かった', 'ねふだも ただの すうじ。'],
  ['soup', 'おいしい スープ', 'おばあさんの スープを かきかえた', 'スープは、 のみこむ まえに。'],
  ['komori', 'まおうの こもりうた', 'オシマイを ねむくさせた', 'ねむるのは ネコだけじゃ ない。'],
  ['neko', 'おきた ねこ', 'タマの かわりに だれかを ねむらせた', 'ぐっすり ねむっているのは だれ？'],
  ['fueta', 'ユウが いっぱい', 'てきの なかまの かわりに じぶんを よんだ', 'オシマイが よぶ なかまの なまえは？'],
  ['hajime', 'はじめから しっていた', 'いちばん さいしょの たたかいで かった', 'いちばん さいしょの たたかいでも、 ▼の まえで たちどまれる。'],
  ['pocket', 'ポケットの おしまい', 'さいごの ことばを もちかえった', 'さいごの ことばを ポケットに。'],
  ['owari', 'つづく ものがたり', 'さいごの ことばを いれかえた', 'さいごの ページの なまえを よく みる。'],
];
/* よりみち：おわりまで いくのに いらない できごと。しっぱいも はいる */
const SIDE = [
  ['doku', 'スープで ダウン', 'おばあさんの スープで たおれた', 'どくの スープを そのまま のみつづけると……'],
  ['wana', 'じごうじとく', 'たからばこや いずみで いたい めに あった', 'いずみの「かいふく」を わるい ことばに かえると……'],
  ['ishi', 'いしの むらおさ', 'むらおさを ５００さいより としうえに した', 'むらおさは どこまで ながいき できる？'],
  ['nohana', 'はなどろぼう', 'ハナの おはなを ぜんぶ もらった', 'ハナに ０を わたすと……'],
  ['kibi', 'じぶんに きびしく', 'もんを とおる レベルを もっと あげた', 'もんばんに おおきな すうじを わたすと……'],
  ['shoumen', 'しょうめん とっぱ', 'ほんとうに レベル １０に なって もんを とおった', 'もんばんの いう とおりに する。'],
  ['tsuri', 'つりは いらない', 'えんぴつを わざわざ たかく かった', 'おかねもちに なったら、 ぶきやへ。'],
  ['hirune', 'かわりに おひるね', 'タマの かわりに ねむった', 'タマの かわりに、 きみが。'],
  ['tooku', 'どこか とおくで', 'そこに いない だれかを まきこんだ', 'その ばに いない ひとの なまえを つかう。'],
  ['sagaru', 'レベル ダウン', 'レベルアップなのに レベルを さげた', 'レベルアップの すうじが ちいさかったら？'],
  ['moru', 'どくを もった', 'てきを どくに した', 'スープの どくは もちだせる。'],
  ['sodate', 'りっぱに そだてた', 'てきに けいけんちを あげて たびだたせた', 'てきに たくさんの けいけんちを。'],
  ['wairo', 'おかねで かいけつ', 'てきに おかねを わたして すませた', 'てきにも おかねは きく。'],
  ['tooi', 'とおまわり', 'しろを もっと とおくに した', 'しろまでの すうじを おおきくすると……'],
  ['aruku', '３００ぽの みち', 'しろまで じぶんの あしで あるいた', 'かんばんを かきかえずに すすむ。'],
  ['sogeki', 'とおくから いちげき', 'あう まえの オシマイに ダメージを あたえた', 'オシマイの なまえを もって、 ほかの たたかいへ。'],
  ['mania', 'まにあわなかった', 'シメキリが きてしまった', 'シメキリを のばさずに いると……'],
  ['kaeru', 'シメキリ、 かえる', 'シメキリを だらけさせて かえした', 'シメキリを うんと のばすと……'],
  ['suke', 'すけっと さんじょう', 'オシマイとの たたかいに むらの なかまを よんだ', 'オシマイが よぶ なまえを、 むらの だれかに。'],
  ['nise', 'ほんものは だれだ', 'オシマイに オシマイを よばせた', 'オシマイが よぶ なまえを、 オシマイに。'],
  ['kieta', 'きろくが きえた！？', '「きえてしまいました」を そのまま おした', '「だめ！」と いわれても……'],
  ['oshita', 'おしちゃった', 'さいごの ページで がまん できなかった', '「まって」と いわれても……'],
  ['nana', 'ななころび', '１どの ぼうけんで ７かい たおれた', 'なんど たおれても だいじょうぶ。'],
  ['mukizu', 'いちども たおれず', 'いちども たおれずに おわりまで いった', 'たおれる まえに、 たちどまる。'],
];
const HANA = (() => { let d = ''; for (let i = 0; i <= 60; i++) { const u = i / 60, a = u * TAU * 2.6, r = 3 + u * 19; d += (i ? 'L' : 'M') + (50 + Math.cos(a) * r).toFixed(1) + ' ' + (47 + Math.sin(a) * r).toFixed(1); } const R0 = 25, n = 8; for (let i = 0; i < n; i++) { const a0 = i / n * TAU + .2, a1 = (i + 1) / n * TAU + .2, am = (a0 + a1) / 2; const p = (a, r) => (50 + Math.cos(a) * r).toFixed(1) + ' ' + (47 + Math.sin(a) * r).toFixed(1); d += `${i ? 'L' : 'M'}${p(a0, R0)}C${p(a0 - .05, R0 + 17)} ${p(a1 + .05, R0 + 17)} ${p(a1, R0)}`; } return d; })();
/* よりみちは にじゅうまる */
const NIJU = (() => { let d = ''; for (const [r, a0] of [[37, -1.9], [22, -1.5]]) for (let i = 0; i <= 34; i++) { const u = i / 34, a = a0 + u * TAU * 1.05, k = r * (1 + Math.sin(a * 2 + r) * .03) + u * 1.6; d += (i ? 'L' : 'M') + (50 + Math.cos(a) * k).toFixed(1) + ' ' + (50 + Math.sin(a) * k * .96).toFixed(1); } return d; })();
const maruQ = []; let maruBusy = false;
/* いままでの 冒険ぜんぶで 見つけたもの */
const foundAll = () => new Set([...(meta.get().found || []), ...S.found]);
/* quiet = しずかな場面なので、しるしは 出さずに 記録だけする */
function found(id, quiet) {
  if (S.found.includes(id)) return; S.found.push(id); if (TEST) return; meta.set({ found: [...foundAll()] }); if (quiet) return;
  const side = SIDE.find(q => q[0] === id); maruQ.push(side ? [...side, 1] : FOUND.find(q => q[0] === id)); if (!maruBusy) nextMaru();
}
function nextMaru() {
  const f = maruQ.shift(); if (!f) { maruBusy = false; return; } maruBusy = true; const side = f[4], d = side ? NIJU : HANA; side ? Sfx.niju() : Sfx.maru(); const m = mk('div', side ? 'm side' : 'm', $('#maru'));
  m.innerHTML = `<svg viewBox="0 0 100 100"><path d="${d}" stroke="#ee3b24" stroke-width="${side ? 6 : 4.6}"/></svg><span></span>`; m.querySelector('span').textContent = f[1].replace('ユウ', S.name);
  if (!calm) m.querySelectorAll('path').forEach(p => { const L = p.getTotalLength(); p.style.strokeDasharray = L; p.animate([{ strokeDashoffset: L }, { strokeDashoffset: 0 }], { duration: side ? 380 : 620, delay: 200, easing: 'ease-in-out', fill: 'backwards' }); });
  m.querySelector('span').animate([{ opacity: 0, transform: 'scale(1.4)' }, { opacity: 0, transform: 'scale(1.4)', offset: .6 }, { opacity: 1, transform: 'none' }], { duration: side ? 620 : 860, delay: 120, fill: 'backwards' });
  setTimeout(() => { m.animate([{ transform: 'none' }, { transform: 'translateY(-130%)' }], { duration: calm ? 0 : 240, easing: 'steps(7)', fill: 'forwards' }).onfinish = () => { m.remove(); nextMaru(); }; }, side ? 1900 : 2300);
}

/* ---- 上の表示 ---- */
const maxHp = (lv = S.lv) => Math.min(9999, 20 + Math.max(0, lv - 1) * 6);
const atkOf = () => 4 + Math.max(0, S.lv - 1) * 2 + S.wpn;
function drawStatus() {
  const m = maxHp(); $('#snm').textContent = S.name; $('#slv').textContent = 'Lv' + S.lv; $('#shp').textContent = S.hp + '/' + m; $('#sgd').lastChild.textContent = S.gold;
  const st = $('#status'), tight = () => [...st.querySelectorAll('b,span')].some(e => e.scrollWidth > e.clientWidth + 1); st.style.fontSize = ''; for (let f = 15; f > 9 && tight(); f--) st.style.fontSize = f + 'px';
  const b = $('#hpb'), u = S.hp / m; for (const e of b.children) e.style.width = clamp(u * 100, 0, 100) + '%'; b.className = u <= .2 ? 'dan' : u <= .5 ? 'low' : '';
}
/* ブラウザの 上下のバーや、画面の外がわの色も 机に そろえる */
function edge(top, foot = top) { const m = $('meta[name=theme-color]'); if (m) m.content = top; document.documentElement.style.backgroundColor = document.body.style.backgroundColor = foot; }
function area(a) { game.dataset.area = a; skin(Skin.U, a); edge(a === 'page' ? '#fffdf6' : WOOD[a]?.[0] || '#0d0818'); }
async function areaName(t) { if (TEST) return; const e = $('#area'); e.textContent = t; e.classList.add('on'); await sleep(1500); e.classList.remove('on'); }

/* ---- ポチの顔 ---- */
const Pochi = {
  mood: 'ok', hollow: false, classic: false, plain: false, fill: 1, mirror: null, cv: mkc(27, 20), b: null,
  draw(t) { this.paint(t); if (this.mirror) this.small(this.mirror, t); },
  /* 題字のマスに おさまる 小さいポチ。クリアすると 顔がつく */
  small(k, t) {
    const g = k.getContext('2d'), c = k.width >> 1, y = Math.round(k.height * .36), d = (x, y, w, h, q = '#fffdf6') => { g.fillStyle = q; g.fillRect(x, y, w, h); }; g.clearRect(0, 0, k.width, k.height); g.drawImage(k.face, 0, 0); if (this.plain) return;
    const e = Math.round(k.width * .13), h = Math.floor(t / 130) % 23 ? 2 : 1; for (const x of [c - e, c + e]) { d(x, y + 2 - h, 1, h); d(x + Math.sign(x - c), y + 3, 1, 1, '#ffb09c'); } d(c, y + 3, 1, 1);
  },
  paint(t) {
    const g = this.cv.getContext('2d'), d = (x, y, w, h, c = eye) => { g.fillStyle = c; g.fillRect(x, y, w, h); }; g.clearRect(0, 0, 27, 20); let eye = '#fff';
    if (this.classic) { for (let i = 0; i < 4; i++) d(10 + i, 9 + i, 7 - i * 2, 1); return; }
    const [red, none] = this.b ||= [pochiPic(), pochiPic(true)], low = this.hollow ? 20 : Math.round((1 - this.fill) * 17); if (low) g.drawImage(none, 0, 0); if (low < 20) g.drawImage(red, 0, low, 27, 20 - low, 0, low, 27, 20 - low);
    if (this.plain) return; eye = low > 8 ? INK : '#fffdf6'; const m = this.mood, bl = Math.floor(t / 130) % 23 === 0 || m === 'sleep';
    if (m === 'joy') { for (const x of [8, 15]) { d(x, 8, 1, 1); d(x + 1, 7, 2, 1); d(x + 3, 8, 1, 1); } d(12, 10, 3, 1); d(13, 11, 1, 1); }
    else if (m === 'ouch') { d(8, 6, 1, 1); d(9, 7, 2, 1); d(8, 8, 1, 1); d(18, 6, 1, 1); d(16, 7, 2, 1); d(18, 8, 1, 1); d(12, 11, 3, 1); }
    else { if (bl) { d(9, 8, 2, 1); d(16, 8, 2, 1); } else { d(9, 6, 2, 3); d(16, 6, 2, 3); if (m === 'worry') { d(8, 4, 2, 1); d(17, 4, 2, 1); } } if (m === 'worry') { d(12, 11, 1, 1); d(13, 10, 1, 1); d(14, 11, 1, 1); } else d(13, 10, 1, 1); }
    if (low < 9) { d(8, 10, 1, 1, '#ffb09c'); d(18, 10, 1, 1, '#ffb09c'); }
  },
};
nextB.append(Pochi.cv);
