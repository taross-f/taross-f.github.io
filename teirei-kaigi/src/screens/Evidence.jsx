import { useEffect, useRef } from "react";
import { buildView } from "../anomalies";
import { SELF } from "../participants";
import { studio } from "../studio";
import { NameTag } from "../ui/NameTag";
import { galleryLayout } from "../ui/VideoWall";
import { PeopleIcon, PersonIcon } from "../ui/icons";
import { CameraOff, Caption, RecordingBadge } from "./Meeting";

// 見本の大きさ(px)。表示は CSS で縮める。
const W = 480, H = 270;

const people = (v) => [...v.participants.slice(0, 3), SELF, ...v.participants.slice(3)];

/** 参加者の映像の見本。who: その人だけ / 省略: 全員 */
const Video = ({ view, who, at = 0.92, tag = false, feed }) => {
  const ref = useRef(null);
  const cast = who ? people(view).filter((p) => p.id === who) : people(view);
  useEffect(() => {
    const rects = who ? [{ x: 0, y: 0, w: W, h: H }] : galleryLayout(W, H, cast.length, 6);
    const shown = cast.map((p, i) => ({ id: p.id, p, progress: at, ...feed, ...rects[i] }));
    studio.load().then(() => studio.still(ref.current, shown), () => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return (
    <>
      <canvas ref={ref} width={W} height={H} />
      {tag && <NameTag name={cast[0].isSelf ? view.selfName : cast[0].name} muted={cast[0].muted} />}
    </>
  );
};

const Words = ({ children }) => <div className="specimen-words">{children}</div>;

// 異変ごとの見本。会議中に実際に見えるものを、同じ部品・同じ素材で見せる。
const SPECIMENS = {
  caption: (v) => <Words><Caption speaker={v.speaker}>{v.captions[2]}</Caption></Words>,
  title: (v) => <Words><b>{v.title}（月）</b></Words>,
  speaker: (v) => <Words><Caption speaker={v.speaker}>{v.captions[1]}</Caption></Words>,
  samename: (v) => (
    <Words><div className="specimen-names">{people(v).map((p) => <NameTag key={p.id} name={p.isSelf ? v.selfName : p.name} muted={p.muted} />)}</div></Words>
  ),
  reversed: (v) => <Words><Caption speaker={v.speaker}>{v.captions[0]}</Caption></Words>,
  button: (v) => <Words><span className="button button-leave">{v.leaveLabel}</span></Words>,
  name: (v) => <Video view={v} who="watanabe" tag />,
  selfname: (v) => <Video view={v} who="self" tag />,
  clock: (v) => <Words><b className="specimen-number">{v.clock}</b></Words>,
  count: (v) => <Words><span className="tool"><PeopleIcon size={30} />参加者 {v.count}</span></Words>,
  extra: () => <><CameraOff /><NameTag name="user_039" muted /></>,
  flip: (v) => <Video view={v} who="suzuki" />,
  blink: (v) => <Video view={v} feed={{ shut: true }} />,
  mute: (v) => <Video view={v} who="watanabe" tag />,
  shadow: (v) => <Video view={v} who="takahashi" />,
  rec: () => <Words><RecordingBadge /></Words>,
  face: (v) => <Video view={v} who="tanaka" />,
  eyecolor: (v) => <Video view={v} who="watanabe" />,
  myroom: (v) => <Video view={v} who="watanabe" />,
  noblink: (v) => <Video view={v} who="sato" />,
  selftalk: (v) => <Video view={v} who="self" tag feed={{ mouth: "mouth_b" }} />,
  joiner: () => <><CameraOff /><NameTag name="user_039" muted /></>,
  silence: (v) => <Video view={v} feed={{ silenced: true }} />,
  timerup: () => <Words><div className="specimen-timer"><span>0:17</span><span>0:18</span><span>0:19</span></div></Words>,
  turnaway: (v) => <Video view={v} who="sato" />,
  approach: (v) => <Video view={v} who="takahashi" />,
  grow: (v) => <Video view={v} who="sato" at={0.8} />,
  redden: (v) => <Video view={v} who="suzuki" />,
  thirdeye: (v) => <Video view={v} who="tanaka" />,
  fade: (v) => <Video view={{ ...v, participants: [] }} who="self" at={0.8} feed={{ p: { ...SELF, fade: true } }} />,
  neck: (v) => <Video view={v} who="takahashi" />,
  wither: (v) => <Video view={v} who="sato" />,
  dusk: (v) => <Video view={v} who="suzuki" />,
};

export const Evidence = ({ id }) => SPECIMENS[id]?.(buildView(id)) ?? <PersonIcon />;
