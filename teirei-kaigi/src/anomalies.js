// ============================================================
// 異変の定義と、1回の会議の中身(ビューモデル)。見た目は持たない。
//
// 異変は ANOMALIES に1つ足すだけで組み込まれる。apply(v) は buildView() が作った
// 会議の中身を書き換える。参加者のプロパティ(grow, wither など)が映像にどう出るかは
// studio/pose.js、図鑑の見本は screens/Evidence.jsx が決める。
// ============================================================
import { BASE_PARTICIPANTS, SELF } from "./participants";

export const MEETING_SECONDS = 35;
export const DAYS = ["月", "火", "水", "木", "金"];
export const ANOMALY_RATE = 0.66;
const USED_STORAGE_KEY = "tk_used_anomalies";
// 図鑑用: 一度でも見破った異変の永続記録。USED と違いリセットしない(「全異変制覇」の判定に使う)。
const DISCOVERED_STORAGE_KEY = "tk_discovered_anomalies";
// クリア済みフラグ: 一度でも金曜まで完走したか。異変図鑑とエンドレスモードの解放条件に使う(永続)。
const CLEARED_STORAGE_KEY = "tk_cleared";
// エンドレスモードの最高連続正解数(永続)。クリア済みの人だけが遊べる。
const ENDLESS_BEST_KEY = "tk_endless_best";

const CAPTIONS = [
  "では、本日の定例を始めます。",
  "進捗ですが、概ね予定どおりです。",
  "課題管理表は後ほど共有します。",
  "来週のリリースについてですが…",
  "他に共有事項のある方はいますか。",
  "では、引き続きよろしくお願いします。",
];
const CLOSING = "では、終わります。お疲れさまでした。";

const CREEPY_CAPTIONS = [
  "では、本日の定例を始めます。",
  "進捗ですが、概ね予定どおりです。",
  "あなたの進捗は、全員が知っています。",
  "明日も、ここにいてください。",
  "他に共有事項のある方は、いませんね。",
  "では、引き続き見ています。",
];
const CREEPY_CLOSING = "では、終わります。まだ、いますね。";

export const ANOMALIES = [
  // ---- 文字系 ----
  {
    id: "caption",
    label: "司会の発言が不気味だった",
    apply: (v) => { v.captions = CREEPY_CAPTIONS; v.closing = CREEPY_CLOSING; },
  },
  {
    id: "title",
    label: "会議名が「目次定例」になっていた",
    apply: (v) => { v.title = "目次定例"; },
  },
  {
    id: "speaker",
    label: "字幕の話者が「あなた」になっていた",
    apply: (v) => { v.speaker = "あなた"; },
  },
  {
    id: "samename",
    label: "全員の名前が「田中」になっていた",
    apply: (v) => {
      v.participants = v.participants.map(p => ({ ...p, name: "田中" }));
      v.selfName = "田中";
    },
  },
  {
    id: "reversed",
    label: "字幕が逆さに流れていた",
    apply: (v) => {
      v.captions = CAPTIONS.map(c => [...c].reverse().join(""));
      v.closing = [...CLOSING].reverse().join("");
    },
  },
  {
    id: "button",
    label: "退出ボタンが「脱出」になっていた",
    apply: (v) => { v.leaveLabel = "脱出"; },
  },
  {
    id: "name",
    label: "渡辺さんの名前が「渡部」になっていた",
    apply: (v) => { v.participants = v.participants.map(p => p.id === "watanabe" ? { ...p, name: "渡部" } : p); },
  },
  {
    id: "selfname",
    label: "自分の名前が「私」になっていた",
    apply: (v) => { v.selfName = "私"; },
  },
  {
    id: "clock",
    label: "時計が「10:66」を指していた",
    apply: (v) => { v.clock = "10:66"; },
  },
  {
    id: "count",
    label: "参加者数の表示が「7」になっていた",
    apply: (v) => { v.count = 7; },
  },
  // ---- 視覚系 ----
  {
    id: "extra",
    label: "知らない参加者が1人増えていた",
    apply: (v) => {
      v.participants = [...v.participants];
      v.participants.splice(4, 0, { id: "unknown", name: "user_039", muted: true, cameraOff: true });
      v.count = 7;
    },
  },
  {
    id: "flip",
    label: "鈴木さんの映像が上下反転していた",
    apply: (v) => { v.participants = v.participants.map(p => p.id === "suzuki" ? { ...p, flipped: true } : p); },
  },
  {
    id: "blink",
    label: "全員のまばたきが同期していた",
    apply: (v) => { v.syncBlink = true; },
  },
  {
    id: "mute",
    label: "渡辺さんのミュートが外れていた",
    apply: (v) => { v.participants = v.participants.map(p => p.id === "watanabe" ? { ...p, muted: false } : p); },
  },
  {
    id: "shadow",
    label: "高橋さんの背景に人影があった",
    apply: (v) => { v.participants = v.participants.map(p => p.id === "takahashi" ? { ...p, shadow: true } : p); },
  },
  {
    id: "rec",
    label: "レコーディング中になっていた",
    apply: (v) => { v.recording = true; },
  },
  {
    id: "face",
    label: "田中さんの顔色がおかしかった",
    apply: (v) => { v.participants = v.participants.map(p => p.id === "tanaka" ? { ...p, sickly: true } : p); },
  },
  {
    id: "eyecolor",
    label: "渡辺さんの目が、赤かった",
    apply: (v) => { v.participants = v.participants.map(p => p.id === "watanabe" ? { ...p, eyes: "red" } : p); },
  },
  {
    id: "myroom",
    label: "渡辺さんが、あなたの部屋にいた",
    apply: (v) => { v.participants = v.participants.map(p => p.id === "watanabe" ? { ...p, room: SELF.room } : p); },
  },
  // ---- 不気味強化系（静的） ----
  {
    id: "noblink",
    label: "佐藤さんが、一度もまばたきをしていなかった",
    apply: (v) => { v.participants = v.participants.map(p => p.id === "sato" ? { ...p, frozenEyes: true } : p); },
  },
  // ---- 不気味強化系（時間経過で発生） ----
  {
    id: "selftalk",
    label: "ミュート中なのに、自分の口が動いていた",
    apply: (v) => { v.selfTalk = true; },
  },
  {
    id: "joiner",
    label: "会議の途中で、知らない参加者が入ってきた",
    apply: (v) => { v.lateJoiner = true; },
  },
  {
    id: "silence",
    label: "途中から、全員が動きを止めてこちらを見ていた",
    apply: (v) => { v.silenceAt = 0.55; },
  },
  {
    id: "timerup",
    label: "残り時間が、途中から増えていった",
    apply: (v) => { v.timerReverse = true; },
  },
  {
    id: "turnaway",
    label: "途中から、佐藤さんが後ろを向いていた",
    apply: (v) => { v.participants = v.participants.map(p => p.id === "sato" ? { ...p, turnAwayAt: 0.5 } : p); },
  },
  // ---- じわじわ系（時間経過で進行） ----
  {
    id: "approach",
    label: "高橋さんの背景の人影が、だんだん近づいてきていた",
    apply: (v) => { v.participants = v.participants.map(p => p.id === "takahashi" ? { ...p, shadow: true, approach: true } : p); },
  },
  {
    id: "grow",
    label: "佐藤さんの顔が、だんだん大きくなっていた",
    apply: (v) => { v.participants = v.participants.map(p => p.id === "sato" ? { ...p, grow: true } : p); },
  },
  {
    id: "redden",
    label: "鈴木さんの画面が、だんだん赤く染まっていた",
    apply: (v) => { v.participants = v.participants.map(p => p.id === "suzuki" ? { ...p, redden: true } : p); },
  },
  {
    id: "thirdeye",
    label: "田中さんの額に、もう一つ目が開いていた",
    apply: (v) => { v.participants = v.participants.map(p => p.id === "tanaka" ? { ...p, thirdEye: true } : p); },
  },
  {
    id: "fade",
    label: "あなたの姿が、だんだん薄くなっていった",
    apply: (v) => { v.selfFade = true; },
  },
  {
    id: "neck",
    label: "高橋さんの首が、だんだん伸びていった",
    apply: (v) => { v.participants = v.participants.map(p => p.id === "takahashi" ? { ...p, neckStretch: true } : p); },
  },
  {
    id: "wither",
    label: "佐藤さんの後ろの植物が、だんだん枯れていった",
    apply: (v) => { v.participants = v.participants.map(p => p.id === "sato" ? { ...p, wither: true } : p); },
  },
  {
    id: "dusk",
    label: "鈴木さんの窓の外が、どんどん暗くなっていった",
    apply: (v) => { v.participants = v.participants.map(p => p.id === "suzuki" ? { ...p, dusk: true } : p); },
  },
];

// localStorage上の異変IDリストを読み書きする共通ヘルパ。
// 読み込み時に定義から消えたID・配列以外の不正値を除外する。
function loadAnomalyIdList(key) {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return [];
    const arr = JSON.parse(raw);
    if (!Array.isArray(arr)) return [];
    const valid = new Set(ANOMALIES.map(a => a.id));
    return arr.filter(id => valid.has(id));
  } catch {
    return [];
  }
}

function saveAnomalyIdList(key, ids) {
  try {
    localStorage.setItem(key, JSON.stringify(ids));
  } catch {
    /* localStorage非対応・プライベートモード等は黙って無視 */
  }
}

// 見破り済み(正しく退出できた)異変。全種類を見破るまで被らせず、揃ったらリセット。
export const loadUsedAnomalies = () => loadAnomalyIdList(USED_STORAGE_KEY);
export const saveUsedAnomalies = (used) => saveAnomalyIdList(USED_STORAGE_KEY, used);

// 図鑑(永続)。リセットされる USED と独立。全種類揃ったら「全異変制覇」の印を表示する。
export const loadDiscovered = () => loadAnomalyIdList(DISCOVERED_STORAGE_KEY);
export const saveDiscovered = (discovered) => saveAnomalyIdList(DISCOVERED_STORAGE_KEY, discovered);

// クリア済みフラグの読み書き(localStorage非対応・プライベートモード等は黙って無視)。
export function loadCleared() {
  try {
    return localStorage.getItem(CLEARED_STORAGE_KEY) === "1";
  } catch {
    return false;
  }
}
export function saveCleared() {
  try {
    localStorage.setItem(CLEARED_STORAGE_KEY, "1");
  } catch {
    /* 黙って無視 */
  }
}

// エンドレスモードの自己ベスト(連続正解数)の読み書き。不正値・非対応環境は0扱い。
export function loadEndlessBest() {
  try {
    const n = parseInt(localStorage.getItem(ENDLESS_BEST_KEY) || "0", 10);
    return Number.isFinite(n) && n > 0 ? n : 0;
  } catch {
    return 0;
  }
}
export function saveEndlessBest(n) {
  try {
    localStorage.setItem(ENDLESS_BEST_KEY, String(n));
  } catch {
    /* 黙って無視 */
  }
}

// 異変IDを永続リスト(+対応するReact state)に重複なく追記する。
export function recordAnomalyId(id, load, save, setState) {
  const list = load();
  if (!list.includes(id)) {
    const next = [...list, id];
    save(next);
    setState(next);
  }
}

// 未見破りの異変から1つ選ぶ(出現させるだけ。記録は正しく退出できたときに行う)。
// 全種類見破り済みならリセットして全異変から選ぶ。
// 戻り値: { anomalyId, recorded } — recordedはリセット反映後の見破り済みリスト。
export function pickAnomaly(recorded) {
  let pool = ANOMALIES.filter(a => !recorded.includes(a.id));
  let nextRecorded = recorded;
  if (pool.length === 0) {
    pool = ANOMALIES;
    nextRecorded = [];
  }
  const id = pool[Math.floor(Math.random() * pool.length)].id;
  return { anomalyId: id, recorded: nextRecorded };
}

export function buildView(anomalyId) {
  const v = {
    participants: BASE_PARTICIPANTS.map(p => ({ ...p })),
    selfName: "あなた",
    recording: false,
    clock: "10:0" + (3 + Math.floor(Math.random() * 6)),
    syncBlink: false,
    count: 6,
    title: "日次定例",
    speaker: "田中",
    captions: CAPTIONS,
    closing: CLOSING,
    leaveLabel: "退出",
    selfTalk: false,
    selfFade: false,
    lateJoiner: false,
    silenceAt: null,
    timerReverse: false,
  };
  if (anomalyId) {
    const a = ANOMALIES.find(a => a.id === anomalyId);
    if (a) a.apply(v);
  }
  return v;
}
