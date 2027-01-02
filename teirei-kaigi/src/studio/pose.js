// ============================================================
// 参加者の「いまの様子」を決める。まばたき・視線・口・姿勢・異変の進み具合を、
// 時刻と参加者のプロパティだけから計算する(描き方は painter-*.js の仕事)。
//
// 単位は CG の画面の px(1280x720、左上が原点)。
// ============================================================

const TAU = Math.PI * 2;
const clamp01 = (v) => Math.min(1, Math.max(0, v));
const ease = (v) => v * v * (3 - 2 * v);

// 同じ番号なら必ず同じ値になる乱数(0..1)。毎回違う動きにしつつ、描画のたびにぶれないようにする。
const hash = (n) => {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
};

const BLINK = 0.24; // まばたき1回の長さ(秒)
const LEAVE_SECONDS = 0.7;

// まばたき。0=開いている / 1=半開き / 2=閉じている
function lid(since) {
  if (since < 0 || since > BLINK) return 0;
  return since > 0.055 && since < 0.165 ? 2 : 1;
}

function blinkAt(t, seed) {
  const period = 3.5 + hash(seed) * 1.6;
  const k = Math.floor(t / period);
  const since = t - k * period - 0.3 - hash(seed * 31 + k) * (period - 1.2);
  // ときどき2回続けてまばたきする
  return Math.max(lid(since), hash(seed * 17 + k) > 0.84 ? lid(since - 0.36) : 0);
}

// 全員がそろってまばたきする異変(blink)。間隔は一定で、全員同じ時刻を使う。
const SYNC_PERIOD = 2.4;
const syncBlinkAt = (t) => lid((t % SYNC_PERIOD) - 1.1);

// ときどき画面の別の場所を見る。null なら正面(自分の画面)を見ている。
function glanceAt(t, seed) {
  const period = 6.5 + hash(seed * 5.3) * 4;
  const k = Math.floor(t / period);
  if (hash(seed * 7.9 + k) < 0.35) return null;
  const since = t - k * period - 1 - hash(seed * 3.1 + k) * (period - 3.4);
  const long = 0.7 + hash(seed * 9.7 + k) * 1.1;
  if (since < 0 || since > long) return null;
  return hash(seed * 2.3 + k) < 0.5 ? "left" : "right";
}

// 話しているときの口の形。[前の形, 次の形, 移り具合]
const MOUTHS = [null, "mouth_a", "mouth_c", "mouth_b", "mouth_a", "mouth_c", null, "mouth_a"];
function mouthAt(t) {
  const rate = 7.4;
  const k = Math.floor(t * rate);
  const shape = (i) => MOUTHS[Math.floor(hash(i * 1.37) * MOUTHS.length)];
  return [shape(k - 1), shape(k), ease(clamp01((t * rate - k) * 1.7))];
}

// 体のわずかな揺れ。周期の違う波を重ねて、同じ動きが繰り返されているように見えないようにする。
const wave = (t, seed, a, b, c) =>
  Math.sin((t / a + hash(seed)) * TAU) * 0.5 +
  Math.sin((t / b + hash(seed + 1)) * TAU) * 0.32 +
  Math.sin((t / c + hash(seed + 2)) * TAU) * 0.18;

function posture(t, seed, talking) {
  const nod = talking ? Math.sin(t * 5.1) * 0.9 + Math.sin(t * 2.3 + 1) * 1.6 : 0;
  return {
    x: wave(t, seed + 10, 11, 6.1, 3.7) * 7,
    y: wave(t, seed + 20, 9, 5.3, 3.1) * 3 + nod,
    tilt: wave(t, seed + 30, 13, 7.3, 4.1) * 0.016,
    yaw: wave(t, seed + 40, 8.3, 5.7, 3.3) * 6,
    pitch: wave(t, seed + 50, 9.7, 6.7, 2.9) * 2.5 + nod * 0.8,
    sway: wave(t, seed + 60, 14, 8.9, 5.9) * 4,
    breath: (Math.sin((t / (3.9 + hash(seed) * 0.8)) * TAU) * 0.5 + 0.5) * 2.6,
  };
}
const AT_REST = { x: 0, y: 0, tilt: 0, yaw: 0, pitch: 0, sway: 0, breath: 0 };

// 段階ごとの絵しかないもの(植物・第三の目)を、前後2枚の混ぜ具合で表す
function between(value, last) {
  const i = Math.min(Math.floor(value), last - 1);
  return [i, i + 1, clamp01(value - i)];
}

// 高橋の部屋の人影。立ち位置は 0(廊下の奥)〜5(すぐ後ろ)、6 は誰もいない。
const FIGURE_AT_REST = 1; // shadow 異変で立っている位置
const FIGURE_STEPS = 5;

/**
 * @param feed
 *   p         … 参加者(participants.js + 異変のプロパティ)
 *   progress  … 会議の進み具合 0..1(なめらかに補間済み)
 *   t         … 会議が始まってからの秒数(全員共通)
 *   life      … その人が動いている秒数(silence 異変で止まる)
 *   seed      … 動きの癖を人ごとに変えるための番号
 *   talking / silenced / syncBlink … 話している / 全員静止 / まばたきが全員同時
 *   leaveAt   … この秒数で席を立つ(クリア画面)
 *   calm      … 体を揺らさない(動きを減らす設定、静止画)
 *   shut / mouth … 目を閉じる / 口の形を決め打ちする(図鑑の見本)
 */
export function poseOf(feed) {
  const { p, progress: g, t, life, seed, talking, silenced, syncBlink, leaveAt = Infinity, calm } = feed;
  const empty = t > leaveAt + LEAVE_SECONDS;
  const dark = p.room === "dark" && p.id !== "self"; // myroom: 自分の部屋にいる渡辺
  const turned = p.turnAwayAt != null && g >= p.turnAwayAt;
  const set = turned ? "back_" : dark ? "dark_" : "";

  const pose = {
    who: p.id,
    room: p.room,
    roomMix: p.dusk ? g * g : 0, // dusk: 窓の外を夜の絵へ
    prop: null,
    body: empty ? null : set + "body",
    head: empty ? null : set + "head",
    face: dark ? "darkFace" : "face",
    patches: [],
    alpha: (p.fade ? 1 - 0.85 * g * g : 1) * (1 - ease(clamp01((t - leaveAt) / LEAVE_SECONDS))),
    grow: p.grow ? 1 + 1.6 * g * g : 1,
    neck: p.neckStretch ? 120 * g * g : 0,
    redden: p.redden ? 0.65 * Math.pow(g, 1.5) : 0,
    sickly: p.sickly ? 1 : 0,
    flipped: !!p.flipped,
    ...(calm ? AT_REST : posture(life, seed, talking && !silenced)),
  };

  if (p.room === "living") pose.prop = { name: "plant", mix: between(p.wither ? g * g * 5 : 0, 5) };
  if (p.room === "door") {
    const none = FIGURE_STEPS + 1;
    let at = none;
    // 二乗カーブ。少し上乗せするのは、すぐ後ろで覗き込む最後の姿を、終了前の2秒ほどは見せるため
    if (p.approach) at = Math.min(FIGURE_STEPS, Math.round(g * g * (FIGURE_STEPS + 0.4)));
    else if (p.shadow) at = FIGURE_AT_REST;
    pose.prop = { name: "figure", mix: [at, at, 0] };
  }
  // 椅子のある部屋の絵には、座っている人の影が落ちている。人が消えるぶんだけ、空の椅子の絵を重ねる
  if (p.room === "study" || p.room === "dark") pose.prop = { name: "chair", mix: [p.room, p.room, 0], weight: 1 - pose.alpha };
  if (empty || turned) return pose;

  const add = (layer, weight = 1) => { if (layer && weight > 0.003) pose.patches.push({ layer, weight }); };

  // 目。silence では全員がカメラを見つめ、noblink の佐藤は目が動かない。
  const eyes = p.eyes === "red" ? "red_" : set;
  const shut = feed.shut ? 2 : p.frozenEyes || silenced ? 0 : syncBlink ? syncBlinkAt(t) : blinkAt(life, seed);
  if (silenced) add(eyes + "stare");
  else if (shut === 2) add(set + "closed");
  else if (shut === 1) add(eyes + "half");
  else {
    const look = p.frozenEyes || eyes ? null : glanceAt(life, seed);
    add(look || (eyes === "red_" ? "red_open" : null));
  }

  // 口。口の差分があるのは、話すことのある田中と自分だけ。
  if (feed.mouth) add(feed.mouth);
  else if (talking && !silenced) {
    const [from, to, mix] = mouthAt(life);
    if (from) add(from, to ? 1 : 1 - mix);
    add(to, mix);
  }

  // thirdeye: 額の目が二乗カーブで開く
  if (p.thirdEye) {
    const open = Math.min(1, g * g * 1.5);
    const [a, b, mix] = between(open * 7, 7);
    add(`third_${a}`, Math.min(1, open * 14));
    add(`third_${b}`, mix);
  }
  return pose;
}
