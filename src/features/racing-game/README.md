# Racing Game（レーシングゲーム）

## 概要

トップダウンビューのレーシングゲーム。
チェックポイントを通過してラップタイムを競う。
環境に応じたデコレーション生成やパーティクルエフェクトで臨場感を演出。

## ゲームモード

| モード | 説明 |
|--------|------|
| ソロ | 1人でタイムアタック |
| 2人対戦 | ローカル2人対戦 |
| CPU対戦 | CPUと対戦（難易度3段階） |
| キャンペーン | 全8ステージを順に攻略するステージクリア型モード |

開くと「CPU対戦」が選ばれていて、スタートを1回押せば始まります。ソロと2人対戦は、スタートの上のボタンで切り替えます。コース・速さ・周回・色・カードは「設定」に畳んであります。

結果の画面には、2台のタイム・差・最速ラップ・各周のタイムを並べます。レースは先にゴールした車が出た時点で終わるので、負けた車のタイムは「勝った車が同じ所を通ってからの時間」を足した見積もりで、「約」を付けます。「もういちど」は同じ設定ですぐに走り直します。

自由対戦のベストタイムは、コース・周回数・速さの設定ごとに localStorage に残します。速さを区別せずに残していた頃の記録は消さず、「以前の記録（速さの区別なし）」として別の行に出します。

### キャンペーンモード

メニューの CAMPAIGN から起動する、制限時間制のステージ攻略モード:

- **全8ステージ**: ステージごとに固有のコース・難易度・持ち時間が設定され、クリアで次のステージが解放される
- **タイムシステム**: 初期持ち時間からのカウントダウン。チェックポイント通過でタイムボーナスが加算され、時間切れでミス
- **残機制**: 初期残機3。セッション内で引き継がれる
- **ランク判定**: クリアタイムに応じて GOLD / SILVER / BRONZE を判定。金に届かなかった時は「金まであと 0.8秒」と出す。取ったランクは、後で基準が変わっても下がらない
- **時間とランクの基準**: 金は内側を攻めた走り、銀は道の真ん中を走った走りの、それぞれ約 1.1 倍。ステージ 3 からは、何も押さないと時間切れになる。どのステージも `__tests__/integration/stage-balance.test.ts` が画面なしで走らせて確かめる
- **分岐ルート**: ステージ 3 / 5 / 8 では、走る前に A / B の2つのルートから選ぶ。コースが変わり、持ち時間とランクの基準もルートごとに違う。ベストタイムもルートごとに残る。最後に選んだルートをステージセレクトに表示する
- **HARD**: 全8ステージをクリアすると、ステージセレクトで選べる。どのステージからでも走れる。持ち時間は 0.9 倍、ランクの基準は 0.95 倍（チェックポイントの延長は同じ）で、記録は NORMAL と別に残る
- **進捗の永続化**: ベストタイム・ランク・選んだルート・解放ステージを、難易度ごとに localStorage に保存。ルートと HARD が無かった頃の保存も読める（分岐ステージの記録は A ルートのものとする）
- **エンディング**: ステージ 8 をクリアするたびに、独白とステージの記録を表示する（HARD は8ステージがそろった時）。OPTIONS の REPLAY ENDING で見直せる
- **OPTIONS**: 音量、画面に走査線を重ねる CRT 表示、エンディングの見直し、進捗の消去

## 操作方法

### 2人対戦

| 操作 | P1 | P2 |
|------|----|----|
| 旋回 | A / D | ← / → |
| ドリフト | 左Shift | 右Shift / Enter |

### CPU対戦・ソロ

| 操作 | キー |
|------|------|
| 旋回 | A / D または ← / → |
| ドリフト | Space |

### 共通操作

- **P**: ポーズ / 再開（キャンペーンも同じ）
- **ESC**: レース中 → ポーズ / ポーズ中・リザルト画面 → メニューに戻る（キャンペーンではステージセレクトに戻る）

### タッチ操作

自由対戦でもキャンペーンでも使えます。ボタンは、幅 1024px 未満の画面と、マウスの無い機器（横向きのタブレットなど）で出ます。

| 操作 | ボタン |
|------|------|
| 旋回 | ◀ / ▶ を押している間 |
| ドリフト | 旋回しながら DRIFT を押し続け、離すと加速 |
| ポーズ | ⏸ |
| カードの選択 | カードをタップ |

2人対戦では、タッチのボタンは P1 だけを動かします。

スマートフォンやタブレットは縦向きで遊んでください。横向きでは、コースとボタンが1画面に収まらず、スクロールが必要です。

## 主な機能

### コース

フォレスト / シティ / マウンテン / ビーチ / ナイト / スノー / キャニオン / ハイウェイ

各コースに固有の環境エフェクト（摩擦係数変化、ビジュアルエフェクト）が適用されます。
シティとスノーは路面が滑り、ドリフト中に車が横へ大きく流れます。同じ操作でも内側へ深く切り込めます（スノーのほうが大きい）。

### ドリフトシステム

ハンドブレーキ + 旋回でドリフトを開始。継続時間に応じてドリフトブーストが蓄積され、ドリフト終了時に加速ブーストが発動します。車の下に、ドリフト中は「DRIFT!」、加速している間は「DRIFT BOOST!」と出ます。

### HEAT システム

壁や相手車両との接近でHEATゲージが蓄積。MAXまで貯まると自動でブーストが発動します。

### ドラフトカードシステム

- ラップ完了時にカード3枚を提示、1枚を選択して次のラップに効果を適用（カードのタップでも選べる）
- カードの配置と文字の大きさは、Canvas の表示幅で3通りに変わる（PC・横持ち・縦持ち。`infrastructure/renderer/draft-layout.ts`）。縦持ちではカードを縦に積み、選んでいる間は HUD を隠す
- 選んでいる間は、レースとラップの時間を止める
- スピード系（5枚）、ハンドリング系（4枚）、防御系（3枚）、特殊系（2枚）の全14枚
- レアリティ: R / SR / SSR（出現確率に差あり）
- CPUモードではCPUが自動選択し、選択カードが通知バナーで表示されます。CPU は、コースの曲がりの多さ・順位・相手との距離・1周の時間から、次の周が最も速くなるカードを見積もって選びます（`domain/card/card-evaluation.ts`）。難易度が低いほど、見積もりを使わずに適当に選ぶことが増えます

### カード効果の適用

以下のカード効果がゲームロジックに反映されます:

| 効果 | 説明 |
|------|------|
| speedMultiplier | 最高速度倍率 |
| accelMultiplier | 加速力倍率 |
| turnMultiplier | 旋回速度倍率 |
| driftBoostMultiplier | ドリフトブースト倍率 |
| wallDamageMultiplier | 壁ダメージ軽減 |
| heatGainMultiplier | HEAT蓄積速度倍率 |
| shieldCount | 衝突無効化回数（壁の減速、または車に押されること。どちらもドリフトが切れない） |
| duration | 効果が続く秒数（ロケットスタートの3秒） |
| slipstream | 相手の真後ろ（車間80未満・左右45度以内）にいる間だけ速度が上がる |
| drift_master | ドリフトを始められる最低速度 -20% |
| aero | ドリフトで曲がっている間の減速 -30% |
| recovery_boost | 壁に当たったあと、0.15 の加速が0.3秒かけて弱まる |

ソロとキャンペーンではカードを配りません。全14枚が説明文どおりに効くことは `__tests__/integration/all-cards.test.ts` で確かめています。カードを足したり説明を変えたりする時は、ここに確かめ方も足します。

### ハイライトシステム

レース中の特筆すべきプレイを自動検出し、スコアとして集計:

- ドリフトボーナス / HEAT ブースト / ニアミス / 追い越し / ファステストラップ / フォトフィニッシュ

集計するのは人が運転した車だけです。CPU の分は合計にも通知にも出しません。追い越しは、区間の途中まで含めた進み具合（`domain/race/race-progress.ts`）で比べ、後ろにいた車がはっきり前へ出た時に1回だけ数えます。

### 壁衝突処理

段階的な減速ペナルティとスライドベクトル方式の壁処理を採用。壁に接触し続けると自動的にトラック上にワープして復帰します。角の外へ飛び出したときは、角の先の区間の向きへ戻します。

## 技術詳細

### ファイル構成

4つの層（domain / application / infrastructure / presentation）で構成:

```
src/features/racing-game/
  manifest.ts             # 登録情報（パス・題名・カード画像・ページの読み込み）
  assets/                 # 一覧のカード画像
  domain/                 # ドメイン層（純粋関数と定数、外部依存なし）
    player/               #   プレイヤー（player, player-factory, drift, heat, cpu-strategy）
    race/                 #   レース進行（checkpoint, lap-counter, collision, rank, lives, time-limit,
                          #   stage, stage-catalog, stage-progress, campaign-progress, race-progress, difficulty 等）
    track/                #   トラック（course, course-effect, track, wall-physics）
    card/                 #   ドラフトカード（card-catalog, card-effect, card-evaluation, deck）
    highlight/            #   ハイライト検出（event-detector, highlight）
    effect/               #   粒子・火花・紙吹雪の型と1フレーム更新
    shared/               #   共通ユーティリティ（math-utils, random, assertions）
  application/            # アプリケーション層
    frame-stepper.ts      #   描画の間隔から進める回数を決める（画面の更新頻度によらず1秒60回）
    game-clock.ts         #   ポーズ中に進まない時計
    collect-player-inputs.ts #  自由対戦の入力収集
    draft-processor.ts    #   自由対戦のカード選択
    game-orchestrator.ts  #   キャンペーンの進行（race-handler, draft-handler, input-processor, orchestrator-state）
    campaign-runtime.ts   #   キャンペーンのステージ内の状態
    ports/                #   外部依存の抽象（renderer, audio, input, storage, campaign-progress）
    use-cases/            #   ユースケース（キャンペーンの campaign-tick, handle-stage-clear 等と、自由対戦の best-times）
  infrastructure/         # インフラ層
    renderer/             #   Canvas 描画（canvas-drawing はコースと車、decoration・draft・effect・hud-drawing は
                          #   飾り・カード選択・粒子や天気・HUD と通知）、effect-factory, canvas-renderer
    audio/                #   Web Audio（sound-engine, web-audio-engine, campaign-se-engine）
    input/                #   キー入力（keyboard-adapter, draft-keys）
    storage/              #   localStorage（score-repository, campaign-progress-repository）
  presentation/           # プレゼンテーション層
    RacingGamePage.tsx    #   ページ（manifest.ts から読み込まれる入口）
    RacingGame.tsx        #   自由対戦の画面。キャンペーンへの切り替えも行う
    free-race/            #   自由対戦のレースの状態（race-session）と、1フレームの進行・カード選択・描画
    RacingGameCampaign.tsx#   キャンペーンの画面
    hooks/                #   use-input, use-idle, use-campaign-session, use-campaign-game-loop
    components/           #   MenuPanel, ResultPanel, VolumeControl, TouchControls（タッチ用のボタン）
      campaign/           #   キャンペーンの画面部品（StageSelectScreen, BranchSelectScreen, StageHud, EndingScreenFull 等）
  __tests__/              # 層をまたぐテスト（integration/）とテスト用の補助（helpers/）
                          # 単体テストは対象のファイルの隣に置く
```

ゲームループは2つあります。自由対戦は `RacingGame.tsx` のループ、キャンペーンは `game-orchestrator.ts` です。車の動き・壁・HEAT・カードなどの計算は、どちらも `domain/` の同じ関数を使います。CPU のドリフト中の舵・ラップの判定・画面の揺れ方などは、2つのループで違います。

### 状態管理

- React Hooks（`useState`, `useRef`, `useEffect`）
- カスタムフックによるゲーム状態管理
- ゲームループ内の変数は `useRef` で管理し、React の再レンダリングとの依存を最小化

### 使用技術

- **Canvas 2D**: トップダウン描画
- **Web Audio API**: エンジン音・衝突音の動的生成
- **パーティクルシステム**: スパーク、紙吹雪、ドリフトスモーク
- **デコレーション生成**: コースに応じた環境オブジェクト（木、建物、山、ビーチ、雪）
