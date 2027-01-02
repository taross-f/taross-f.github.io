#!/bin/bash
# 会議タイルの素材を作り直す。Python 3.13 と、4 コアの CPU で 1 時間ほどかかる(GPU は使わない)。
#
#   cg/build.sh                          … 全部
#   cg/build.sh who:sato room:living     … 指定した仕事だけレンダリングし直して、まとめる
#
# 生成物は cg/build/(git 管理外)に残る。服の形は build/cache/drape_*、髪は build/cache/hair_* を
# 使い回すので、cast.py で服や髪型を変えたときは該当するファイルを消してから実行する。
set -euo pipefail
cd "$(dirname "$0")"
export CG_BUILD=${CG_BUILD:-$PWD/build}
PY=$CG_BUILD/venv/bin/python

# --- 準備(初回だけ)---
if [ ! -x "$PY" ]; then
  python3.13 -m venv "$CG_BUILD/venv"
  "$PY" -m pip install -q -r requirements.txt
fi
fetch() {  # <npm のパッケージ> <置き場所>
  [ -d "$2" ] && return
  local tmp; tmp=$(mktemp -d)
  (cd "$tmp" && npm pack --silent "$1" && tar xzf ./*.tgz)
  mv "$tmp/package" "$2" && rm -r "$tmp"
}
fetch ara3d-data@1.4.0 "$CG_BUILD/data"                       # 人体・まつ毛・服の型紙(CC0)
fetch @expo-google-fonts/noto-sans-jp@0.4.4 "$CG_BUILD/fonts" # 部屋の印刷物の書体(OFL)
[ -f "$CG_BUILD/cache/eyes_red.png" ] || "$PY" pictures.py

# --- レンダリング(2 本並行)---
render() {
  local log=$CG_BUILD/render/${1//:/_}.log
  if "$PY" render.py "$1" > "$log" 2>&1; then echo "完了 $1"; else echo "失敗 $1 (ログ: $log)"; return 1; fi
}
export -f render; export PY
mkdir -p "$CG_BUILD/render"
if [ $# -eq 0 ]; then
  render anchors   # 全員を一度組み立てるので、布と髪の計算もここで済む
  set -- who:{self,tanaka,sato,suzuki,takahashi,watanabe} who:sato:back who:watanabe:{dark,red} who:tanaka:third \
         room:{study,living,window,door,shelf,dark} room:window:night chair:{study,dark} plant figure
fi
printf '%s\0' "$@" | xargs -0 -P 2 -I{} bash -c 'render {}'

# --- まとめて src/studio/cg/ へ ---
"$PY" atlas.py
