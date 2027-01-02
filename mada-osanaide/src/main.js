/* ============================================================
   main : タイトル、なまえ、セーブ、メニュー、きろく
   ============================================================ */
const KEY = 'mada-save-1';
let clock0 = performance.now();
/* ▼を おすまえの 入れ替えは「まだ おきていない」ので 残さない。
   戦闘の とちゅうなら、戦闘の まえの すがたで 残す（数えているものだけは いまの値） */
function save() {
  if (TEST || !S.scene) return; const n = performance.now(); S.time += n - clock0; clock0 = n; const { found, time, presses, swaps, falls, pages } = S, pocket = cur?.w && cur.pk ? JSON.parse(cur.pk) : S.pocket;
  try { localStorage.setItem(KEY, JSON.stringify({ ...S, pocket, ...(safe ? JSON.parse(safe) : {}), found, time, presses, swaps, falls, pages, battle: false })); } catch { }
}
function load() { try { const d = JSON.parse(localStorage.getItem(KEY) || 'null'); return d && d.v === 1 && SCENES[d.scene] ? d : null; } catch { return null; } }
const meta = { get() { try { return JSON.parse(localStorage.getItem('mada-meta') || '{}'); } catch { return {}; } }, set(o) { try { localStorage.setItem('mada-meta', JSON.stringify({ ...this.get(), ...o })); } catch { } } };

/* ---- 計測 ----  GA4 に 3つだけ 送る（タグが ない環境では なにもしない）。入力された名前は 送らない。
   S.sent = この冒険で もう送ったもの。つづきからでも、まき戻しても、2度は 送らない */
const track = (name, o = {}) => { if (!TEST && typeof window.gtag === 'function') window.gtag('event', name, o); };
function once(key, name, o) { if (S.sent.includes(key)) return; S.sent.push(key); track(name, o); }
const reach = stage => once(stage, 'stage_reach', { stage });

/* to = どこまで もどすか / last = もどった先の文 */
async function gameOver(to = 'この ターンの はじめ', last = `${S.name}の ばん。`) {
  B.pose = 3; hideBal(); hush(.5); ctl.replaceChildren(); ctlOn(false); await sleep(350); await coverIn(700); Pochi.mood = 'worry'; if (!S.falls) await say('ポチ「……おしちゃったね。」'); await say(S.falls ? 'ポチ「だいじょうぶ。\nもどすよ。」' : `ポチ「だいじょうぶ。\n${to}まで\nもどすよ。」`);
  await rewindFx([`${S.name}は ちからつきた……`, last]); Pochi.mood = 'ok'; sheet.replaceChildren();
}
const SCENES = {
  prologue: async () => {
    if (await prologue() !== 'secret') { await pochiIntro(); return 'tutorial'; }
    hush(.5); await say('オシマイ「おまえ……\nさいしょから しって\nいたのか。」'); Pochi.classic = false; Pochi.mood = 'ouch'; game.classList.add('awake'); await say('ポチ「えっ！？\nもう おわり！？」'); Pochi.mood = 'joy'; await say('ポチ「……そっか。 きみは\n▼の まえで たちどまれる\nひと なんだね。」'); Pochi.mood = 'ok';
    game.classList.remove('classic', 'awake'); S.battle = false; S.inkMax = 3; F = null; drawPlate(); buildPocket(); fit(); return 'ending';
  },
  tutorial: async () => { await tutorial(); await coverIn(350); return 'village'; },
  village: async () => { await village(); return 'field'; },
  field: async () => { await field(); return 'hall'; },
  hall: async () => { await hall(); return 'boss'; },
  boss: async () => { await finalBattle(); await tug(); await erase(); return 'ending'; },
  ending: async () => { await ending(); return null; },
  clear: async () => { await result(); return null; },
};
async function run(sc) { clock0 = performance.now(); if (sc !== 'prologue' && sc !== 'tutorial') showPocket(true); while (sc) sc = await SCENES[sc](); }

/* ---- タイトル ---- */
function clean() { safe = null; St.lift = 0; document.querySelectorAll('.over').forEach(e => e.remove()); hideBal(); unselect(); F = null; cur = null; St.parts = []; St.pops = []; St.cover = 0; St.inv = 0; B.foe = null; Mp.free = false; Pochi.mirror = null; win.classList.remove('page'); win.style.transform = ''; ctl.replaceChildren(); ctlOn(false); sheet.replaceChildren(); $('#plate').hidden = true; $('#hand')?.remove(); penSvg.replaceChildren(); setNext(false); maruQ.length = 0; }
/* 題字を置く（画面の向きが かわっても 置きなおす）。紙とマスは 舞台の粒、字は「16ドットの整数倍」で いちばん近い大きさ */
function layTitle() {
  const sl = $('#title .slip'); if (!sl) return; const { css } = St, d = devicePixelRatio || 1, k = Math.round(css * d), cell = clamp(Math.min(innerWidth * .132, innerHeight * .086), 42, 66), p = Math.max(1, Math.round(cell * .86 * d / 16)), c = Math.round(16 * p / .86 / k), id = [c, k, p, d].join(); if (sl._id === id) return; const again = sl._id; sl._id = id;
  const g = logoPic(c, k, p), b = sl.querySelector('button'), px = v => v * k / d + 'px', w = Math.floor(c * .41) * 2 - 1, f = pochiMini(w), m = Pochi.mirror = mkc(w, f.height); m.face = f; m.style.width = px(m.width); b.replaceChildren(m);
  sl.querySelector(':scope>canvas')?.remove(); g.cv.style.width = g.cv.width / d + 'px'; sl.prepend(g.cv); sl.parentNode.style.setProperty('--lw', g.cv.width / d + 'px'); b.style.cssText = `left:${px(g.x)};top:${px(g.y)};width:${px(c)};height:${px(c)}`; penClear('title'); if (again) setTimeout(() => { if (b.isConnected && !b.disabled) penCircle(b, 'title'); }, 60);
}
async function title() {
  clean(); const m = meta.get(), sv = load(); S = fresh(); St.mode = 'title'; setMode('full'); area('black'); edge('#2a4fc4', '#4fa85e'); fit(); Pochi.classic = false; Pochi.hollow = false; Pochi.fill = 1; Pochi.plain = !m.cleared; Pochi.mood = 'ok'; play('title');
  const o = mk('div', 'over', game); o.id = 'title'; const slip = mk('div', 'slip', o), btn = mk('button', '', slip); btn.setAttribute('aria-label', '▼ はじめる'); layTitle();
  const foot = mk('div', 'foot', o), hint = mk('div', 'hint paper', foot); mk('b', 'tri', hint); hint.append('を おすと はじまる'); setTimeout(() => { if (btn.isConnected && !btn.disabled) penCircle(btn, 'title'); }, 700);
  const w = waiter(); btn.onclick = () => { audioOn(); w.done(); }; 
  const key = e => { if (/^(Enter| |z)$/i.test(e.key) && e.target.tagName !== 'INPUT' && e.target.tagName !== 'BUTTON') btn.click(); }; addEventListener('keydown', key); try { await w.p; } finally { removeEventListener('keydown', key); }
  Sfx.next(); btn.disabled = true; penClear('title');
  if (sv && sv.scene !== 'prologue') {
    hint.remove(); const w2 = waiter(), c = mk('div', 'cmds', foot); for (const [t, v] of [['つづきから', 1], ['はじめから', 0]]) { const b = mk('button', 'key' + (v ? ' red' : ''), c, t); b.onclick = () => { Sfx.ok(); w2.done(v); }; } c.firstChild.focus({ preventScroll: true }); St.lift = Math.max(0, innerHeight - c.getBoundingClientRect().top + 6 - 14 * St.css);
    if (await w2.p) { await leaveTitle(o); St.lift = 0; S = Object.assign(fresh(), sv); if (S.hp < 1) S.hp = maxHp(); Pochi.hollow = !!S.hollow; Pochi.plain = false; buildPocket(); if (sv.scene !== 'clear') { St.cover = 1; } return sv.scene; } c.remove(); St.lift = 0;
  }
  foot.remove(); slip.hidden = true; const card = mk('form', 'card paper nm', o); card.innerHTML = '<p>なまえを かいてください。</p><input id="nm" maxlength="5" autocomplete="off" autocapitalize="off" spellcheck="false" aria-label="なまえ"><p class="err" role="alert" hidden></p><button class="big key red" type="submit">これで はじめる</button>';
  const inp = card.querySelector('input'), er = card.querySelector('.err'); inp.value = m.name || 'ユウ'; const w3 = waiter();
  card.onsubmit = e => { e.preventDefault(); const v = inp.value.trim().replace(/\s/g, ''); const bad = !v ? 'なまえが ないと はじまらない。' : /^(オシマイ|おしまい)$/.test(v) ? 'その なまえは もう つかわれている。' : /^(ポチ|ぽち)$/.test(v) ? '……それ、 ぼくの。' : Object.values(NAME).includes(v) ? 'その なまえは ほかの だれかの ものだ。' : ''; if (bad) { er.hidden = false; er.textContent = bad; Sfx.no(); return; } inp.blur(); scrollTo(0, 0); Sfx.ok(); w3.done([...v].slice(0, 5).join('')); };
  if (matchMedia('(pointer:fine)').matches) inp.select(); const name = await w3.p; meta.set({ name }); track('game_start'); await leaveTitle(o); S.name = name; buildPocket(); St.cover = 1; return 'prologue';
}
const restParts = () => { if (!A.house) { buildSceneRest(); buildMinis(); } };
async function leaveTitle(o) { hush(.5); await coverIn(520); restParts(); o.remove(); Pochi.mirror = null; Pochi.plain = false; game.classList.remove('full'); fit(); }

/* ---- きろく ---- */
async function result() {
  clean(); setMode('full'); area('dawn'); St.mode = 'none'; St.cover = 0; play('end'); meta.set({ cleared: 1, found: [...foundAll()] }); if (TEST) { window.__bot('result'); return; } const o = mk('div', 'over', game); o.id = 'last'; const min = Math.max(1, Math.round(S.time / 60000));
  const b = mk('div', 'paper', o), end = [...FOUND].find(q => q[0] === S.f.end); b.id = 'book'; const h = mk('h1', 'logo', b); h.setAttribute('aria-label', 'まだ▼をおさないで'); h.append(logoWide()); if (end) mk('p', 'end', b, `「${end[1]}」`); mk('p', 'by', b, 'さく　' + S.name);
  const st = mk('div', 'st', b); for (const [v, u, t] of [[min, 'ふん', 'かかった じかん'], [S.presses, 'かい', '▼を おした'], [S.swaps, 'かい', 'いれかえた'], [S.falls, 'かい', 'ちからつきた']]) { const c = mk('div', '', st); mk('b', '', c, Z(v) + u); mk('span', '', c, t); } records(b);
  const w = waiter(), bt = mk('div', 'btns', b), q = mk('button', 'big key red', bt, 'もういちど さいしょから'); q.onclick = () => { Sfx.ok(); w.done(); }; o.scrollTop = 0; await w.p; try { localStorage.removeItem(KEY); } catch { } o.remove();
}
/* 見つけたものの 一覧。まだのものは、いちど おわりまで いったら ヒントを 出す */
function records(par) {
  const all = foundAll(), hint = meta.get().cleared;
  for (const [name, list, cls] of [['はなまる', FOUND, ''], ['よりみち', SIDE, 'side']]) {
    const sec = mk('section', '', par), h2 = mk('h2', '', sec, name), n = list.filter(q => all.has(q[0])).length, tr = mk('div', 'track', sec), ul = mk('ul', cls, sec), rest = list.length - n; mk('span', '', h2, `${Z(n)}／${Z(list.length)}`); tr.setAttribute('aria-hidden', 'true');
    for (const [id, t, d, h] of list) { const ok = all.has(id); mk('i', '', tr).style.backgroundImage = `var(--i-${ok ? cls ? 'niju1' : 'hana1' : 'no1'})`; if (ok || hint) { const li = mk('li', ok ? 'ok' : 'no', ul); mk('b', '', li, ok ? t.replace('ユウ', S.name) : '？？？'); const c = (ok ? d : h).replace(/」(?=[ぁ-ん])/g, '」\u2060'); mk('small', c[0] === '「' ? 'br' : '', li, c); } }
    if (rest && !hint) mk('li', 'more', ul, `あと ${Z(rest)}こ`);
  }
}
function openRecords() {
  const o = mk('div', 'over', game); o.id = 'last'; o.style.zIndex = 51; const b = mk('div', 'paper', o); b.id = 'book'; mk('h1', 'tab', b, 'みつけた こと'); records(b); if (!meta.get().cleared) mk('p', 'tip', b, 'さいごまで あそぶと、\nのこりの ヒントが みられる。');
  const x = mk('button', 'big key', mk('div', 'btns', b), 'とじる'); x.onclick = () => { Sfx.ok(); o.remove(); $('#menu .big')?.focus({ preventScroll: true }); }; o.onclick = e => { if (e.target === o) x.click(); }; x.focus({ preventScroll: true }); o.scrollTop = 0;
}
/* ---- メニュー ---- */
$('#menub').onclick = () => {
  if ($('#menu')) return; Sfx.ok(); const o = mk('div', 'over', game); o.id = 'menu'; o.style.zIndex = 50; const c = mk('div', 'card paper', o), close = () => o.remove(); o.onclick = e => { if (e.target === o) close(); };
  const row = (ic, t, fn, cls = '') => { const b = mk('button', 'big key' + cls, c); if (ic) mk('i', 'i ' + ic, b); mk('span', '', b, t); b.onclick = fn; return b; }; mk('h1', '', c, 'メニュー');
  const got = mk('div', 'got', c), all = foundAll(); for (const [n, l, k] of [['はなまる', FOUND, 'hana1'], ['よりみち', SIDE, 'niju1']]) { const d = mk('div', '', got); mk('i', '', d).style.backgroundImage = `var(--i-${k})`; mk('b', '', d, n); mk('span', '', d, `${Z(l.filter(q => all.has(q[0])).length)}／${Z(l.length)}`); }
  row('book', 'みつけた こと', () => { Sfx.ok(); openRecords(); }); const s = row('snd1', '', () => { setSound(!Snd.on); lab(); Sfx.ok(); }), lab = () => { s.firstChild.className = 'i ' + (Snd.on ? 'snd1' : 'snd0'); s.lastChild.textContent = Snd.on ? 'おと：あり' : 'おと：なし'; }; lab();
  row('door', 'タイトルへ', () => { save(); close(); abortAll(); }); row('', 'とじる', close, ' red').focus({ preventScroll: true });
};
/* ---- キーボード ---- */
const KD = { ArrowUp: 'u', ArrowDown: 'd', ArrowLeft: 'l', ArrowRight: 'r', w: 'u', s: 'd', a: 'l', d: 'r' };
addEventListener('keydown', e => {
  if (e.target.tagName === 'INPUT') return; audioOn(); if (e.key === 'Escape') { if ($('#menu') && $('#last')) $('#last').remove(); else if ($('#menu')) $('#menu').remove(); else if (sel) unselect(); else if (!game.classList.contains('full')) $('#menub').click(); return; } if ($('#menu') || $('#title') || $('#last')) return;
  const k = KD[e.key], okk = /^(Enter| |z)$/i.test(e.key); if (St.mode === 'map' && Mp.free) { if (k) { Mp.held = k; e.preventDefault(); } else if (okk && !e.repeat) { mapAct(); e.preventDefault(); } return; }
  if (k) { const list = ctl.querySelector('.cmds') ? [...ctl.querySelectorAll('.cmds button')] : [...sheet.querySelectorAll('.w'), ...(pocketOn() ? pocketEl.querySelectorAll('.w') : []), nextB].filter(b => !b.disabled); if (!list.length) return; e.preventDefault(); game.classList.add('nav'); let i = list.indexOf(document.activeElement); const two = ctl.querySelector('.cmds') && list.length > 2; i = i < 0 ? 0 : (i + (two ? (k === 'u' ? -2 : k === 'd' ? 2 : k === 'l' ? -1 : 1) : (k === 'l' || k === 'u') ? -1 : 1) + list.length) % list.length; list[i].focus({ preventScroll: true }); return; }
  if (okk) { if (cur?.typing) { finishTyping(); e.preventDefault(); return; } if (cur?.note) { cur.w?.done(); e.preventDefault(); return; } if (document.activeElement?.tagName !== 'BUTTON' && nextB.classList.contains('on')) { e.preventDefault(); if (!e.repeat) pressNext(); } else if (/^z$/i.test(e.key)) { e.preventDefault(); if (!e.repeat) document.activeElement?.click?.(); } }
});
addEventListener('keyup', e => { if (KD[e.key] && Mp.held === KD[e.key]) Mp.held = null; });
addEventListener('pointerdown', () => { audioOn(); game.classList.remove('nav'); }, { capture: true }); addEventListener('blur', () => { Mp.held = null; });
document.addEventListener('visibilitychange', () => { if (document.hidden) { save(); Snd.ctx?.suspend?.(); } else { clock0 = performance.now(); Snd.ctx?.resume?.(); } });

/* ---- 起動 ---- */
function fitAll() { const w = innerWidth, h = innerHeight; game.classList.toggle('wide', w > h * 1.15 && w > 640); game.classList.toggle('land', w > h * 1.1); fit(); }
const fitSoon = () => fit();
(async () => {
  try { Snd.on = localStorage.getItem('mada-snd') !== '0'; } catch { }
  try { await Promise.race([document.fonts.load('16px Dot', 'まだ'), new Promise(r => setTimeout(r, 2500))]); } catch { }
  buildMapSprites(); buildSceneFirst(); if (TEST) restParts(); buildPocket(); new ResizeObserver(fitAll).observe(game); new ResizeObserver(() => fit()).observe(stageEl); fitAll(); requestAnimationFrame(frame);
  if (!TEST) { const b = () => { if (!A.house) restParts(); else if (!bakeStep()) return; setTimeout(b, 16); }; setTimeout(b, 90); }
  if (TEST) { window.__go = async (sc, patch) => { S = Object.assign(fresh(), patch || {}); buildPocket(); await run(sc || 'prologue'); return S; }; window.__G = { get S() { return S; }, get F() { return F; }, B, Pk, swap, pressNext, holders, same, fire, Mp, FOUND, SIDE, G, arrange, parse }; window.__ready = 1; return; }
  for (; ;) { try { const sc = await title(); await run(sc); } catch (e) { if (e !== ABORT) { console.error(e); await new Promise(r => setTimeout(r, 1500)); } } }
})();
