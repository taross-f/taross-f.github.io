import { useEffect, useState } from "react";
import { NameTag } from "../ui/NameTag";
import { SoundToggle } from "../ui/SoundToggle";
import { VideoWall } from "../ui/VideoWall";
import { CameraIcon, MicIcon, PeopleIcon, PersonIcon } from "../ui/icons";

const twoDigits = (n) => String(n).padStart(2, "0");

// 字幕1つぶんを話している時間。言い終えたら次の字幕まで口を閉じる。
const speechMs = (text) => Math.min(4200, 700 + text.length * 135);

function useSpeaking(line) {
  const [spoken, setSpoken] = useState(null);
  useEffect(() => {
    const timer = setTimeout(() => setSpoken(line), speechMs(line));
    return () => clearTimeout(timer);
  }, [line]);
  return spoken !== line;
}

/** 字幕。話者名の違いも異変になるので、いつも同じ場所に同じ形で出す */
export const Caption = ({ speaker, children }) => (
  <p className="caption">
    <span className="caption-speaker">{speaker}</span>
    <span className="caption-text" key={children}>{children}</span>
  </p>
);

export const RecordingBadge = () => <span className="recording"><i />レコーディング中</span>;

/** カメラを切っている参加者の画面 */
export const CameraOff = () => <div className="camera-off"><PersonIcon /></div>;

export function Meeting({ view, day, streak, feeds, caption, count, seconds, urgent, sound, onLeave }) {
  const speaking = useSpeaking(caption);
  // 発言者の枠(active)は出したまま、司会の口は字幕を読み上げている間だけ動かす。
  // selftalk の自分は、字幕と関係なく動き続ける。
  const live = feeds.map((f) => ({ ...f, talking: f.active && (speaking || !f.p.host) }));

  return (
    <div className="meeting">
      <header className="meeting-bar">
        <h1>{view.title}（{day}）</h1>
        <span className="meeting-clock">{view.clock}</span>
        {streak !== null && <span className="meeting-streak" aria-label={`連続正解 ${streak}`}>連続 {streak}</span>}
        {view.recording && <RecordingBadge />}
        <span className={`countdown${urgent ? " is-urgent" : ""}`}>
          会議終了まで <b>0:{twoDigits(seconds)}</b>
        </span>
        <SoundToggle {...sound} />
      </header>

      <VideoWall feeds={live} className="meeting-wall">
        {(feed) => (
          <div className={`tile${feed.active ? " is-speaking" : ""}`}>
            {feed.p.cameraOff && <CameraOff />}
            <NameTag name={feed.name} muted={feed.p.muted} speaking={feed.talking && !feed.p.muted} />
          </div>
        )}
      </VideoWall>

      <Caption speaker={view.speaker}>{caption}</Caption>

      <div className="toolbar">
        {/* この会議でできるのは退出だけ。ほかのボタンは押せない */}
        <span className="tool"><MicIcon muted size={22} />ミュート</span>
        <span className="tool"><CameraIcon size={22} />ビデオ</span>
        <span className="tool"><PeopleIcon size={22} />参加者 {count}</span>
        <button type="button" className="button button-leave" onClick={onLeave}>{view.leaveLabel}</button>
      </div>
    </div>
  );
}
