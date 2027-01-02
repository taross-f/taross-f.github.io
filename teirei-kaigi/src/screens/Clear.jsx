import { BASE_PARTICIPANTS, SELF } from "../participants";
import { ShareButton } from "../ui/ShareButton";
import { VideoWall } from "../ui/VideoWall";
import { WeekStrip } from "../ui/WeekStrip";

// 会議が終わり、全員が順に席を立つ。最後に、誰もいない6つの部屋が残る。
const LEAVING = [...BASE_PARTICIPANTS.slice(0, 3), SELF, ...BASE_PARTICIPANTS.slice(3)];
const ORDER = { watanabe: 0, sato: 1, takahashi: 2, suzuki: 3, tanaka: 4, self: 5 };
const FEEDS = LEAVING.map((p) => ({ id: `clear:${p.id}`, p, progress: 0, leaveAt: 0.9 + ORDER[p.id] * 0.45 }));

export function Clear({ spotted, discovered, total, onTitle }) {
  return (
    <div className="clear">
      <VideoWall feeds={FEEDS} className="clear-wall" radius={6} />
      <div className="clear-body">
        <WeekStrip done={5} />
        <h1>金曜日の定例が終了しました</h1>
        <p>今週も、何事もなく終わった。<br />良い週末を。</p>
        <div className="notice-actions">
          <ShareButton from="clear"
            text={`ビデオ会議異変探しゲーム「定例会議」を金曜までクリアしました。今週見破った異変は${spotted}件。異変図鑑 ${discovered}/${total}`} />
          <button type="button" className="button button-plain" onClick={onTitle}>タイトルへ</button>
        </div>
      </div>
    </div>
  );
}
