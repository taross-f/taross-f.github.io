# 定例会議 (Teirei Kaigi)

8番出口インスパイアの「ビデオ会議異変探し」ゲーム。claude.ai上でプロトタイピングしたものをこのリポジトリに移管した。

## コンセプトとルール

- 毎日の日次定例会議(Zoom風UI)に出席する。月〜金の5日制(通常モード `mode === "campaign"`)。
- **異変を感じたら、即「退出」ボタン。異変がなければ、35秒の会議に最後まで残る。**
- 判定: 異変あり+退出=正解 / 異変なし+完走=正解 / それ以外=失敗で月曜に戻る。
- 8番出口の「進む/引き返す」の二択を「退出する/残る」に写像している。ボタンは退出ひとつだけ。
- **正解時に異変名は伏せる**(8番出口同様、答えは教えない)。何の異変だったかは図鑑でのみ開示する。
- **エンドレスモード(`mode === "endless"`)**: 金曜まで完走(クリア)した人だけタイトルから解放される。クリア概念なしで会議が続き、連続正解数(`streak`)を競う。1度でも判定を誤るとゲームオーバー。自己ベストは `localStorage`(`tk_endless_best`、`loadEndlessBest`/`saveEndlessBest`)に永続化し、終了画面(`phase === "endlessover"`)で表示する。曜日ラベルは `DAYS[dayIdx % DAYS.length]` で循環表示し、ヘッダに `∞ streak` を出す。`succeed`/`fail` が `stateRef.current.mode` で分岐する(通常: 金曜クリア/月曜リスタート、エンドレス: streak加算/終了)。図鑑への記録はエンドレスでも行う。

- **エンドレスは決定論出題**: 通常モードは `Math.random()` で出題するが、エンドレスは **seed由来の決定論列**で出題する(`src/endlessCore.js` の `generateSequence(seed, n)` を `startEndless` で先読みして `seqRef` に保持、`startMeeting` は `seqRef.current[day]` を参照)。これはサーバ側のスコア検証を可能にするための設計。出題プールはランごとに空から始まる自己完結式で、`localStorage` の `tk_used_anomalies`(通常モードのローテーション)には依存しない。図鑑記録(`tk_discovered_anomalies`)はエンドレスでも従来どおり行う。`startMeeting` は `seqRef.current` の有無で通常/エンドレスを判別する(`mode` stateのタイミングに依存しないため確実)。`joinFromTitle` は `seqRef`/`runRef` を null クリアして通常モードに戻す。

- **オンラインランキング(チート対策つき)**: エンドレスの `streak` を Cloudflare Worker + D1 でランキング化する。**スコア値は送らず、各ラウンドの操作ログ(`{action: "leave"|"stay", elapsedMs}`)を送り、サーバが seed 列に突き合わせて streak を再計算する**ことでチートを防ぐ。実装は `worker/`(`README.md` にデプロイ手順)。決定論コア `src/endlessCore.js`(`generateSequence`/`replay`/`minPlayMs`/`ANOMALY_IDS`)を**クライアントとWorkerで共有**する。`ANOMALY_IDS` は `ANOMALIES.map(a => a.id)` の正本で、起動時(DEV)に一致を検証する — **異変を追加したら `endlessCore.js` の `ANOMALY_IDS` 末尾にも追記し、Workerを再デプロイすること**(順序を変えると乱数列が変わり既存記録と互換が壊れる)。
  - **クライアント**: `startEndless` で `GET /session`(署名付き seed)を取得 → `runRef = {seed, sid, iat, sig, inputs[], roundStartMs}`。各ラウンドの判定時に `recordEndlessInput()` で操作ログを追記。ゲームオーバー時に `submitScore()` が `POST /submit`。終了画面で名前入力(`tk_player_name`)・自分の順位・上位10件を表示。`submitState`(idle/submitting/done/error/offline/invalid)でUIを出し分ける。`streak === 0` は登録対象外。
  - **APIエンドポイント**は `import.meta.env.VITE_RANKING_API` で注入(`RANKING_API` 定数)。**未設定なら自動でオフライン**(ローカル乱数seedで遊べるが順位は送らない)。本番反映には Worker デプロイ後の URL で `VITE_RANKING_API=... npm run build` し直し、`apps/teirei-kaigi/` を差し替える必要がある。
  - **サーバ検証**(`worker/index.js`): ① HMAC署名で seed 改ざんを検出(鍵は Worker のシークレット `HMAC_SECRET` のみ)② `sid` の UNIQUE 制約で二重送信を遮断 ③ `replay()` で操作ログを再生し streak を再計算(途中失敗・末尾以外の不正解・型/範囲を弾く)④ 信頼できる経過時間(発行 `iat` 〜 送信 `now`)と操作ログの所要時間を突き合わせ、瞬間周回(`too_fast`)を拒否。`stay`(完走)は実時間約35秒必須。**限界**: クライアント描画ゲームの性質上、画面データを読む自作ボットは完全には防げない。本実装が潰すのはスコア捏造POSTと瞬間周回(=現実的なチートの大半)。

## アーキテクチャ

- `src/TeireiKaigi.jsx` にゲーム本体(単一コンポーネント、依存はReactのみ)。会議タイルの映像(人物と部屋)の描画は `src/scene.jsx` に分けている(下記)。
- `src/sound.js` にサウンドエンジン。**Web Audio APIでファミコン風効果音を都度合成**(矩形波/三角波オシレータ)。音声ファイルは持たない=依存・アセットゼロを維持。ブラウザの自動再生制限のため `ensureAudio()` をユーザー操作中(「会議に参加」/サウンドトグル)に呼んで初期化する。ON/OFFは `localStorage`(`tk_sound`)に永続化。効果音: ボタンクリック/退出/会議参加/正解/失敗/全クリア/カウントダウン、および**字幕に同期したテキスト送り音**(`playCaption`、沈黙「……」時は `playSilence` の不穏な単音)。字幕音は異変の有無で変えない(早期に異変を悟らせないため)。
- 異変は `ANOMALIES` 配列で宣言的に定義。各異変は `buildView()` が生成するビューモデル(参加者リスト、会議名、字幕、時計、退出ボタンのラベル等)への変換関数 `apply(v)` として実装する。**新しい異変はこの配列に追加するだけで組み込まれる。**
- 1ランで同じ異変は再出現しない(`usedAnomalies`)。異変出現率は `ANOMALY_RATE = 0.66`。
- **異変図鑑(コレクション)**: 一度でも正しく見破った異変を `localStorage`(`tk_discovered_anomalies`)に永続記録する。`usedAnomalies`(全種揃うとローテーションのためリセットされる)とは独立で、図鑑はリセットしない。読み書きは `loadAnomalyIdList`/`saveAnomalyIdList` に集約し、追記は `recordAnomalyId` ヘルパで used/discovered 両方に行う。タイトル画面の「異変図鑑」ボタンから一覧(`phase === "anomalies"`)へ遷移し、未発見は「？？？」で伏せる。**この図鑑ボタンは金曜まで完走(クリア)した人にだけ表示する**。クリア済みは `localStorage`(`tk_cleared`)に永続記録し(`loadCleared`/`saveCleared`、state は `cleared`)、`succeed()` で金曜到達時に立てる。図鑑への入口はこのボタンだけなので、ボタンを隠せば未クリア者は `anomalies` フェーズに到達できない。**全種類(`ANOMALIES.length`)を見破ると `allDiscovered` が真になり、タイトルと図鑑にトロフィー(`TrophyIcon`)の「全異変 制覇」表示が出る。**
- **会議タイルの映像(`src/scene.jsx`)**: 人物(`Avatar`)と部屋(`RoomBackground`)をSVGのフラットなイラストで描く。依存・アセットゼロは維持。
  - 人物は輪郭・耳・首・肩・服・前後2層の髪で人の形にしている。参加者ごとの描き分けは `BASE_PARTICIPANTS`/`SELF`(`src/participants.js`)の `hair`(髪型)・`hairColor`・`outfit`(服)・`room`(部屋)・`lips`・`browWidth`。肌は `skin`、服の地色は `shirt`。
  - OGP画像(`scripts/gen-ogp.mjs`)も同じ `scene.jsx` と `participants.js` を vite 経由でサーバーレンダリングして描く。会議画面の見た目を変えたら `npm run gen:ogp` で OGP も作り直す(アプリアイコンは小さすぎて人物が潰れるため、旧来の丸い頭のまま)。
  - 部屋は参加者ごとに固定: 田中=書斎(本棚)、佐藤=リビング(ポスター・観葉植物・ランプ)、鈴木=窓辺(ブラインド)、高橋=廊下へのドアが半開き(`shadow`/`approach` の人影はこの廊下に立つ)、渡辺=壁付けの棚、あなた=夜の自室(カーテン)。部屋はわずかにぼかし、周辺減光をかけて人物と奥行きを分ける。
  - まばたき・口パク・頭のわずかな揺れ(`tk-sway`)はCSSアニメーション。silence 異変では揺れもその姿勢のまま止まる。flip 異変は名前ラベル以外の映像(部屋ごと)を上下反転する。
  - 異変フック(参加者のプロパティ): 人物は `eyeColor`(目の色)・`thirdEye`(額の目)・`neckStretch`(首が伸びる)・`turnAwayAt`(この進行度から後ろ姿 `BackOfHead`)、部屋は `shadow`/`approach`(高橋のドア)・`wither`(佐藤の植物)・`dusk`(鈴木の窓)。`Tile` 側で `grow`・`redden`・`fade`(人物レイヤーの opacity)を扱う。
  - **部屋の小物に異変を仕込むときは、縦長タイル(スマホ)でも写る位置か確認する**。`MIN_ASPECT` では x≈35〜125 しか写らず、田中の本棚の大半・佐藤のランプ・渡辺の写真立て・高橋のカレンダー左半分は見えない。そこに置くとデスクトップでしか気づけない不公平な異変になる。数px の小物の中身(カレンダーの日付など)の変化も判別できない。
  - 座標系は高さ120・人物の中心 x=80。タイルの縦横比に合わせて viewBox の横幅だけを変える(`sceneViewBox`)ので、横長タイルでは部屋が左右に広く、縦長タイルでは肩が切れて写る。部屋は x=-30..190 まで描いてあり、`MIN_ASPECT`(3:4)〜`MAX_ASPECT`(16:9)のどの比率でも端が切れない。
- **ギャラリーのレイアウト(`Gallery`/`galleryLayout`)**: Zoom 同様、タイルの縦横比を `MIN_ASPECT`〜`MAX_ASPECT` に保ったまま最も大きく並ぶ列数を、コンテナの実寸(ResizeObserver)から選ぶ。CSS grid の `1fr` 行で埋めていた頃は横長画面でタイルが縦長に伸び、顔が極端に拡大されていた。参加者が増える(`extra`/`joiner`)と実際の会議アプリと同じく並びが組み直される。

## 異変の3層構造(重要な設計判断)

1. **最初から存在する系**: 名前の漢字違い(渡辺→渡部)、会議名「日次定例」→「目次定例」、知らない参加者、映像反転、ミュート外れ、背景の人影、レコーディング表示、自分の名前が「私」、顔色、渡辺の目が赤い(`eyeColor`)、時計10:66、参加者数表示、全員「田中」、字幕逆さ、退出ボタンが「脱出」、佐藤が一度もまばたきしない(`frozenEyes`)、渡辺が自分の部屋にいる(`myroom`, 渡辺の `room` を自分と同じ `dark` に)
2. **時間経過で現れる系**: 司会の発言が不気味になる(3つ目の字幕、約10秒後から)、ミュート中なのに自分の口が動く(`selftalk`, t>0.4)、途中で知らない参加者が入室(`joiner`, t≥0.45)、全員が静止してこちらを見て字幕が「……」になる(`silence`, t≥0.55)、残り時間表示が途中から増えていく(`timerup`, 表示が0:17で折り返す。実時間は進行)、佐藤が途中から後ろを向く(`turnaway`, t≥0.5。字幕は普通のままなので silence より気づきにくい)
3. **じわじわ進行する系**: 佐藤の顔が肥大化(scale = 1 + 1.6·t²)、鈴木の画面が赤く染まる(opacity = 0.65·t^1.5)、高橋の背景の人影が手前に近づく(`approach`, translate/scale を t² で進行)、田中の額に第三の目がゆっくり開く(`thirdEye`, ry を t² で開眼)、自分の姿が薄れて後ろの部屋が透ける(`fade`, opacity = 1 − 0.85·t²)、高橋の首が伸びる(`neck`, 頭を 20·t² 持ち上げ首を延ばす)、佐藤の後ろの植物が枯れる(`wither`, 葉の色と垂れ角を t²)、鈴木の窓の外が夜のように暗くなる(`dusk`, 窓と部屋の暗さを t²)

進行カーブを二乗/1.5乗にしているのは意図的。線形だと序盤で気づけてしまう。前半「気のせいか?」→後半加速、が狙い。2層・3層の存在により「異変がなさそうでも最後まで疑い続ける」緊張が生まれ、異変なしの日の待ち時間が退屈にならない。**バランス調整時はこの構造を壊さないこと。**

## アナリティクス(GA4)

`index.html` で gtag.js(`G-HHQ0669BP8`)を読み込み、`TeireiKaigi.jsx` の `track(name, params)` ヘルパからイベントを送信する。`window.gtag` が無い環境(vite開発時・トラッキング拒否)では黙って無視される。送信イベント:

- `game_start` — タイトルの「会議に参加」でゲーム開始
- `leave_click` — 退出ボタンタップ(`day_index`, `has_anomaly`)
- `meeting_result` — 1日の判定結果(`result`=success/fail, success時 `method`=leave/stay, fail時 `reason`=stayed/wrong, `day_index`, `anomaly_id`)
- `anomaly_discovered` — 異変を初めて見破った(`anomaly_id`)
- `all_discovered` — 図鑑コンプリート(全異変制覇)の瞬間
- `game_clear` — 金曜まで到達してクリア
- `sound_toggle` — サウンドON/OFF(`state`)
- `view_anomalies` — 異変図鑑を開いた
- `endless_start` — エンドレスモード開始(タイトル/終了画面の「もう一度」)
- `endless_end` — エンドレス終了(`streak`=連続正解数, `best`=自己ベスト)
- `ranking_submit` — ランキング送信結果(`result`=ok/error/invalid, ok時 `streak`/`rank`)
- `back_to_title` — タイトルへ戻る(`from`=clear/anomalies/endless)
- `share_click` — Xシェアボタン(公式ウィジェット)でポスト(`from`=title/clear/endless, `method`=widget(widgets.js変換後)/plain_link(未変換のフォールバックリンク))
- `affiliate_click` — タイトル下部 Special Thanks の着想元リンク(8番出口/8番乗り場)タップ(`product`=exit8/platform8)

**注意**: 新しいボタン・状態遷移を足したら、対応する `track()` 呼び出しも追加する。デプロイには `index.html` 同様、ビルド成果物の差し替えが必要(下記)。

## デプロイ

- 公開先: `taross-f/taross-f.github.io` の `apps/teirei-kaigi/`(URL: https://taross-f.github.io/apps/teirei-kaigi/)
- `vite.config.js` の `base` は `/apps/teirei-kaigi/` 設定済み。
- `npm run build` → `dist/` の中身を上記パスにコミット、またはGitHub Actionsで自動化。

## バックログ(優先度順)

1. OGP画像の追加(Xでのシェア導線。index.htmlのog:imageが未設定)
2. アバターの差し替え: SVGのフラットなイラスト(`src/scene.jsx`)→AI生成の実写風静止画+ループ動画。**不気味さの8割はここで決まる**
3. ~~サウンド~~ → ファミコン風効果音を実装済み(`src/sound.js`)。残: 司会の声・環境ノイズ・異変時の環境音の違和感など、より没入的な音響は今後の課題
4. 異変の難易度バランス検証(「まばたき同期」「参加者数表示」は気づきにくすぎる可能性)
5. 類似先行作の調査(Zoomホラーゲームが既にないかリリース前に確認)
6. ~~正解時に異変名を表示している(transition.detail)~~ → 伏せるよう変更済み(図鑑でのみ開示)
7. 音による異変(`sound.js` の合成エンジンを活かす。現状は異変が視覚に偏っている)
8. デイリーチャレンジ(日付シードで全員同条件 → シェア導線)
