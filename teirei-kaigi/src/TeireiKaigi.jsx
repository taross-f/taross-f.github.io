import { useState, useEffect, useRef, useCallback } from "react";
import { track } from "./analytics";
import {
  ANOMALIES, ANOMALY_RATE, DAYS, MEETING_SECONDS, buildView, pickAnomaly, recordAnomalyId,
  loadUsedAnomalies, saveUsedAnomalies, loadDiscovered, saveDiscovered,
  loadCleared, saveCleared, loadEndlessBest, saveEndlessBest,
} from "./anomalies";
import { SELF } from "./participants";
import { studio } from "./studio";
import {
  ensureAudio, loadSoundEnabled, isSoundEnabled, setSoundEnabled,
  playClick, playLeave, playCaption, playSilence,
  playStart, playSuccess, playFail, playClear, playTick,
} from "./sound";
import { Lobby } from "./screens/Lobby";
import { Connecting } from "./screens/Connecting";
import { Meeting } from "./screens/Meeting";
import { Interlude } from "./screens/Interlude";
import { Disconnected } from "./screens/Disconnected";
import { Clear } from "./screens/Clear";
import { Zukan } from "./screens/Zukan";

// ============================================================
// 定例会議 — 8番出口ライク・ビデオ会議異変探し
// ルール: 異変を感じたら「退出」/ 異変がなければ最後まで残る
// 月曜から金曜まで判断を間違えなければクリア。
//
// このファイルは進行(状態遷移・判定・計測)だけを持つ。見た目は screens/ と styles.css、
// 会議タイルの映像は studio/、異変の定義は anomalies.js。
// ============================================================

// スマホのブラウザの枠の色を、明るい画面(参加前・正解)と暗い画面(会議・失敗)に合わせる
const DARK_PHASES = new Set(["connecting", "meeting", "endlessover", "anomalies"]);
const THEME = { light: "#e6eae7", dark: "#17191c" };

export default function TeireiKaigi() {
  const [phase, setPhase] = useState("title"); // title | connecting | meeting | transition | clear | endlessover | anomalies
  const [dayIdx, setDayIdx] = useState(0);
  const [view, setView] = useState(null);
  const [anomalyId, setAnomalyId] = useState(null);
  const [usedAnomalies, setUsedAnomalies] = useState(loadUsedAnomalies);
  const [discovered, setDiscovered] = useState(loadDiscovered);
  const [cleared, setCleared] = useState(loadCleared); // 金曜まで完走済みか(図鑑・エンドレスの解放条件)
  const [mode, setMode] = useState("campaign"); // campaign(月〜金) | endless(クリア後に解放)
  const [streak, setStreak] = useState(0);       // エンドレスの連続正解数
  const [runSpotted, setRunSpotted] = useState(0); // 今回のランで見破った異変数(結果画面のシェア文言用)
  const [endlessBest, setEndlessBest] = useState(loadEndlessBest);
  const [timeLeft, setTimeLeft] = useState(MEETING_SECONDS);
  const [captionIdx, setCaptionIdx] = useState(0);
  const [transition, setTransition] = useState(null);
  const [soundOn, setSoundOn] = useState(loadSoundEnabled);
  const [session, setSession] = useState(0);       // 会議ごとに変わる番号。映像の動きを仕切り直すのに使う
  const [connectFailed, setConnectFailed] = useState(false);
  const timerRef = useRef(null);
  const joinRef = useRef(0); // 接続待ちの途中でやめたとき、後から会議が始まらないようにする
  const stateRef = useRef({});
  stateRef.current = { anomalyId, dayIdx, usedAnomalies, mode, streak };

  const totalAnomalies = ANOMALIES.length;
  // discovered は loadAnomalyIdList で検証・重複排除済みなので件数はそのまま長さでよい。
  const discoveredCount = discovered.length;
  const allDiscovered = discoveredCount >= totalAnomalies;

  useEffect(() => { studio.load().catch(() => {}); }, []); // 失敗したら、参加するときに読み直す

  const startMeeting = useCallback((day) => {
    let nextAnomaly = null;
    if (Math.random() < ANOMALY_RATE) {
      // 見破り済みリストは最新の永続値から読む(失敗で月曜に戻っても引き継ぐ)
      // 出現時点では記録せず、全種類見破り済みだった場合のリセットのみ反映する
      const picked = pickAnomaly(loadUsedAnomalies());
      nextAnomaly = picked.anomalyId;
      saveUsedAnomalies(picked.recorded);
      setUsedAnomalies(picked.recorded);
    }
    setAnomalyId(nextAnomaly);
    setView(buildView(nextAnomaly));
    // day 0 = ランの開始(ゲーム開始・失敗による月曜リスタート)。見破りカウンタを仕切り直す。
    if (day === 0) setRunSpotted(0);
    setDayIdx(day);
    setTimeLeft(MEETING_SECONDS);
    setCaptionIdx(0);
    setSession(n => n + 1);
    setPhase("meeting");
    playStart();
  }, []);

  // 映像の素材がそろうまで待ってから、月曜の会議を始める。
  const join = useCallback(() => {
    const ticket = ++joinRef.current;
    setConnectFailed(false);
    if (studio.isReady()) return startMeeting(0);
    setPhase("connecting");
    studio.load().then(
      () => { if (joinRef.current === ticket) startMeeting(0); },
      () => { if (joinRef.current === ticket) setConnectFailed(true); },
    );
  }, [startMeeting]);

  // タイトル/クリア画面からの参加: ユーザー操作中にAudioContextを起こす。
  const joinFromTitle = useCallback(() => {
    ensureAudio();
    setMode("campaign");
    track("game_start");
    join();
  }, [join]);

  // エンドレスモード開始(クリア済みのみ解放)。クリア概念なしで連続正解数を競う。
  const startEndless = useCallback(() => {
    ensureAudio();
    setMode("endless");
    setStreak(0);
    track("endless_start");
    join();
  }, [join]);

  const toggleSound = useCallback(() => {
    ensureAudio();
    const next = !isSoundEnabled();
    setSoundEnabled(next);
    setSoundOn(next);
    track("sound_toggle", { state: next ? "on" : "off" });
    if (next) playClick();
  }, []);

  const backToTitle = useCallback((from) => {
    playClick();
    track("back_to_title", { from });
    joinRef.current++;
    setPhase("title");
  }, []);

  const openZukan = useCallback(() => {
    playClick();
    track("view_anomalies");
    setPhase("anomalies");
  }, []);

  // 1日の判定結果を計測。fail/success 共通の day_index・anomaly_id を補い、meta で固有値を渡す。
  function trackMeetingResult(result, meta) {
    const { anomalyId: aId, dayIdx: d } = stateRef.current;
    track("meeting_result", { result, day_index: d + 1, anomaly_id: aId || "none", ...meta });
  }

  function fail(kind) {
    clearInterval(timerRef.current);
    playFail();
    // reason: "stayed"(異変ありに残った) | "wrong"(異変なしで退出)
    trackMeetingResult("fail", { reason: kind });
    const { mode: m, streak: s } = stateRef.current;
    if (m === "endless") {
      // エンドレス終了: 連続正解数を確定し、自己ベストを更新する。
      // endlessBest は state とlocalStorageが常に同期しているので state を使う。
      const isNewBest = s > endlessBest;
      if (isNewBest) { saveEndlessBest(s); setEndlessBest(s); }
      track("endless_end", { streak: s, best: isNewBest ? s : endlessBest });
      setTransition({
        kind: "endless_over",
        reason: kind,
        title: kind === "stayed" ? "異変のある会議に、最後まで残ってしまった" : "異変のない会議から、退出してしまった",
        streak: s,
        isNewBest,
      });
      setPhase("endlessover");
      return;
    }
    // 通常モード: 見破り済みは永続化したまま月曜へ(見逃した異変は再挑戦できる)
    setTransition({
      kind: "fail",
      reason: kind,
      title: kind === "stayed" ? "異変のある会議に、最後まで残ってしまった" : "接続が切断されました",
      sub: "月曜日に戻ります",
    });
    setPhase("transition");
    setTimeout(() => startMeeting(0), 2400);
  }

  function succeed(byLeaving) {
    clearInterval(timerRef.current);
    const { anomalyId: aId, dayIdx: d, mode: m, streak: s } = stateRef.current;
    // 異変ありの会議を正しく退出できたときだけ「見破った」として記録する。
    // ローテーション用(リセットあり)と図鑑用(永続)の両方に追記する。
    if (byLeaving && aId) {
      setRunSpotted(n => n + 1);
      recordAnomalyId(aId, loadUsedAnomalies, saveUsedAnomalies, setUsedAnomalies);
      const discoveredBefore = loadDiscovered();
      const isNewlyDiscovered = !discoveredBefore.includes(aId);
      recordAnomalyId(aId, loadDiscovered, saveDiscovered, setDiscovered);
      if (isNewlyDiscovered) {
        track("anomaly_discovered", { anomaly_id: aId });
        // 図鑑コンプリート(全異変制覇)の瞬間を一度だけ計測する。
        // 今回の1件を足して全種到達なら制覇(記録後の再読込を避ける)。
        if (discoveredBefore.length + 1 >= ANOMALIES.length) track("all_discovered");
      }
    }
    // method: 退出して正解("leave") / 残って正解("stay")
    trackMeetingResult("success", { method: byLeaving ? "leave" : "stay" });
    // エンドレスモード: クリア概念なし。連続正解を伸ばし続ける(失敗で終了)。
    if (m === "endless") {
      const nextStreak = s + 1;
      setStreak(nextStreak);
      playSuccess();
      setTransition({
        kind: "advance",
        title: byLeaving ? "ミーティングを退出しました" : "会議が終了しました",
        streak: nextStreak,
      });
      setPhase("transition");
      setTimeout(() => startMeeting(d + 1), 1800);
      return;
    }
    if (d >= DAYS.length - 1) {
      playClear();
      track("game_clear");
      saveCleared();   // 金曜まで完走 → 図鑑とエンドレスを解放
      setCleared(true);
      setPhase("clear");
      return;
    }
    playSuccess();
    // 異変名は伏せる(8番出口同様、答えは教えない)。何だったかは図鑑でのみ開示する。
    setTransition({
      kind: "advance",
      title: byLeaving ? "ミーティングを退出しました" : "会議が終了しました",
      sub: `${DAYS[d + 1]}曜日の定例へ`,
    });
    setPhase("transition");
    setTimeout(() => startMeeting(d + 1), 2400);
  }

  // timer — 0になったら「最後まで残った」判定
  useEffect(() => {
    if (phase !== "meeting") return;
    timerRef.current = setInterval(() => {
      setTimeLeft(t => {
        if (t <= 1) {
          clearInterval(timerRef.current);
          if (stateRef.current.anomalyId !== null) fail("stayed");
          else succeed(false);
          return 0;
        }
        return t - 1;
      });
    }, 1000);
    return () => clearInterval(timerRef.current);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, dayIdx, anomalyId]);

  // captions
  useEffect(() => {
    if (phase !== "meeting") return;
    const iv = setInterval(() => setCaptionIdx(i => i + 1), 5000);
    return () => clearInterval(iv);
  }, [phase, dayIdx]);

  function onLeave() {
    playLeave();
    track("leave_click", {
      day_index: stateRef.current.dayIdx + 1,
      has_anomaly: stateRef.current.anomalyId ? "yes" : "no",
    });
    if (stateRef.current.anomalyId !== null) succeed(true);
    else fail("wrong");
  }

  const progress = (MEETING_SECONDS - timeLeft) / MEETING_SECONDS;
  const silenced = !!(view && view.silenceAt != null && progress >= view.silenceAt);
  const joinerVisible = !!(view && view.lateJoiner && progress >= 0.45);

  const LATE_JOINER = { id: "late_joiner", name: "user_039", muted: true, cameraOff: true };

  useEffect(() => {
    const dark = DARK_PHASES.has(phase) || (phase === "transition" && transition.kind === "fail");
    const color = dark ? THEME.dark : THEME.light;
    document.querySelector('meta[name="theme-color"]')?.setAttribute("content", color);
    document.body.style.background = color;
  }, [phase, transition]);

  const tiles = view
    ? [
        ...view.participants.slice(0, 3),
        view.selfFade ? { ...SELF, fade: true } : SELF,
        ...view.participants.slice(3),
        ...(joinerVisible ? [LATE_JOINER] : []),
      ]
    : [];

  const currentCaption = view
    ? (silenced ? "……" : (timeLeft <= 5 ? view.closing : view.captions[captionIdx % view.captions.length]))
    : "";

  // timerup異変: 実時間は進み続けるが、表示だけが0:17で折り返して増えていく
  const displayTime = view && view.timerReverse && timeLeft < 17 ? 34 - timeLeft : timeLeft;
  const displayCount = view ? (joinerVisible ? view.count + 1 : view.count) : 0;

  // 字幕に合わせた効果音: 字幕が変わるたびにファミコン風テキスト送り音。
  // 「……」の沈黙時は送り音の代わりに低い不穏な単音を鳴らす。
  const prevCaptionRef = useRef("");
  useEffect(() => {
    if (phase !== "meeting") { prevCaptionRef.current = ""; return; }
    if (currentCaption === prevCaptionRef.current) return;
    prevCaptionRef.current = currentCaption;
    if (silenced) playSilence();
    else if (currentCaption) playCaption(currentCaption);
  }, [phase, currentCaption, silenced]);

  // 終了間際のカウントダウン音(残り3秒)。
  useEffect(() => {
    if (phase !== "meeting") return;
    if (timeLeft > 0 && timeLeft <= 3) playTick();
  }, [phase, timeLeft]);

  const sound = { on: soundOn, onToggle: toggleSound };
  const talks = (p) => !silenced && (p.host === true || (view.selfTalk && p.isSelf && progress > 0.4));

  if (phase === "connecting") {
    return <Connecting failed={connectFailed} onRetry={join} onBack={() => backToTitle("connecting")} />;
  }
  if (phase === "meeting" && view) {
    return (
      <Meeting view={view} day={DAYS[dayIdx % DAYS.length]} streak={mode === "endless" ? streak : null}
        feeds={tiles.map((p) => ({
          id: `${session}:${p.id}`, p, progress, silenced, syncBlink: view.syncBlink, active: talks(p),
          name: p.isSelf ? view.selfName : p.name,
        }))}
        caption={currentCaption} count={displayCount} seconds={displayTime}
        urgent={timeLeft <= 10 && !view.timerReverse} sound={sound} onLeave={onLeave} />
    );
  }
  if (phase === "transition" && transition) {
    return transition.kind === "fail"
      ? <Disconnected result={transition} undone={dayIdx} />
      : <Interlude result={transition} dayIdx={dayIdx} />;
  }
  if (phase === "clear") {
    return <Clear spotted={runSpotted} discovered={discoveredCount} total={totalAnomalies} onTitle={() => backToTitle("clear")} />;
  }
  if (phase === "endlessover" && transition) {
    return <Disconnected result={transition} best={endlessBest} spotted={runSpotted}
      onRetry={startEndless} onTitle={() => backToTitle("endless")} />;
  }
  if (phase === "anomalies") {
    return <Zukan discovered={discovered} onBack={() => backToTitle("anomalies")} />;
  }
  return (
    <Lobby cleared={cleared} complete={allDiscovered} discovered={discoveredCount} total={totalAnomalies}
      endlessBest={endlessBest} sound={sound} onJoin={joinFromTitle} onZukan={openZukan} onEndless={startEndless} />
  );
}
