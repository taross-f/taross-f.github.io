import { useEffect, useState } from "react";
import { track } from "../analytics";
import { SELF } from "../participants";
import { studio } from "../studio";
import { NameTag } from "../ui/NameTag";
import { Seal } from "../ui/Seal";
import { ShareButton } from "../ui/ShareButton";
import { SoundToggle } from "../ui/SoundToggle";
import { VideoWall } from "../ui/VideoWall";
import { WeekStrip } from "../ui/WeekStrip";
import { XIcon } from "../ui/icons";

// takeoff: 会議に参加すると、この映像がそのまま自分のタイルの位置へ移動する
const SELF_FEED = [{ id: "lobby:self", p: SELF, progress: 0, takeoff: true }];
const fill = (w, h) => [{ x: 0, y: 0, w, h }];

/** タイトル。会議アプリの「参加する前の確認」画面の形をとる */
export function Lobby({ cleared, complete, discovered, total, endlessBest, sound, onJoin, onZukan, onEndless }) {
  const [live, setLive] = useState(studio.isFirstReady);
  useEffect(() => studio.onLoad(() => setLive(studio.isFirstReady())), []);

  return (
    <div className="lobby">
      <main className="lobby-main">
        <div className="lobby-preview">
          <VideoWall feeds={SELF_FEED} layout={fill} radius={0} />
          {!live && <p className="lobby-waking">カメラを準備しています…</p>}
          <NameTag name={SELF.name} muted />
          <SoundToggle {...sound} />
        </div>

        <div className="lobby-body">
          <header className="lobby-title">
            <h1>定例会議</h1>
            {complete && <Seal />}
          </header>
          <p className="lobby-lead">毎日の定例会議。<wbr />だが、何かがおかしい日がある。</p>
          <dl className="rules">
            <div><dt>異変を感じたら</dt><dd>すぐに<b className="rules-leave">退出</b></dd></div>
            <div><dt>異変がなければ</dt><dd>最後まで残る</dd></div>
          </dl>
          <div className="lobby-week">
            <WeekStrip current={0} />
            <p>月曜から金曜まで判断を間違えなければクリア。<wbr />異変のある会議に残り続けてはいけない。</p>
          </div>

          <div className="lobby-actions">
            <button type="button" className="button button-join" onClick={onJoin}>会議に参加</button>
            {/* 異変図鑑とエンドレスモードは、金曜まで完走(クリア)した人にだけ解放する */}
            {cleared && (
              <>
                <button type="button" className="button button-plain" onClick={onZukan}>
                  異変図鑑 <span className="button-note">{discovered} / {total}</span>
                </button>
                <button type="button" className="button button-plain" onClick={onEndless}>
                  エンドレスモード {endlessBest > 0 && <span className="button-note">最高 {endlessBest}</span>}
                </button>
              </>
            )}
            <ShareButton from="title"
              text="ビデオ会議異変探しゲーム「定例会議」 — 異変を感じたら、すぐに退出。異変がなければ、最後まで残る。" />
          </div>
        </div>
      </main>

      <footer className="lobby-footer">
        {/* Special Thanks: 着想元へのさりげない謝辞(8番出口/8番乗り場のアフィリエイト) */}
        <p>
          Special thanks{" "}
          <a href="https://amzn.to/4vZoqfq" target="_blank" rel="noopener noreferrer sponsored"
            onClick={() => track("affiliate_click", { product: "exit8" })}>8番出口</a>
          {"、"}
          <a href="https://amzn.to/4vZoqfq" target="_blank" rel="noopener noreferrer sponsored"
            onClick={() => track("affiliate_click", { product: "platform8" })}>8番乗り場</a>
        </p>
        <a href="https://x.com/taross__f" target="_blank" rel="noopener noreferrer"><XIcon size={12} /> @taross__f</a>
      </footer>
    </div>
  );
}
