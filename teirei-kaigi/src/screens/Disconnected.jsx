import { useEffect, useState } from "react";
import { BASE_PARTICIPANTS, SELF } from "../participants";
import { ShareButton } from "../ui/ShareButton";
import { VideoWall } from "../ui/VideoWall";
import { WeekStrip } from "../ui/WeekStrip";

const EVERYONE = [...BASE_PARTICIPANTS.slice(0, 3), SELF, ...BASE_PARTICIPANTS.slice(3)];
const GLITCH_MS = 620;

/**
 * 判断を間違えたとき。映像が乱れて切れる。
 * 異変のある会議に残ってしまった場合は、暗い画面の奥に、こちらを見ている全員が残る。
 * (見逃した異変が何だったかは分からないように、異変のない姿で出す)
 */
export function Disconnected({ result, undone = 0, best, spotted, onRetry, onTitle }) {
  const stayed = result.reason === "stayed";
  const endless = result.kind === "endless_over";
  const [cut, setCut] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setCut(true), GLITCH_MS);
    return () => clearTimeout(timer);
  }, []);

  const feeds = EVERYONE.map((p) => ({
    id: `end:${p.id}`, p, progress: 0, silenced: true,
    glitch: cut ? 0 : 1, dim: cut ? (stayed ? 0.34 : 0) : 0.9,
  }));

  return (
    <div className="disconnected">
      <VideoWall feeds={feeds} className="disconnected-wall" radius={4} />
      {cut && (
        <div className="notice notice-over" role="status">
          <p className="notice-title">{result.title}</p>
          {endless ? (
            <>
              <p className="score"><span>連続正解</span><b>{result.streak}</b></p>
              <p className="notice-sub">{result.isNewBest ? "自己ベスト更新！" : `最高記録 ${best}`}</p>
              <div className="notice-actions">
                <button type="button" className="button button-join" onClick={onRetry}>もう一度</button>
                <ShareButton from="endless"
                  text={`ビデオ会議異変探しゲーム「定例会議」のエンドレスモードで連続正解 ${result.streak}${result.isNewBest ? "（自己ベスト更新！）" : `（自己ベスト ${best}）`}。見破った異変は${spotted}件。`} />
                <button type="button" className="button button-plain" onClick={onTitle}>タイトルへ</button>
              </div>
            </>
          ) : (
            <>
              <WeekStrip current={0} undone={undone} />
              <p className="notice-sub">{result.sub}</p>
            </>
          )}
        </div>
      )}
    </div>
  );
}
