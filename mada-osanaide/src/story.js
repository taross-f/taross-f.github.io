/* ============================================================
   story : 台本。村・野道・城・おしまい
   ============================================================ */
const lines = async (...a) => { for (const l of a) await say(l); };
const want = (...hs) => { if (!TEST) hs.forEach(h => h?.tile.classList.add('want')); };
const unwant = () => document.querySelectorAll('.want').forEach(t => t.classList.remove('want'));
const later = (ms, fn, c = cur) => { if (!TEST) setTimeout(() => { if (cur === c && c) fn(); }, ms); };
const setClass = (c, on) => { game.classList.toggle(c, on); fit(); };
const ATK = '{A}の こうげき！\n{B}に {N}の {E}！';
const half = n => F?.guard ? Math.ceil(n / 2) : n;

/* ---- 0. ふつうのRPG（のふり）---- */
async function prologue() {
  S.scene = 'prologue'; S.lv = 42; S.exp = need(42); S.hp = maxHp(); S.gold = 9800; S.inkMax = 99; setMode('classic'); Pochi.classic = true; Pochi.hollow = false; showPocket(false); fit(); let hits = 0;
  const res = await battle({
    foe: 'oshi', hp: 30000, bg: 'throne', area: 'black', song: 'boss', instant: true, raw: true, keep: true, classic: true, noCrit: true, intro: 'まおう オシマイが\nあらわれた！',
    act: async () => { const r = await act(ATK, { A: 'oshi', B: 'hero', N: half(9999), E: 'dmg' }); if (r.B === 'oshi' && F.hp > 0) await say(['オシマイ「……なに？」', 'オシマイ「おまえ……\nまさか しっているのか。」'][Math.min(1, hits++)]); },
  });
  if (res === 'win') { found('hajime'); return 'secret'; }
  B.still = true; await say('せかいは\n{A}に なった。', { A: 'oshiH' }, { onReady: () => hush(1.6) }); return 'lose';
}
async function rewindFx(list) {
  hideBal(); setNext(false); if (TEST) return; let d = 190; for (const l of list) { drawSheet(l, {}, true); Sfx.page(); win.animate([{ transform: 'translateX(9px) rotate(.5deg)' }, { transform: 'none' }], { duration: 110 }); await sleep(d); d = Math.max(55, d * .8); }
}
async function pochiIntro() {
  await coverIn(500); F = null; drawPlate(); setClass('alone', true); St.mode = 'none'; sheet.replaceChildren(); await sleep(900);
  if (!TEST) { const t = setInterval(() => { if (!nextB.classList.contains('on')) return clearInterval(t); Sfx.blink(); }, 1000); }
  await say(''); Pochi.classic = false; Pochi.mood = 'ouch'; game.classList.add('awake'); Sfx.no(); nextB.classList.add('lock');
  await say('ポチ「いたっ。」'); Pochi.mood = 'worry'; await say('ポチ「……いま、\nおしたよね。」'); Pochi.mood = 'ok';
  await lines('ポチ「ぼくは ポチ。\nメッセージの おわりで\nチカチカ してる ▼だよ。」', 'ポチ「みんな ぼくを おして\nつぎへ つぎへ いっちゃう。\nよみもしないで。」', 'ポチ「でもね。\n▼を おすまでは、 まだ\nなにも おきてないんだ。」');
  await say('ポチ「『ちからつきた』って\nでていても、 おさなければ\n……まだ、 たおれてない。」'); Pochi.mood = 'joy'; await say('ポチ「ページを めくって\nぜんぶ もどすね。\nこんどは、 よく みて。」'); Pochi.mood = 'ok';
  await rewindFx(['せかいは おしまいに なった。', `${S.name}は ちからつきた……`, `オシマイの こうげき！\n${S.name}に ９９９９の ダメージ！`, `${S.name}の こうげき！\nオシマイに ８６の ダメージ！`, 'まおう オシマイが\nあらわれた！', 'しろの とびらが ひらいた。', 'レベルが ４２に あがった！', 'もりを ぬけた。', 'むらを でた。', 'ものがたりが はじまる。']);
  const k = S; S = fresh(); Object.assign(S, { name: k.name, presses: k.presses, swaps: k.swaps, found: k.found, time: k.time, pages: k.pages }); buildPocket();
  if (!TEST) { Sfx.flip(); await tween(150, u => win.style.transform = `perspective(700px) rotateX(${u * 90}deg)`, t => t * t); }
  game.classList.remove('classic', 'alone', 'awake'); area('meadow'); sheet.replaceChildren(); fit(); S.scene = 'tutorial'; safe = null; reach('tutorial'); save(); if (!TEST) { await tween(260, u => win.style.transform = `perspective(700px) rotateX(${(1 - u) * -90}deg)`, back); win.style.transform = ''; }
}

/* ---- 1. もじもじ ---- */
async function tutorial() {
  let acts = 0; S.hp = maxHp(); S.pocket = fresh().pocket; buildPocket(); showPocket(false); upd();
  const res = await battle({
    foe: 'moji', hp: 19, bg: 'meadow', song: 'battle', foeFirst: true, noCrit: true, instant: true, reward: [4, 8], fallHint: true, intro: 'もじもじが あらわれた！',
    hook: k => k === 'atk' ? { onReady: hs => { if (S.pocket.num > hs.N.word.v && acts > 1) { say1(`ポケットの ${Z(S.pocket.num)}を\nつかうなら、 いま！`); want(hs.N, Pk.num); } } } : {},
    act: async () => {
      acts++;
      if (acts === 1) await act(ATK, { A: 'moji', B: 'hero', N: 6, E: 'dmg' }, {
        free: true, lock: c => { if (c.hs.B.word.v !== 'hero') return false; say1('まだ ▼を おさないで！'); return true; },
        onReady: hs => { say1('まだ ▼を おさないで！'); want(hs.A, hs.B); later(1700, () => { if (!sel) say1('きいろい ことばを\nおしてみて。'); }); }, onPick: () => say1('もう ひとつの きいろも\nおしてみて。'), veto: (a, b) => a.word.t !== 'name', onSwap: (a, b) => { unwant(); if (cur.hs.B.word.v !== 'hero') say1('ほら、 いまなら ▼を\nおしても だいじょうぶ。'); else say1('あっ、 もどしちゃった。'); },
      });
      else if (acts === 2) await act('{A}の たいあたり！\n{B}に {N}の {E}！', { A: 'moji', B: 'hero', N: 9, E: 'dmg' }, {
        lock: c => { if (c.hs.B.word.v !== 'hero' || c.hs.N.word.v !== 9 || c.hs.E.word.v !== 'dmg') return false; say1('まだ ▼を おさないで！\n９を ０と いれかえて。'); return true; },
        onReady: hs => { showPocket(true); Sfx.maru(); say1('これは きみの ポケット。\nみずいろの ９を、 ０と\nいれかえて みて。'); want(hs.N, Pk.num); }, onSwap: (a, b) => { unwant(); if (S.pocket.num === 9) { say1(`９は もらっちゃおう。\nインクが １つ へったね。\nあと ${Z(S.ink)}かい いれかえられる。`); again(inkEl, 'tell'); } },
      });
      else if (acts % 4 === 3) await note('もじもじは\nもじもじ している。');
      else await act(ATK, { A: 'moji', B: 'hero', N: half(acts & 1 ? 9 : 6), E: 'dmg' });
    }, idle: () => 'もじもじは\nもじもじ している。', spoilHint: () => say1('たたかいの あとの\nことばも、 いれかえられるよ。'),
  });
  showPocket(true); return res;
}

/* ---- 2. はじまりの村 ---- */
const mapPuff = (x, y, n = 22, c = ['#fffefa', '#ffe14a', '#c9aef7']) => { Sfx.poof(); puff(x * 16 + 8 - Mp.cx, y * 16 + 4 - Mp.cy, n, c, { v: 1.5, g: 0, l: 30 }); };
const gateOpen = () => S.f.gate || S.f.pop === 0;
async function village() {
  S.scene = 'village'; reach('village'); save(); const D = villageDef(), O = D.objs, f = S.f; const solid0 = D.solid; D.solid = (x, y) => (y === 1 && (x === 6 || x === 7)) ? !gateOpen() : solid0(x, y);
  const zz = id => f.asleep === id, zzz = async id => { await say(`${nameOf(id)}は\nぐっすり ねむっている。`); };
  const N = {
    osa: { x: 3, y: 6, im: osaSprite, talk: talkOsa }, hana: { x: 2, y: 9, im: SP.hana, talk: talkHana }, baba: { x: 9, y: 11, im: SP.baba, talk: talkBaba }, shop: { x: 10, y: 5, im: SP.shop, talk: talkShop }, mon: { x: 5, y: 2, im: SP.mon, talk: talkMon },
  };
  for (const id in N) { const o = N[id], tk = o.talk; O.push(Object.assign(o, { id, bob: 1, sh: 1, talk: () => zz(id) ? zzz(id) : tk() })); }
  let lid = false; /* ふたは あいたが、まだ ▼を おしていない */
  const cat = { id: 'tama', x: 9, y: 9, im: SP.tamaS, talk: talkTama, verb: 'なでる', gone: S.follow, tip: 2, sh: 1 };
  O.push(cat, { id: 'pot', x: 10, y: 11, im: SP.pot, talk: talkBaba, verb: 'のむ' }, { id: 'sign', x: 5, y: 12, im: SP.sign, talk: talkSign, verb: 'よむ', tip: 4 }, { id: 'chest', x: 12, y: 10, im: () => f.chest || lid ? SP.chestO : SP.chest, talk: talkChest, verb: 'あける', tip: 4 }, { id: 'izumi', x: 10, y: 8, im: null, talk: talkIzumi, verb: 'のむ', tip: -2 });
  const applyPop = () => { const n = f.pop, order = ['mon', 'hana', 'osa', 'baba', 'shop']; order.forEach((id, i) => N[id].gone = i >= n); D.show.extra = n > 5 ? crowd(Math.min(120, n - 5)) : []; }; applyPop();

  async function setAge(n) { if (n === f.age) return false; f.age = n; mapPuff(N.osa.x, N.osa.y, 34); if (n <= 14) found('waka'); if (n >= 200) found('naga'); if (n > 500) found('ishi'); await sleep(350); return true; }
  async function talkOsa() {
    const a = f.age, t = a <= 3 ? 'むらおさ「ばぶう。\n{N}ちゃい。」' : a <= 14 ? 'むらおさ「ぼく {N}さい！\nあそぼうよ！」' : a <= 45 ? 'むらおさ「{N}さい！\nちからが みなぎるわい！」' : a <= 150 ? 'むらおさ「わしは ことしで\n{N}さいに なる。」' : a <= 500 ? 'むらおさ「{N}さいじゃが\nまだまだ いけるぞい。」' : 'むらおさ「……{N}ねん。\nわれは いしに なった。」';
    const r = await say(t, { N: a }, { onReady: () => { if (!f.talked.osa) say1('すうじだ。 ポケットに\nいれておく？'); f.talked.osa = 1; } }); if (await setAge(r.N)) { const b = r.N; await say(b <= 3 ? 'むらおさ「ばぶー！」' : b <= 14 ? 'むらおさ「わーい！\nからだが かるいぞ！」' : b <= 45 ? 'むらおさ「おお……？\nかみが はえた！」' : b <= 150 ? 'むらおさ「なんじゃ、\nいまのは。」' : b <= 500 ? 'むらおさ「ひげが……\nひげが とまらん！」' : 'むらおさ「…………。」'); return; }
    const q = await say('むらおさ「まおう {A}が\n{N}ねんの ねむりから\nさめたそうじゃ。」', { A: 'oshi', N: 1000 });
    if (q.A !== 'oshi') return say(`むらおさ「はて、 ${nameOf(q.A)}？\nだれの はなしじゃったか。」`);
    if (q.N < 100) { f.sleepy ||= 'short'; found('komori'); return say(`むらおさ「たった ${Z(q.N)}ねん？\nそりゃあ ねむかろうて。」`); }
    if (q.N !== 1000) return say(`むらおさ「${Z(q.N)}ねん……\nよう ねたもんじゃ。」`);
    await say('むらおさ「ものがたりの\nさいごに あらわれて……\nつづきは だれも しらぬ。」');
  }
  async function talkHana() {
    const was = f.flowers, r = await say(was ? 'ハナ「みて！ おはなが\n{N}こ さいたの！」' : 'ハナ「おはな、 {N}こ……。」', { N: was }); if (r.N === was) return; f.flowers = r.N; if (r.N >= 50) found('hana'); if (!r.N) found('nohana');
    if (!TEST) { const a = Math.min(760, was), b = Math.min(760, r.N); const iv = b > a ? setInterval(() => Sfx.pick(), 70) : 0; await tween(clamp(Math.abs(b - a) * 9, 250, 1700), u => D.show.fl = Math.round(lerp(a, b, u)), eio); clearInterval(iv); } D.show.fl = r.N;
    await say(r.N === 0 ? 'ハナ「……おはな、\nきえちゃった。」' : r.N >= 50 ? 'ハナ「わあ……！ むらじゅう\nおはなだらけ！」' : r.N > was ? 'ハナ「ふえた！」' : 'ハナ「へっちゃった……。」');
  }
  async function talkBaba() {
    if (N.baba.gone || zz('baba')) return say('スープが ぐつぐつ\nいっている。'); await say('おばあさん「とくせいの\nスープだよ。 おあがり。」');
    const r = await say('ゴクリ……。\n{B}に {N}の {E}！', { B: 'hero', N: 5, E: 'psn' }, { onReady: () => { if (!f.talked.baba) say1('まだ のみこんでないよ！'); f.talked.baba = 1; } }); if (r.E !== 'psn' || r.B !== 'hero') found('soup'); await affect(r.B, r.N, r.E); await levelCheck();
    if (r.B === 'hero' && S.hp > 0) await say(r.E === 'psn' ? 'おばあさん「くせに なる\nあじだろう？」' : r.E === 'dmg' ? 'おばあさん「あら。\nからすぎたかい？」' : 'おばあさん「いい かおだね。\nおかわりも あるよ。」');
  }
  async function talkShop() {
    if (S.wpn) return say('ぶきや「ペンは けんより\nつよいんだぜ。」'); const r = await say('ぶきや「とがった えんぴつ、\n{N}ゴールドだ！」', { N: 500 });
    if (S.gold < r.N) return say(r.N === 500 ? 'ぶきや「おかねが\nたりないみたいだな。」' : r.N > 500 ? 'ぶきや「もっと\nたりないぞ！」' : 'ぶきや「それでも\nたりないぞ！」'); S.gold -= r.N; S.wpn = 10; if (r.N < 500) found('negiri'); if (r.N > 500) found('tsuri'); upd(); Sfx.coin(); await note('とがった えんぴつを\nかった！\nちからが １０ あがった！', 1300); await say(r.N < 500 ? 'ぶきや「まいど！ ……あれ？\nこんなに やすかったか？」' : r.N > 500 ? 'ぶきや「こんなに もらって\nいいのか？ まいど！」' : 'ぶきや「まいど あり！」');
  }
  async function talkMon() {
    if (gateOpen()) return say('もんばん「きを つけてな！」');
    const r = await say('{A}が とおせんぼ。\n『レベル {N} いじょうの\nものしか とおさん！』', { A: 'mon', N: 10 }, { onReady: () => { if (!f.talked.mon) later(700, () => say1('この すうじも、 まだ\nきまってないよ。')); f.talked.mon = 1; } }); if (r.A === 'mon' && r.N > 10) found('kibi');
    if (r.A !== 'mon') { await say(r.A === 'dareka' || !N[r.A] && r.A !== 'tama' ? 'もんばん「……あれ？ おれは\nなぜ ここに いるんだ？」' : `もんばん「${nameOf(r.A)}が かわって\nくれるのか。 たすかる！」`); found('gate'); }
    else if (S.lv >= r.N) { found(S.lv < 10 ? 'gate' : 'shoumen'); await say('もんばん「うむ。\nとおって よし！」'); }
    else return say(r.N === 10 ? 'もんばん「レベル １０に\nなってから くるんだな。」' : `もんばん「レベル\n${Z(r.N)}だ！\n……いや、 そんなに？」`);
    f.gate = true; Sfx.door(); St.shake = 3; await sleep(300);
  }
  async function talkTama() {
    const r = await say('{A}は\nぐっすり ねむっている。', { A: 'tama' }, { onReady: () => { if (!f.talked.tama) later(500, () => say1('……だれが、 だっけ？')); f.talked.tama = 1; } }); if (r.A === 'tama') return;
    found('neko'); const a = r.A; if (a === 'hero') { found('hirune'); await coverIn(400); S.hp = maxHp(); upd(); Sfx.bell(); await note(`${S.name}は ぐっすり\nねむった。 HPぜんかい！`, 1300); await coverOut(400); }
    else if (a === 'oshi') { f.sleepy = 'cat'; found('komori'); await note('どこか とおくで\nオシマイが ねむった。', 1300); }
    else if (a === 'mon') { f.asleep = 'mon'; f.gate = true; found('gate'); Sfx.door(); await note('もんばんが\nねむってしまった！', 1100); }
    else if (N[a]) { f.asleep = a; await note(`${nameOf(a)}が\nねむってしまった！`, 1100); } else { f.far[a] = 'sleep'; await note(`どこか とおくで\n${nameOf(a)}が ねむった。`, 1100); }
    cat.gone = true; S.follow = true; Mp.trail = [[cat.x, cat.y, 'l']]; Sfx.meow(); await say('タマ「ニャー！」'); await note('タマが ついてくる！', 900);
  }
  async function talkChest() { if (f.chest) return say('からっぽだ。'); lid = true; Sfx.door(); const r = await say('たからばこを あけた！\n{B}に {N}の {E}！', { B: 'hero', N: 12, E: 'gold' }); lid = false; f.chest = true; await affect(r.B, r.N, r.E); ouch(r); await levelCheck(); }
  async function talkIzumi() { const r = await say('いずみの みずを のんだ。\n{B}に {N}の {E}！', { B: 'hero', N: 20, E: 'heal' }); await affect(r.B, r.N, r.E); ouch(r); await levelCheck(); }
  function ouch(r) { if (r.B === 'hero' && r.N && (r.E === 'dmg' || r.E === 'psn')) found('wana'); }
  async function talkSign() {
    const was = f.pop, r = await say('『はじまりの むら\n　じんこう {N}にん』', { N: was }); if (r.N === was) return; f.pop = r.N; Sfx.poof(); St.shake = 3; for (const id in N) if (!N[id].gone) mapPuff(N[id].x, N[id].y, 8); applyPop(); D.show.extra.slice(0, 26).forEach(e => puff(e.x * 16 + 8 - Mp.cx, e.y * 16 + 8 - Mp.cy, 4, ['#fffefa'], { g: 0, l: 24 }));
    if (r.N >= 50) found('machi'); if (r.N === 0) { found('kara'); Pochi.mood = 'worry'; await say('ポチ「……だれも いない。\nもどして あげよう？ ね？」'); Pochi.mood = 'ok'; } else await note(r.N > was ? 'むらが\nにぎやかに なった！' : 'なんにんか\nいなくなった……。', 1000);
  }

  enterMap(D, Mp.back === 'n' ? 6 : 6, 13, 'u'); Mp.back = 0; F = null; showPocket(true); area('village'); upd(); fit(); play('village'); await coverOut(420); bg(areaName('はじまりの むら'));
  if (!f.vin) { f.vin = 1; await say('ポチ「むらだ！ ここでは\nインクなしで、 ひとの\nことばも かえられるよ。」'); await say('ポチ「きにいった ことばは\nポケットに いれていこう。\nめざすは きたの もんだ。」'); }
  for (; ;) {
    await promptLine(f.talked.any ? 'はじまりの むら' : 'タップで あるく。\nひとに さわると はなせる。'); const e = await mapEvent(); if (e.type === 'exit') break; f.talked.any = 1; const was = JSON.stringify(S); await e.o.talk(); hideBal(); if (S.hp < 1) await faint(was, e.o.id); upd(); save();
  }
  hush(.4); await coverIn(420);
}

/* 戦闘の外で たおれた。ここでも ▼を おすまえなら なまえを 入れ替えられる */
const BEFORE = { chest: 'たからばこを みつけた。', izumi: 'いずみの まえに きた。' };
async function faint(was, at) {
  Mp.down = true; Sfx.die(); const r = await say('{A}は ちからつきた……', { A: 'hero' }, { onReady: () => { if (!S.falls) say1('まだだ！ まだ ▼を\nおしていない！'); } });
  if (r.A !== 'hero') { S.hp = 1; upd(); Mp.down = false; found('migawari'); await far(r.A, 'die'); await note(`${S.name}は\nたちあがった！`, 700); return; }
  await gameOver('すこし まえ', BEFORE[at] || 'スープの いい においが する。'); if (at === 'baba' || at === 'pot') found('doku'); backTo(JSON.parse(was)); Mp.down = false; play('village'); await coverOut(420);
}

/* ---- 3. 夕ぐれの野道 ---- */
async function field() {
  S.scene = 'field'; reach('field'); save(); area('field'); const D = fieldDef(), f = S.f; f.castleR ??= -300; D.castle = f.castleR; f.signs ||= {};
  const gh = { id: 'botsu', x: 6, y: 6, ox: 8, im: SP.botsuS, bob: 1, gone: !!f.botsu, sh: 1 }; D.objs.push(gh);
  for (let k = 0; k < 24; k++) { const y = -k * 50; const o = { id: 'sign' + k, x: 5, y, im: SP.sign, verb: 'よむ', tip: 4, k, talk: () => readSign(o) }; Object.defineProperty(o, 'gone', { get: () => y <= D.castle + 1 }); D.objs.push(o); }
  D.watch = (x, y) => { if (!f.botsu && y <= 8) return { type: 'botsu' }; if (!f.botsu) return null; const k = Math.floor((1 - y) / 50); if (y <= 1 && !f.signs[k] && -k * 50 > D.castle + 1 && Math.abs(-k * 50 - y) <= 1) return { type: 'sign', o: D.objs.find(o => o.k === k) }; if (y <= D.castle + 1) return { type: 'castle' }; return null; };
  async function readSign(o) {
    f.signs[o.k] = 1; const left = o.y - D.castle, r = await say('『オシマイの しろまで\n　あと {N}ぽ』', { N: left }, { onReady: () => { if (!f.talked.sign) later(600, () => say1(`${Z(left)}ぽ……。 あるくの？\nほんとうに？`)); f.talked.sign = 1; } }); if (r.N === left) return;
    const to = o.y - Math.max(4, r.N);
    if (r.N < left) {
      found('shiro'); Sfx.rumble(2.6); hush(.3); if (!TEST) {
        const hy = Mp.py * 16 + 4, ty = Math.min(hy, to * 16 - 26), hx = Mp.px * 16 + 8; await tween(700, u => { St.shake = 1 + u * 1.5; Mp.cam = [hx, lerp(hy, ty, eio(u))]; }); const from = Math.max(D.castle, to - 13); Sfx.rumble(1.4);
        await tween(1150, u => { D.castle = lerp(from, to, u); St.shake = 3; if (Math.random() < .8) puff(rnd() * St.W, (D.castle * 16 + 14) - Mp.cy, 3, ['#e0a596', '#c98a86', '#fffefa'], { v: 1.2, g: -.01, l: 26, s: 3 }); }, u => u * u); Sfx.slam(); St.shake = 11; for (let i = 0; i < 9; i++) puff(i / 8 * St.W, (to * 16 + 14) - Mp.cy, 7, ['#e0a596', '#fffefa', '#c98a86'], { v: 2, vy: -.6, g: .03, l: 40, s: 3 });
        await sleep(750); await tween(600, u => { Mp.cam = [hx, lerp(ty, hy, eio(u))]; }); Mp.cam = null;
      }
      D.castle = to; f.castleR = to; await sleep(300); await say(r.N === 0 ? `しろが ${S.name}の\nはなさきに おちてきた！` : 'しろが むこうから\nやってきた！'); play('field'); Pochi.mood = 'joy'; await say('ポチ「あるく ゲームじゃ\nなかったの！？」'); Pochi.mood = 'ok';
    } else { found('tooi'); D.castle = to; f.castleR = to; Sfx.rumble(1); await say('しろは さらに\nとおざかった……。'); Pochi.mood = 'worry'; await say('ポチ「とおくなったよ！？」'); Pochi.mood = 'ok'; }
  }
  enterMap(D, 6, f.botsu ? Math.max(f.fy ?? 4, D.castle + 3) : 13, 'u'); showPocket(true); upd(); fit(); play('field'); /* 城の門の上から再開すると 何も起きないので、3歩てまえに 立たせる */ await coverOut(420); bg(areaName('ゆうぐれの みち'));
  for (; ;) {
    await promptLine('ゆうぐれの みち'); const e = await mapEvent(); f.fy = Mp.y;
    if (e.type === 'botsu') { const w = await botsuBattle(); f.botsu = 1; gh.gone = true; f.fy = Mp.y; area('field'); B.foe = null; St.mode = 'map'; showPocket(true); upd(); fit(); play('field'); await coverOut(400); save(); if (!f.bsaid) { f.bsaid = 1; if (w === 'win') await say('ポチ「……『ありがとう』って\nきこえた きがする。」'); } }
    else if (e.type === 'castle') { if (f.castleR === -300) found('aruku'); save(); await shimeBattle(); break; }
    else await readSign(e.o); save();
  }
}
async function botsuBattle() {
  const w = await battle({
    foe: 'botsu', hp: 26, bg: 'dusk', song: 'battle', undead: true, reward: [14, 20], intro: 'ボツが うらめしそうに\nあらわれた！', noCrit: true,
    act: async () => {
      const k = F.k++ % 3; if (k === 1) return act('{A}の いのり！\n{B}に {N}の {E}！', { A: 'botsu', B: 'hero', N: 13, E: 'heal' }, { still: true, onReady: hs => { if (F.nope) { say1('かいふくを くれた……？\nそれ、 ボツに かえしたら\nどうなるかな。'); want(hs.A, hs.B); } } });
      await act(k ? '{A}の なみだ！\n{B}に {N}の {E}！' : '{A}の うらみごと！\n{B}に {N}の {E}！', { A: 'botsu', B: 'hero', N: half(k ? 8 : 6), E: 'dmg' }, { onReady: () => { if (F.nope && !F.told) { F.told = 1; say1('アンデッドには ダメージが\nきかないんだ。 ……ぎゃくの\nことばなら？'); } } });
    },
    hook: c => ({ onReady: hs => { if (c === 'pray' && S.pocket.name === 'botsu') { say1('いまだ！ いのる あいてを\nボツに！'); want(hs.B, Pk.name); } else if (c === 'atk' && S.pocket.eff === 'heal' && F.nope) { want(hs.E, Pk.eff); say1('『かいふく』を あげてみて。'); } else if (c === 'pray' && S.pocket.eff !== 'heal' && F.nope) say1('『かいふく』の ことば、\nポケットに いれておく？'); } }),
    idle: () => 'ボツは ぼんやり している。',
  });
  return w;
}
/* ---- 4. シメキリ ---- */
async function shimeBattle() {
  const lazy = ['シメキリ「あしたから\nほんき だす……。」', 'シメキリは つくえの うえを\nかたづけはじめた。', 'シメキリ「もう、 こんどで\nいいや……。」'];
  const w = await battle({
    foe: 'shime', hp: 120, bg: 'sunset', song: 'shime', count: 3, reward: [120, 300], intro: 'シメキリが せまってきた！',
    start: async () => {
      if (F.noCount) return; const c = F.count;
      const r = await say('{A}まで\nあと {N}ターン……', { A: 'shime', N: c }, { ink: true, onChange: () => { B.ghost = null; }, onReady: () => { if (F.turn === 1) later(500, () => say1('シメキリって……\nのばせないのかな？')); Sfx.tick(); } });
      if (r.A !== 'shime') { F.noCount = true; F.skip += 2; found('nobiru'); await note('シメキリは じぶんが だれか\nわからなくなった！', 1300); return; }
      F.count = r.N; if (r.N > c) { found('nobiru'); if (r.N >= 10) { F.skip = 3; F.lazy = 1; await note('シメキリが のびた！\nシメキリは だらけはじめた。', 1300); } else await note('シメキリが のびた！', 800); }
      if (F.count <= 0) { Sfx.bell(); found('mania'); await note('シメキリが\nきてしまった！', 1000); S.hp = 0; upd(); St.shake = 6; F.count = 3; } else F.count--;
    },
    act: async () => { const k = ++F.k, n = F.noCount ? 14 : F.count >= 3 ? 12 : F.count === 2 ? 15 : F.count === 1 ? 24 : 36; await act(F.count === 0 && !F.noCount ? '{A}の おいこみ！\n{B}に {N}の {E}！' : k & 1 ? '{A}の さいそく！\n{B}に {N}の {E}！' : '{A}の リマインド！\n{B}に {N}の {E}！', { A: 'shime', B: 'hero', N: half(n), E: 'dmg' }); },
    idle: () => { if (!F.lazy) return 'シメキリは ぼんやり\nしている。'; const l = lazy[F.lz++ % 3]; if (F.skip === 0) F.bored = true; return l; }, after: async () => { if (F.bored && F.hp > 0) { await note('シメキリは\nかえっていった！', 1200); found('kaeru'); F.gone = true; F.fled = true; } },
  });
  { S.inkMax = 4; if (w === 'gone') { S.battle = true; F = { id: 'shime', cfg: {}, hide: true }; await spoils([120, 300]); S.battle = false; F = null; } if (!TEST) Pochi.mood = 'joy'; await say(w === 'gone' ? 'ポチ「シメキリ……\nかえっちゃった。\nゆめ みたい。」' : 'ポチ「シメキリを\nたおした……！\nはじめて みたよ。」'); Pochi.mood = 'ok'; upd(); }
  return w;
}
/* ---- 5. 城 ---- */
async function hall() {
  S.scene = 'hall'; S.battle = false; F = null; reach('castle'); save(); area('hall'); const D = hallDef(), f = S.f; let read = f.read;
  const readBook = async () => { S.hp = maxHp(); S.inkMax = 4; upd(); Sfx.bell(); await say('『たびのきろく』に\nここまでの ことを\nかきとめた。'); save(); if (!read) await say('ポチ「ボスの まえの\nセーブポイントだね。」'); read = f.read = 1; };
  D.objs.push({ id: 'book', x: 5, y: 8, im: SP.book, verb: 'よむ', talk: readBook, sh: 1, tip: 6 }, { id: 'king', x: 4, y: 1, im: SP.oshiM, pass: true, oy: 8, sh: 0 });
  enterMap(D, 4, 10, 'u'); showPocket(true); upd(); fit(); play('hall'); await coverOut(600); if (!f.hin) { f.hin = 1; Pochi.mood = 'worry'; await say('ポチ「……ここだ。\nさっき きみが、 ▼を\nおした ばしょ。」'); Pochi.mood = 'ok'; }
  for (; ;) { await promptLine('おしまいの しろ'); const e = await mapEvent(); if (e.type === 'boss') { if (!read) await readBook(); break; } await e.o.talk(); }
  if (!f.kin) { f.kin = 1; hush(1); await lines('オシマイ「……また\nきたのか。」', 'オシマイ「なんど もどっても\nおなじこと。」', 'オシマイ「おまえたちは\nかならず、 ▼を おす。」'); }
}
/* ---- 6. オシマイ ---- */
async function finalBattle() {
  S.scene = 'boss'; reach('boss'); save(); showPocket(true); S.hp = maxHp(); const f = S.f;
  const V = {
    hit: () => act(ATK, { A: 'oshi', B: 'hero', N: half(9999), E: 'dmg' }, { onReady: () => { if (!f.t1) { f.t1 = 1; later(300, () => say1('あの ときの ９９９９……！\nでも、 いまの きみなら。')); } } }),
    close: async () => { if (!TEST) bg(tween(900, u => B.dark = Math.sin(u * Math.PI) * .5)); await act('ページが とじていく……\n{B}に {N}の {E}！', { B: 'hero', N: half(9999), E: 'dmg' }, { still: true, onReady: hs => { if (!f.t2) { f.t2 = 1; later(500, () => { say1('こんどは てきの なまえが\nない！ ポケットの ことばを\nつかって！'); want(Pk.name, Pk.num, Pk.eff); }); } } }); },
    heal: () => act('{A}は ページを\nもどした。 {B}に\n{N}の {E}！', { A: 'oshi', B: 'oshi', N: 9999, E: 'heal' }, { still: true }),
    call: summon,
  };
  async function summon() {
    const r = await say('{A}は なかまを\nよんだ！ {B}が\n{N}たい あらわれた！', { A: 'oshi', B: 'moji', N: 3 }, { ink: true, onChange: () => { B.ghost = null; }, onReady: () => { if (S.pocket.name === 'hero') later(400, () => say1('ポケットに あるの……\nきみの なまえだよね？')); } }), n = Math.min(9999, r.N), who = r.B; Sfx.enc();
    if (!n) return note('……だれも こなかった。', 1000);
    if (who === 'hero') { B.clones += n; B.cloneSpr = null; B.cloneAlly = true; found('fueta'); St.shake = 4; await note(n >= 50 ? `${S.name}が\n${Z(n)}にんに ふえた！！` : `${S.name}が ふえた！`, 1300); return; }
    if (who === 'oshi') { found('nise'); F.skip += 2; return note('オシマイたちは だれが\nほんものか もめている。', 1400); }
    if (who === 'dareka') return note('しらない ひとが きた。\n……きまずい。', 1200);
    const pal = ['osa', 'hana', 'tama', 'baba', 'shop', 'mon'].includes(who); if (pal) { found('suke'); B.clones += n; B.cloneSpr = spriteOf(who); B.cloneAlly = true; return note(`${nameOf(who)}が\nたすけに きてくれた！`, 1200); }
    B.min = { id: who, n, spr: spriteOf(who) }; if (n >= 50) { F.skip += 2; return note(`${nameOf(who)}だらけで オシマイは\nみうごきが とれない！`, 1500); } await note(`${nameOf(who)}たちが ならんだ！`, 900);
  }
  const res = await battle({
    foe: 'oshi', hp: Math.max(1, f.oshiHp), max: 30000, boss: true, bg: 'throne', song: 'boss', keep: true, noCrit: false, intro: 'まおう オシマイが\nあらわれた！',
    afterIntro: async () => {
      F.boss = true; if (f.oshiHp < 30000) await say('オシマイ「……とおくから\nたたいたのは おまえか。」'); if (S.lv >= 60) await say(`オシマイ「レベル ${Z(S.lv)}？\nどこで そんな ことばを\nひろった。」`);
      if (f.sleepy) { F.skip = 2; B.zzz = true; B.fpose = 'sad'; await say(f.sleepy === 'cat' ? 'オシマイは\nぐっすり ねむっている。' : 'オシマイは ねぶそくで\nうとうと している。'); }
    },
    hook: c => c === 'atk' ? { onReady: hs => { if (S.pocket.num >= 5000 && !f.t3) { f.t3 = 1; later(300, () => { say1(`その ${Z(S.pocket.num)}、\nかえして あげよう。`); want(hs.N, Pk.num); }); } } } : {},
    idle: () => { if (B.zzz) { if (F.skip === 0) { B.zzz = false; B.fpose = null; return 'オシマイ「……はっ。」'; } return 'オシマイは\nすやすや ねむっている。'; } return 'オシマイは うごけない！'; },
    start: async () => { if (F.hp0 !== undefined && F.hp0 - F.hp >= 1000 && F.react < 2) await say([`オシマイ「……ほう。\nたちどまる ことを\nおぼえたか。」`, 'オシマイ「なぜ おさない。\nつぎの ページが\nみたくないのか。」'][F.react++]); F.hp0 = F.hp; },
    act: async () => {
      if (B.min?.n && !B.min.ally) { const m = B.min; await act('{A}たちの こうげき！\n{B}に {N}の {E}！', { A: m.id, B: 'hero', N: half(m.n * 4), E: 'dmg' }); if (S.hp <= 0 || F.hp <= 0) return; }
      const seqv = ['hit', 'close', 'call', 'hit', 'heal', 'close']; let v = seqv[F.step++ % 6]; if (v === 'heal' && F.hp > 29000) v = 'hit'; if (v === 'call' && F.step > 6) v = 'hit'; await V[v]();
    },
  });
  return res;
}
/* 「ちからつきた」の書きあい */
const ARM = 300;
function handEl() { let h = $('#hand'); if (!h) { h = mk('canvas', '', game); h.id = 'hand'; h.width = 74; h.height = 96 + ARM; h.style.width = 74 * Math.min(3, St.css + .3) + 'px'; } return h; }
const handDraw = (h, k) => { const g = h.getContext('2d'); g.clearRect(0, 0, 74, 400); for (let y = 0; y < ARM + 8; y += 8) g.drawImage(A.hand[k], 0, 20, 74, 8, 0, y, 74, 8); g.clearRect(0, ARM + 6, 74, 200); g.drawImage(A.hand[k], 0, 6, 74, 90, 0, ARM + 6, 74, 90); };
async function handGrab(t, fn, sp = 1) {
  if (TEST) { fn(); return; } const h = handEl(), G0 = game.getBoundingClientRect(), r = t.getBoundingClientRect(), z = parseFloat(h.style.width) / 74, x = r.left - G0.left + r.width / 2 - 37 * z, y = r.top - G0.top + r.height / 2 - (84 + ARM) * z; handDraw(h, 0); h.hidden = false;
  await tween(300 / sp, u => h.style.transform = `translate(${x}px,${lerp(-(96 + ARM) * z, y, u)}px)`, eo); handDraw(h, 1); Sfx.slam(); St.shake = 4; await sleep(90 / sp); fn(); await sleep(230 / sp); handDraw(h, 0); await tween(260 / sp, u => h.style.transform = `translate(${x}px,${lerp(y, -(96 + ARM) * z, u)}px)`, t2 => t2 * t2); h.hidden = true;
}
async function tug() {
  const mine = Math.min(S.ink, 3); S.ink = mine; F.hp = 0; F.pipMax = 4; F.pips = mine + 1; B.pose = 0; S.hp = Math.max(1, S.hp); B.min = null; B.zzz = false; B.fpose = null; upd(); let locked = true, sp = 1, gave = false;
  const c = await say('{A}の かち！\n{B}は ちからつきた……', { A: 'hero', B: 'oshi' }, { noNext: true, ink: true, veto: (a, b) => locked || a.kind === 'pocket' || b.kind === 'pocket', onSwap: () => c0.go?.done('swap') }); const c0 = c;
  c.go = null; const bad = () => c.hs.B.word.v === 'hero';
  const steal = async () => { locked = true; setNext(false); hideBal(); unselect(); await handGrab(c.hs.B.tile, () => swap(c.hs.A, c.hs.B, 'boss'), sp); F.pips--; upd(); sp = Math.min(2.1, sp + .35); locked = false; };
  await sleep(500); await steal(); say1('ことばを うごかせるのが\nおまえだけだと おもったか。', 0, true); if (!TEST) Sfx.boom();
  for (; ;) {
    if (bad() && S.ink < 1) {
      locked = true; await sleep(900); Pochi.mood = 'worry'; say1('インクが……もう ない？'); await sleep(1700); say1('……ぼくのを、 つかって。'); await sleep(1500);
      if (!TEST) { nextB.classList.add('on'); Sfx.inkup(); await tween(1100, u => Pochi.fill = 1 - u); inkFly(nextB, null); await sleep(240); } Pochi.fill = 1; Pochi.hollow = S.hollow = true; S.ink = 1; gave = true; upd(); say1('……えへへ。 からっぽ。'); locked = false;
    }
    const go = c.go = waiter(); c.w = go; setNext(true); if (TEST) queueMicrotask(() => window.__bot('tug', c, bad)); const e = await go.p; c.w = null; c.go = null; hideBal();
    if (e === 'swap') { if (!bad() && F.pips > 0) { await sleep(160); await steal(); continue; } if (!bad()) say1(gave ? 'おして！ いまの うちに！' : 'もう あいつに インクは\nない。 いまだ！'); continue; }
    if (bad()) { setNext(false); Sfx.die(); await coverIn(500); await note('……ページが もどった。', 900); await coverOut(400); locked = false; c.M = drawSheet(c.M.tpl, c.hs, true); cur = c; continue; } break;
  }
  setNext(false); unselect(); hideBal(); cur = null; hush(.1); F.hide = true; drawPlate(); if (!TEST) { St.inv = 1; Sfx.boom(); await sleep(120); St.inv = 0; St.shake = 10; const [x, y] = spot('oshi'); puff(x, y, 70, ['#fffefa', '#ee3b24', INK], { v: 3, l: 60, s: 3 }); B.fpose = 'sad'; await tween(1100, u => { B.fy = u * 16; B.diss = u * .42; }); } await sleep(500);
}
/* きろくを消す手 */
async function erase() {
  S.battle = false; upd(); Pochi.mood = 'worry'; let first = true;
  for (; ;) {
    const r = await say('{A}の てが のびる……\n{B}は\nきえてしまいました。', { A: 'oshi', B: 'log' }, { onReady: () => { if (first) Sfx.erase(); later(350, () => say1('だめ！ まだ おさないで！')); } }); first = false;
    if (r.B === 'oshi') break;
    if (r.B === 'log') { await fakeWipe(); found('kieta'); continue; }
    if (r.B === 'hero') { await coverIn(200); await note('……だれが きえたの？', 1000); await note('……ページが もどった。', 900); await coverOut(300); continue; }
    await far(r.B, 'die'); await note('しかし、 てが また\nのびてきた！', 1000);
  }
  /* 本の中へ */
  if (!TEST) { Sfx.flip(); const [x, y] = spot('oshi'), z = B.fy; B.book = { u: 0 }; await tween(500, u => B.book.u = u, back); Sfx.rumble(1.6); for (let i = 0; i < 26; i++) { puff(x + rj(70), y + rj(60), 2, ['#160e2a', '#fffefa'], { v: .4, vy: 1.8, g: .1, l: 30, ch: i % 2 ? [...'おしまい'] : 0 }); B.diss = .42 + i / 26 * .58; B.fy = z + i * 1.4; await sleep(55); } B.foe = null; B.diss = 0; Sfx.slam(); St.shake = 6; await tween(320, u => B.book.u = 1 - u); B.book = null; } B.foe = null; await sleep(500);
  await say('オシマイは\nほんの なかへ\nすいこまれた。'); Pochi.mood = 'ok';
}
async function fakeWipe() {
  if (TEST) return; setNext(false); await coverIn(120); const o = mk('div', 'over', game); o.style.cssText = 'background:#0d0818;color:#fff;display:grid;place-items:center;font-size:19px;text-align:center;z-index:60'; o.textContent = ''; await sleep(1500); o.innerHTML = '<p>はじめる ものがたりが<br>ありません。</p>'; await sleep(2600); o.innerHTML = '<p>………。</p>'; await sleep(1100); o.remove(); await coverOut(250); say1('……なんてね。 びっくりした？\nぼくが おさえてたの。', 3200); await sleep(1500);
}
/* ---- 7. おしまい、のつづき ---- */
function epiLines() {
  const f = S.f, L = [], n = nameOf; if (f.age !== 82) L.push(f.age <= 14 ? `むらおさは ${Z(f.age)}さい。\nまいにち どろだらけで\nあそんでいる。` : f.age > 150 ? `むらおさは ${Z(f.age)}さい。\nきねんさつえいの\nれつが できた。` : `むらおさは ${Z(f.age)}さい。\nこしの ぐあいが よい。`);
  if (f.castleR > -200) L.push('しろは むらの ちかくに\nひっこして、 いまでは\nかんこうちだ。'); if (f.flowers >= 50) L.push('むらは はなで いっぱいだ。\nハナは みつばちに\nなまえを つけている。'); if (f.pop >= 50) L.push(`じんこうは ${Z(f.pop)}にん。\nトイレに ならぶように\nなった。`); if (f.pop === 0) L.push('むらびとたちは ゆうがたに\nぞろぞろ かえってきた。');
  if (S.follow) L.push('タマは まだ おきている。'); const pal = Object.keys(f.far).find(k => ['osa', 'hana', 'baba', 'shop', 'mon', 'moji', 'botsu', 'shime'].includes(k)); if (pal) L.push({ dmg: `${n(pal)}は まだ\nこしを さすっている。`, die: `${n(pal)}は なぜか\nみっかほど ねこんだ。`, gold: `${n(pal)}は なぜか\nおかねもちに なった。`, exp: `${n(pal)}は なぜか\nものしりに なった。`, psn: `${n(pal)}は まだ\nおなかが いたい。`, sleep: `${n(pal)}は まだ\nねむっている。` }[f.far[pal]] || `${n(pal)}は なにかを\nおもいだせずに いる。`);
  return L.slice(0, 4);
}
function epiMap(withOshi) {
  const f = S.f, keep = f.pop; if (f.pop < 5) f.pop = 5; const D = villageDef(); f.pop = keep; f.gate = true; const p = (id, x, y, im, o = {}) => D.objs.push({ id, x, y, im, bob: 1, sh: 1, ...o });
  p('osa', 4, 8, osaSprite); p('hana', withOshi ? 7 : 5, withOshi ? 9 : 9, SP.hana); p('baba', 9, 8, SP.baba); p('shop', 9, 10, SP.shop); p('mon', 4, 10, SP.mon); if (!S.follow) p('tama', 9, 9, SP.tamaS, { bob: 0 }); if (withOshi) { p('oshi', 6, 9, SP.oshiS); enterMap(D, 6, 11, 'u'); } else enterMap(D, 6, 9, 'd'); Mp.cam = [112, 152]; F = null; return D;
}
async function ending() {
  S.scene = 'ending'; S.battle = false; safe = null; save(); await coverIn(900, '#fffefa'); setClass('classic', false); showPocket(true); drawInk(); ctl.replaceChildren(); epiMap(false); area('dawn'); upd(); fit(); play('end'); await coverOut(1100);
  await say('こうして せかいに\nへいわが もどった。'); for (const l of epiLines()) await say(l); await say('そして――'); await lastPage();
}
async function lastPage() {
  await coverIn(600, '#fffefa'); hush(1.2); sheet.replaceChildren(); setNext(false); area('page'); win.classList.add('page'); setClass('lastpage', true); if (!TEST) { St.mode = 'title'; B.last = true; } fit(); await coverOut(900); let tries = 0;
  for (; ;) {
    Pochi.mood = 'ok'; const r = await say('\nこうして {A}は\nいつまでも しあわせに\nくらしました。\n\n>{B}', { A: 'hero', B: 'oshiH' }, {
      onReady: () => { const t0 = tries; later(900, () => { Pochi.mood = 'worry'; say1('……まって。'); }); later(2300, () => say1('まだ ▼を おさないで。')); later(t0 ? 4200 : 6500, () => say1('その さいごの ことば……\nなまえの いろを してる。')); later(t0 ? 8000 : 13000, () => say1('あの ひとは、 ずっと\nそこに いたんだ。')); }, onSwap: () => { hideBal(); later(400, () => { if (cur?.hs.B.word.v !== 'oshiH') { Pochi.mood = 'joy'; say1('……うん。 これなら。'); } }); },
    });
    if (r.B !== 'oshiH') { await coverIn(700, '#fffefa'); B.last = false; win.classList.remove('page'); setClass('lastpage', false); return finale(r.A === 'oshiH' ? 'owari' : 'pocket', r.B); }
    found('oshita', true); tries++; setNext(false); if (!TEST) { Sfx.boom(); const o = mk('div', 'over', game); o.style.cssText = 'background:#0d0818;color:#ffe14a;display:grid;place-items:center;font-size:44px;z-index:60'; o.textContent = 'おしまい'; o.animate([{ clipPath: 'circle(0% at 70% 70%)' }, { clipPath: 'circle(150% at 70% 70%)' }], { duration: 900, easing: 'ease-in' }); await sleep(2400); o.style.color = '#fff'; o.style.fontSize = '19px'; o.textContent = 'せかいは おしまいに なった。'; await sleep(1900); o.textContent = '（だれかが ページを おさえている）'; await sleep(1800); o.remove(); }
  }
}
async function finale(id, author) {
  save(); once('clear', 'game_clear', { ending: id, play_seconds: Math.round(S.time / 1000), falls: S.falls }); save(); found(id); if (!S.falls && S.f.vin) found('mukizu'); S.f.end = id; area('dawn'); if (!TEST) St.mode = 'map'; epiMap(id === 'owari'); upd(); fit(); play('end'); await coverOut(1300);
  if (id === 'owari') { await lines('オシマイ「……わたしも\nものがたりの つづきに\nいて いいのか。」', 'オシマイ「いつも さいごに\nひとことだけ。 みんな\nそこで ほんを とじた。」', 'ハナ「ねえ、 その わっか\nくぐっても いい？」'); await say('オシマイ「…………\nすきに しろ。」'); await say('オシマイ「さいごの ひにも、\nつぎの ひが あるのだな。\n……わるくない。」'); }
  else { await lines(`おしまいは いま\n${S.name}の ポケットで\nくらしている。`, 'おしまい「……せまい。」', 'おしまい「だが、 つづきが\nみられるなら いい。」'); }
  await farewell(author);
}
async function farewell(author) {
  Pochi.mood = 'ok'; await say(`ポチ「ねえ、 ${S.name}。」`); await say('ポチ「▼はね、 つづきが\nある ときだけ でるんだ。」'); Pochi.mood = 'worry'; await say('ポチ「だから ほんとうの\nさいごの ページには、\nぼくは いない。」'); Pochi.mood = 'ok'; await say(`ポチ「きょうは ${Z(S.presses)}かい\nおされたよ。 ……もう、\nいたくなかった。」`);
  Pochi.mood = 'joy'; const c = await say('ポチ「たのしかったよ。」', {}, { noNext: true }); hush(2.4); await sleep(5600);
  if (!TEST) { Pochi.hollow = S.hollow = false; Pochi.mood = 'worry'; nextB.classList.add('on'); Sfx.blink(); nextB.animate([{ transform: 'translateY(60px)' }, { transform: 'translateY(24px)', offset: .3 }, { transform: 'translateY(24px)', offset: .7 }, { transform: 'none' }], { duration: 1500, easing: 'ease-out' }); await sleep(1500); } Pochi.hollow = S.hollow = false; c.w = waiter(); say1('……？'); setNext(true); if (TEST) queueMicrotask(() => pressNext()); cur = c; await c.w?.p; hideBal();
  play('end'); Pochi.mood = 'worry'; await say('ポチ「あれ？\nぼく、 まだ いる。」'); Pochi.mood = 'joy'; await say(`ポチ「さいごの ことばが\n${nameOf(author)}に なったから\n……かな？」`); await say('ポチ「つづき、\nあるみたい！」'); setNext(false); S.cleared = true; S.scene = 'clear'; save(); await coverIn(700, '#fffefa'); await result();
}
