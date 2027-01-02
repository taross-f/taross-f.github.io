/* ============================================================
   rules : 状態・言葉の効果・戦闘
   文のとおりに世界が動く。だれに(name) いくつ(num) なに(eff) を解釈するだけで、
   個別の「正解」は持たない（ボスの一部の演出をのぞく）
   ============================================================ */
const fresh = () => ({ v: 1, name: 'ユウ', lv: 1, exp: 0, hp: 20, gold: 0, wpn: 0, ink: 3, inkMax: 3, battle: false, pocket: { name: 'dareka', num: 0, eff: 'any' }, found: [], sent: [], follow: false, scene: '', time: 0, presses: 0, swaps: 0, falls: 0, pages: 0, hollow: false, f: { age: 82, flowers: 1, pop: 5, gate: false, chest: false, sleepy: '', oshiHp: 30000, castle: 300, far: {}, talked: {} } });
let S = fresh();
/* 乱数はシード固定可（検証用） */
let seed = (window.__TEST__?.seed ?? Date.now()) >>> 0 || 1; const rnd = () => { seed ^= seed << 13; seed >>>= 0; seed ^= seed >>> 17; seed ^= seed << 5; seed >>>= 0; return seed / 4294967296; };
const need = lv => 5 * lv * (lv - 1), lvOf = exp => Math.floor((1 + Math.sqrt(1 + 4 * exp / 5)) / 2);
const cap = n => clamp(Math.round(n), 0, 99999999);
const upd = () => { drawStatus(); drawPlate(); drawInk(); };

/* ---- 敵の札 ---- */
let F = null;
function drawPlate() {
  const p = $('#plate'); if (!F || F.hide) { p.hidden = true; return; } p.hidden = false; const u = clamp(F.hp / F.max * 100, 0, 100);
  if (!p.firstChild) p.innerHTML = '<div class="row"><span></span><span></span></div><div class="bar"><i></i></div><div class="pips"></div>'; const [a, b] = p.querySelectorAll('.row span'); a.textContent = nameOf(F.id); b.textContent = F.hp; p.querySelector('.bar i').style.width = u + '%';
  const q = p.querySelector('.pips'); q.replaceChildren('インク'); q.style.display = F.pips === undefined ? 'none' : ''; for (let i = 0; i < (F.pipMax || 0); i++) { const d = mk('i', 'drop', q); d.style.background = i < F.pips ? INK : '#d9d3e6'; }
}
function heal(n) { S.hp = Math.min(maxHp(), S.hp + n); }

/* ---- 動き ---- */
const P0 = to => spot(to);
async function lunge(from, to) {
  if (TEST) return;
  if (from === 'hero') { B.pose = 1; await tween(130, u => { B.hx = -5 * u; B.hy = 2 * u; }, eo); B.pose = 2; Sfx.slash(); const tx = to === 'hero' ? 4 : 30; await tween(95, u => { B.hx = lerp(-5, tx, u); B.hy = lerp(2, -13, u); }, eo); if (to !== 'hero' && to === B.foe) { const [x, y] = spot(to); const s = B.slash = { x, y, u: 0, z: 1 }; bg(tween(230, u => { s.u = u; if (u >= 1) B.slash = null; })); await sleep(70); } }
  else if (from === B.foe) { const strike = B.foe === 'shime'; if (strike) B.fpose = 's1'; await tween(150, u => { B.fx = 7 * u; B.fy = -5 * u; }, eo); if (strike) B.fpose = 's2'; Sfx.slash(); const self = to === B.foe; await tween(110, u => { B.fx = lerp(7, self ? 0 : -26, u); B.fy = lerp(-5, self ? 4 : 13, u); }, t => t * t); }
  else if (from !== 'dareka') { const im = spriteOf(from); const [x, y] = spot(to); B.cam = { im, x: -40, y: St.H - 44 }; Sfx.poof(); await tween(330, u => { B.cam.x = lerp(-40, x - im.width, u); B.cam.y = lerp(St.H - 44, y - im.height, u) - Math.sin(u * Math.PI) * 14; }, eio); }
  else { Sfx.slash(); await sleep(160); }
}
async function unlunge() { if (TEST) return; const a = [B.hx, B.hy, B.fx, B.fy], c = B.cam ? [B.cam.x, B.cam.y] : null; await tween(170, u => { B.hx = a[0] * (1 - u); B.hy = a[1] * (1 - u); B.fx = a[2] * (1 - u); B.fy = a[3] * (1 - u); if (c) { B.cam.x = lerp(c[0], -50, u); B.cam.y = c[1] - Math.sin(u * Math.PI) * 10; } }, eo); if (S.hp > 0) B.pose = 0; B.fpose = B.zzz ? 'sad' : null; B.cam = null; }
function spriteOf(id) { return { osa: osaSprite(), hana: SP.hana, tama: SP.tama, baba: SP.baba, shop: SP.shop, mon: SP.mon, moji: SP.mojiS, botsu: SP.botsuS, shime: SP.shimeS, oshi: SP.oshiS, log: SP.book }[id] || SP.vill[3]; }
async function impact(to, n, big) {
  if (TEST) return; const [x, y] = spot(to);
  if (big) { buzz(70); St.inv = calm ? 0 : 1; Sfx.boom(); St.shake = calm ? 0 : 9; await sleep(150); St.inv = 0; St.shake = calm ? 0 : 7; puff(x, y, 46, ['#ee3b24', '#ffc83a', '#fffefa', INK], { v: 3.4, l: 50, s: 3 }); pop(x, y, n, '#ffe14a', true); }
  else { buzz(to === 'hero' ? 35 : 18); to === 'hero' ? Sfx.hurt() : Sfx.hit(); St.shake = calm ? 0 : Math.min(5, 1.6 + Math.log10(n + 1) * 1.5); puff(x, y, 9 + Math.min(16, n / 3), to === 'hero' ? ['#ee3b24', '#ff9a80'] : [INK, '#5f44a0', '#c9aef7'], { v: 1.9 }); pop(x, y - (n >= 100 ? 0 : 10), n, to === 'hero' ? '#ff8a70' : n >= 100 ? '#ffe14a' : '#fffefa', n >= 100); if (n >= 100) { Sfx.slam(); St.shake = calm ? 0 : 6; } }
  for (let i = 0; i < 2; i++) { if (to === 'hero') B.hf = 2; else B.ff = 1; if (to === B.foe && Film[B.foe].x.hurt) B.fpose = 'hurt'; await sleep(80); if (to === 'hero') B.hf = 0; else B.ff = 0; await sleep(70); } await sleep(big ? 420 : 130);
}
async function sparkle(to, n, e) { if (TEST) return; const [x, y] = spot(to), c = { heal: ['#7dff7a', '#d9ffd0', '#fffefa'], exp: ['#ffe14a', '#fff6c8'], gold: ['#ffc83a', '#fff0a0', '#e8942a'], psn: ['#8a68d8', '#c98aff', '#5b3e96'], ink: ['#ee3b24', '#ff9a80'], any: ['#fffefa', '#c9aef7', '#8be3ff'] }[e]; Sfx[{ heal: 'heal', exp: 'exp', gold: 'coin', psn: 'psn', ink: 'inkup', any: 'poof' }[e]](); puff(x, y + 12, 22, c, { v: .7, vy: e === 'gold' ? -1.4 : -.8, g: e === 'gold' ? .09 : -.012, r: 34, l: 44 }); pop(x, y - 10, (e === 'any' ? '?' : '+' + n), ECOL[e]); await sleep(520); }

/* ---- 効果 ---- */
const FAR = { dmg: 'が ころんだ。', heal: 'が げんきに なった。', exp: 'が かしこく なった。', gold: 'が おかねを ひろった。', psn: 'が おなかを こわした。', ink: 'が まっくろに なった。', any: 'に なにかが おきた。', die: 'が たおれた。', run: 'が はしりだした。', guard: 'が みを まもった。' };
/* 1行に おさまらない ときは 助詞のあとで折る */
const fold = (n, rest) => (n + rest).length > G.cols ? n + rest.replace(' ', '\n') : n + rest;
async function far(x, e, n = 1) {
  B.ghost = null; const cat = x === 'tama' && S.follow, near = !F && Mp.def?.objs.find(o => o.id === x && !o.gone), at = cat ? 'すぐ うしろで' : !near ? 'どこか とおくで' : Math.abs(near.x - Mp.x) + Math.abs(near.y - Mp.y) < 2 ? 'めの まえで' : 'むらの どこかで';
  if (n && x !== 'dareka') S.f.far[x] = e; Sfx.poof();
  if (x === 'oshi' && n) { if (e === 'dmg') S.f.oshiHp = Math.max(3, S.f.oshiHp - n); if (e === 'die') S.f.oshiHp = 3; if (e === 'dmg' || e === 'die') found('sogeki'); }
  if (!cat && !near && e !== 'die' && x !== 'oshi') found('tooku');
  await note(`${at}\n${fold(label(nm(x)), n ? FAR[e] : 'が くしゃみを した。')}`, 1100);
}
async function affect(to, n, e, from) {
  B.ghost = null; n = cap(n); const boss = F?.id === 'oshi';
  if (F && to !== 'hero' && to !== F.id && B.min?.id === to && B.min.n && !B.min.ally) { if (e === 'dmg') { const k = Math.min(B.min.n, Math.max(1, Math.ceil(n / 12))); B.min.n -= k; Sfx.hit(); St.shake = 2; await note(`${label(nm(to))}が\n${Z(k)}たい きえた！`, 700); } else await note(`${label(nm(to))}たちは\nよろこんでいる。`, 800); return; }
  if (!F ? to !== 'hero' : to !== 'hero' && to !== F.id) return far(to, e, n);
  if (to === 'hero') {
    if (e === 'dmg') {
      if (!n) { Sfx.miss(); await note(`${S.name}は\nダメージを うけない！`, 620); }
      else if (F && B.clones > 0) { B.clones--; Sfx.poof(); puff(heroX() + 40, St.H - 30, 16, ['#fffefa', '#c9aef7'], { v: 1.6 }); await note(`${B.cloneSpr ? 'なかま' : 'べつの ' + S.name}が\nみがわりに なった！`, 900); }
      else { S.hp = Math.max(0, S.hp - n); upd(); await impact('hero', n, n >= 1000); if (S.hp <= 0) B.pose = 3; }
    } else if (e === 'heal') { heal(n); upd(); await sparkle('hero', n, e); }
    else if (e === 'exp') { S.exp = Math.min(99999999, S.exp + n); await sparkle('hero', n, e); }
    else if (e === 'gold') { S.gold = Math.min(9999999, S.gold + n); upd(); await sparkle('hero', n, e); }
    else if (e === 'psn') { await sparkle('hero', n, e); if (!n) await note('なんとも ない。', 700); else if (F && !F.over) { S.psn = { n, t: 3 }; await note(`${S.name}は\nどくに おかされた！`, 700); } else { S.hp = Math.max(0, S.hp - n); upd(); await note('おなかが いたい……。', 800); } }
    else if (e === 'ink') { S.ink = Math.min(S.inkMax, S.ink + n); upd(); await sparkle('hero', n, e); }
    else { await sparkle('hero', n, e); await note('なにかが おきた！\n……なにが？', 800); }
    upd(); return;
  }
  const nmF = nameOf(F.id);
  if (e === 'dmg' && !F.undead || e === 'heal' && F.undead) {
    if (!n) { Sfx.miss(); await note(`${nmF}は\nびくとも しない。`, 620); return; }
    F.hp = Math.max(0, F.hp - n); if (e === 'heal') F.blessed = true; upd(); await impact(F.id, n, n >= 1000);
    if (e === 'heal' && F.hp > 0) await note(`かいふくが\n${nmF}に きいている！`, 700);
  } else if (e === 'dmg') { F.nope = (F.nope || 0) + 1; Sfx.miss(); if (!TEST) { const [x, y] = spot(F.id); puff(x, y, 14, ['#fffefa', '#cdd6ec'], { v: 1.4 }); pop(x, y - 10, 0, '#cdd6ec'); } await note(`${nmF}は もう しんでいる！\nダメージは きかない！`, 1300); }
  else if (e === 'heal') { F.hp = Math.min(F.max, F.hp + n); upd(); await sparkle(F.id, n, 'heal'); }
  else if (e === 'exp') { await sparkle(F.id, n, e); if (!F.boss && n >= 60) { await note(`${nmF}は りっぱに\nそだって、 たびだった！`, 1100); F.gone = true; found('sodate'); } else if (boss) { F.skip += 1; await note(`オシマイは\nはじめての けいけんに\nとまどっている。`, 1200); } else { F.up += Math.ceil(n / 4); await note(`${nmF}は\nすこし つよく なった！`, 800); } }
  else if (e === 'gold') { await sparkle(F.id, n, e); if (F.id === 'shime' && n >= 50) { F.skip += 3; F.count += n; await note('シメキリは\nそでのしたを うけとった。\nシメキリが のびた！', 1300); found('nobiru'); found('wairo'); } else if (!F.boss && n >= 30) { await note(`${nmF}は おかねもちに\nなって かえっていった！`, 1100); F.gone = true; found('wairo'); } else await note(boss ? 'オシマイは おかねでは\nうごかない。' : `${nmF}は\nおかねを ながめている。`, 900); }
  else if (e === 'psn') { await sparkle(F.id, n, e); if (n) { F.psn = { n, t: 3 }; await note(`${nmF}は\nどくに おかされた！`, 700); found('moru'); } }
  else if (e === 'ink') { await sparkle(F.id, n, e); if (F.pips !== undefined) F.pips = Math.min(F.pipMax, F.pips + n); await note(`${nmF}は\nまっくろに なった。`, 700); }
  else { await sparkle(F.id, n, e); await note(`${nmF}に\nなにかが おきた！\n……よく わからない。`, 900); }
  upd();
}
const ghostOf = hs => { if (game.classList.contains('classic')) return; B.ghost = hs.B && hs.N && hs.E ? { to: hs.B.word.v, n: hs.N.word.v, e: hs.E.word.v } : null; };
/* 「AのこうげきBにNのE」型の文を出して、そのとおりにする */
async function act(tpl, sl, o = {}) {
  const foeMsg = sl.A !== 'hero' && F && sl.B === 'hero';
  /* いちど たおれた 戦いでは、つぎの こうげきで どこを さわれば いいかを 示す */
  const help = hs => { o.onReady?.(hs); if (TEST || !F?.fell || !foeMsg || sl.E !== 'dmg') return; if (hs.A) { want(hs.A, hs.B); say1('まだ ▼を おさないで！\nきいろを いれかえれば\nはねかえせる！'); } else { want(Pk.name, Pk.num, Pk.eff); say1('まだ ▼を おさないで！\nポケットの どれかと\nいれかえて！'); } };
  const r = await say(tpl, sl, { ink: !o.free, onChange: ghostOf, ...o, onReady: help, onSwap: (a, b, undo) => { o.onSwap?.(a, b, undo); const p = a.kind === 'pocket' ? a : b.kind === 'pocket' ? b : null; if (foeMsg && p?.key === 'num' && p.word.v > (p === a ? b : a).word.v) S._kazu = 1; } });
  if (foeMsg && S._kazu && S.pocket.num > r.N) found('kazu'); S._kazu = 0;
  if (foeMsg && sl.E === 'dmg' && r.B === F.id && r.A === 'hero') found('hane'); if (foeMsg && sl.E === 'dmg' && r.E === 'exp' && r.B === 'hero' && r.N > 0) found('exp');
  if (r.A !== undefined && !o.still) await lunge(r.A, r.B); await affect(r.B, r.N, r.E, r.A); if (!o.still) await unlunge(); return r;
}

/* ---- ちからつきた ---- */
async function fallMsg(who) { /* 返り値: 実際に たおれた者 */
  const hero = who === 'hero', tpl = hero ? '{A}は ちからつきた……' : F.undead ? '{A}は\nじょうぶつした……' : '{A}は ちからつきた！';
  if (hero) { Sfx.die(); B.dark = .45; }
  const r = await say(tpl, { A: who }, { onReady: () => { if (hero && F?.cfg.fallHint && !S.falls) say1('まだだ！ まだ ▼を\nおしていない！'); }, onChange: hs => { B.ghost = null; } }); B.dark = 0; const a = r.A;
  if (hero) {
    if (a === 'hero') return 'hero';
    S.hp = 1; B.pose = 0; upd(); if (a === F.id) { found('omae'); F.hp = 0; return F.id; }
    found('migawari'); await far(a, 'die'); await note(`${S.name}は\nたちあがった！`, 700); return null;
  }
  if (a === F.id) { if (F.undead && F.blessed) found('jobutsu'); return F.id; }
  F.hp = 1; upd(); if (a === 'hero') { S.hp = 0; B.pose = 3; upd(); return fallMsg('hero'); }
  await far(a, 'die'); await note(`${nameOf(F.id)}は\nもちこたえた！`, 700); return null;
}
/* だれか たおれた？ → 'lose' | 'win' | null */
async function judge() {
  for (let i = 0; i < 6; i++) {
    if (F.gone) return 'gone';
    const who = S.hp <= 0 ? 'hero' : F.hp <= 0 ? F.id : null; if (!who) return null;
    if (who === 'oshi') return 'win';
    const d = await fallMsg(who); if (d === 'hero') return 'lose'; if (d === F.id) return 'win';
  }
  return null;
}

/* ---- 戦闘 ---- */
const CMDS = [{ id: 'atk', label: 'たたかう' }, { id: 'pray', label: 'いのる' }, { id: 'guard', label: 'まもる' }, { id: 'run', label: 'にげる' }];
async function heroTurn(cfg) {
  setNext(false); unselect(); cur = null; sheet.replaceChildren();
  inkOn = true; drawInk(); const q = choose(CMDS, { kind: 'battle' }); if (F.gain && F.cfg.fallHint && !S.f.talked.ink) { S.f.talked.ink = 1; say1('ターンが かわると\nインクが １つ もどるよ。', 4200); again(inkEl, 'tell'); }
  const c = await q; F.guard = false;
  if (c === 'atk') {
    const many = B.clones > 0 && (!B.cloneSpr || B.cloneAlly), n = cap(Math.max(1, atkOf() + Math.floor(rnd() * 3) - 1) * (1 + (many ? B.clones : 0))), crit = !cfg.noCrit && rnd() < .09;
    await act(many ? '{A}たちの こうげき！\n{B}に {N}の {E}！' : crit ? '{A}の みごとな\nいちげき！ {B}に\n{N}の {E}！' : '{A}の こうげき！\n{B}に {N}の {E}！', { A: 'hero', B: F.id, N: crit ? n * 3 : n, E: 'dmg' }, cfg.hook?.('atk') || {});
  } else if (c === 'pray') { if (!TEST) B.pose = 4; const r = await say('{A}の いのり！\n{B}に {N}の {E}！', { A: 'hero', B: 'hero', N: 10 + S.lv * 3, E: 'heal' }, { ink: true, onChange: ghostOf, ...(cfg.hook?.('pray') || {}) }); await affect(r.B, r.N, r.E, r.A); B.pose = 0; }
  else if (c === 'guard' && cfg.classic) { await say('{A}は みを まもっている。', { A: 'hero' }); F.guard = true; }
  else if (c === 'guard') { const r = await say('{A}は みを まもっている。\n{B}に {N}の {E}！', { A: 'hero', B: 'hero', N: 2, E: 'ink' }, { ink: true, onChange: ghostOf }); if (r.A === 'hero') F.guard = true; else if (r.A === F.id) { F.skip++; await note(`${nameOf(F.id)}は\nまもりに はいった！`, 700); } else await far(r.A, 'guard'); await affect(r.B, r.N, r.E, r.A); }
  else {
    const r = await say('{A}は にげだした！', { A: 'hero' }, { ink: true, onChange: () => { B.ghost = null; } });
    if (r.A === 'hero') { if (!TEST) { await tween(200, u => B.hx = -24 * u, eo); Sfx.no(); await tween(160, u => B.hx = -24 * (1 - u)); } await note(F.id === 'oshi' ? 'しかし オシマイからは\nにげられない！' : 'しかし まわりこまれた！', 800); }
    else if (r.A === F.id) { if (F.id === 'oshi') await note('しかし オシマイは\nにげて くれない！', 900); else { found('nigero'); if (!TEST) { Sfx.poof(); await tween(360, u => { B.fx = u * St.W * .7; }, t => t * t); } F.gone = true; F.fled = true; } }
    else await far(r.A, 'run');
  }
}
async function promptLine(t) { unselect(); setNext(false); cur = null; drawSheet(t, {}, true); }
async function poisonTick() {
  for (const who of ['hero', F.id]) { const p = who === 'hero' ? S.psn : F.psn; if (!p) continue; if (--p.t <= 0) { if (who === 'hero') S.psn = null; else F.psn = null; } const r = await say('どくが まわる……\n{B}に {N}の {E}！', { B: who, N: p.n, E: F.undead && who === F.id ? 'heal' : 'dmg' }, { ink: true, onChange: ghostOf }); await affect(r.B, r.N, r.E); const j = await judge(); if (j) return j; }
  return null;
}
/* 戦闘の とちゅうで 閉じられたら、戦闘の まえから つづける（main.js の save） */
let safe = null;
async function openBattle(cfg) {
  safe = JSON.stringify(S); S.battle = true; S.psn = null; F = { id: cfg.foe, hp: cfg.hp, max: cfg.max || cfg.hp, undead: cfg.undead, boss: cfg.boss, turn: 0, skip: 0, up: 0, count: cfg.count, cfg, hide: true }; S.ink = S.inkMax;
  if (!cfg.instant) { if (!TEST) { Sfx.enc(); } hush(.2); await coverIn(520, INK); }
  resetB(cfg.bg); area(cfg.area || cfg.bg); if (!TEST) { bake('hero'); bake(cfg.foe); } B.foe = cfg.foe; B.fy = -8; St.mode = TEST ? 'none' : 'battle'; ctl.replaceChildren(); ctlOn(false); $('#area').classList.remove('on'); upd(); sheet.replaceChildren(); fitSoon(); if (cfg.song) play(cfg.song);
  cfg.setup?.(); await coverOut(420); bg(tween(260, u => B.fy = -8 * (1 - u), eo)); F.hide = false; upd();
  await say((cfg.intro || '{A}が あらわれた！').replace('{A}', nameOf(cfg.foe)));
}
/* 負けたら その ターンの あたまへ もどす（言葉は かならず 3つ 手元にあるので 詰まない） */
const FKEEP = ['hp', 'psn', 'skip', 'up', 'count', 'noCount', 'guard', 'lazy', 'bored', 'nope', 'k', 'step', 'react', 'hp0', 'lz', 'blessed'];
function snapTurn() { const f = {}; for (const k of FKEEP) f[k] = F[k]; return JSON.stringify({ S, f, c: B.clones, m: B.min ? [B.min.id, B.min.n] : null }); }
function backTurn(j) {
  const d = JSON.parse(j); backTo(d.S); for (const q of FKEEP) F[q] = d.f[q]; B.clones = d.c; B.min = d.m ? { id: d.m[0], n: d.m[1], spr: spriteOf(d.m[0]) } : null;
  S.ink = S.inkMax; S.battle = true; B.dark = 0; upd();
}
/* S を まえの すがたに もどす。台本が S.f を つかんだままなので、入れものは かえずに 中身だけ もどす */
function backTo(s) {
  const f = S.f, { talked, t1, t2, t3 } = f, { presses, swaps, falls, found: got, time, pages } = S;
  for (const k in f) delete f[k]; Object.assign(f, s.f, { talked, t1, t2, t3 }); Object.assign(S, s, { f, presses, swaps, falls: falls + 1, found: got, time, pages });
  S.hp = maxHp(); S.psn = null; B.pose = 0; buildPocket(); upd(); if (S.falls >= 7) found('nana');
}
async function battle(cfg) {
  await openBattle(cfg); let res = null; F.k = F.step = F.react = F.lz = 0; if (cfg.boss) F.boss = true;
  if (cfg.afterIntro) await cfg.afterIntro();
  const turn = async () => {
    if (cfg.start) { await cfg.start(); const r = await judge(); if (r) return r; }
    if (!(cfg.foeFirst && F.turn === 1)) { await heroTurn(cfg); const r = await judge(); if (r) return r; }
    if (F.skip > 0) { F.skip--; await note(cfg.idle?.() || `${nameOf(F.id)}は\nようすを みている。`, 900); await cfg.after?.(); } else await cfg.act();
    return await judge() || await poisonTick();
  };
  while (!res) {
    F.turn++; if (F.turn > 1) { F.gain = S.ink < S.inkMax; S.ink = Math.min(S.inkMax, S.ink + 1); upd(); } if (F.turn > 80) { F.gone = true; res = 'gone'; break; }
    for (const sn = snapTurn(); ;) { res = await turn(); if (res !== 'lose' || cfg.raw) break; await gameOver(); F.fell = 1; backTurn(sn); if (cfg.song) play(cfg.song); await coverOut(420); }
  }
  hideBal(); B.ghost = null; if (TEST) window.__turns?.(cfg.foe, F.turn, res); if (cfg.keep) return res;
  hush(.15); if (!F.fled && !TEST) { const im = Film[B.foe].fr[0], [x, y] = spot(B.foe); Sfx.poof(); puff(x, y, 22, ['#fffefa', '#ffe14a', '#ee3b24'], { ch: [...nameOf(F.id)], v: 2, vy: -1.2, g: .02, l: 62, r: 20 }); await tween(620, u => B.diss = u); } B.foe = null; B.diss = 0; F.hide = true; drawPlate();
  if (res === 'win' && cfg.reward) { play('win'); await spoils(cfg.reward); } else await levelCheck();
  S.battle = false; S.psn = null; F = null; safe = null; upd(); return res;
}
async function spoils([e, g]) {
  F.over = true;
  const r = await say('{N}の {E}と\n{M}の {G}を\nてにいれた！', { N: e, E: 'exp', M: g, G: 'gold' }, { onReady: F.cfg.spoilHint });
  await affect('hero', r.N, r.E); await affect('hero', r.M, r.G); if (S.hp <= 0) { S.hp = 1; B.pose = 0; upd(); } await levelCheck();
}
async function levelCheck() {
  const to = lvOf(S.exp); if (to <= S.lv) return; Sfx.level();
  const r = await say('{A}は レベルが\n{N}に あがった！', { A: 'hero', N: to }, { onReady: () => { if (S.pocket.num > to && !S.found.includes('tobikyu')) say1('レベルも……ただの\nすうじ、 だよね？'); } });
  if (r.A !== 'hero') { await far(r.A, 'exp'); return; }
  const old = S.lv; S.lv = r.N; S.exp = Math.max(S.exp, need(r.N)); if (r.N > to) found('tobikyu'); if (r.N < old) found('sagaru'); S.hp = maxHp(); upd(); if (!TEST) { Sfx.level(); puff(heroX(), St.H - 30, 40, ['#ffe14a', '#fffefa', '#ee3b24'], { vy: -2, g: .02, r: 40, l: 50 }); }
  await note(r.N > old ? `さいだいHPは ${Z(maxHp())}！\nちからは ${Z(atkOf())}！` : r.N === old ? 'なにも かわらなかった。' : '……さがっている！', 1200);
}
