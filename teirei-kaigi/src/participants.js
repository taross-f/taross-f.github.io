// 会議の参加者。id は studio/cg の人物の素材、room は部屋の素材の名前。
// 髪型・服・眼鏡などの見た目は CG 側(cg/cast.py の CAST)で決めている。
export const BASE_PARTICIPANTS = [
  { id: "tanaka", name: "田中", room: "study", muted: false, host: true },
  { id: "sato", name: "佐藤", room: "living", muted: true },
  { id: "suzuki", name: "鈴木", room: "window", muted: true },
  { id: "takahashi", name: "高橋", room: "door", muted: true },
  { id: "watanabe", name: "渡辺", room: "shelf", muted: true },
];

export const SELF = { id: "self", name: "あなた", room: "dark", muted: true, isSelf: true };
