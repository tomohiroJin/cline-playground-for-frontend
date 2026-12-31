# KEYS & ARMS

## 概要

Game & Watch 風のアクションゲームを React コンポーネントとして完全移植した版です。
元の HTML ファイル（2,522行）のゲームロジックを、ルール・進行・音・描画に分けて収めています。
React は Canvas と仮想パッドを置き、キー入力をエンジンへ渡す薄いラッパーです。

## 配置構成

```text
src/features/keys-and-arms/
  manifest.ts                 # 登録情報（パス・題名・説明・カード画像・注意書き・フォント）
  assets/card.webp            # 一覧のカード画像
  domain/                     # ルールの部品（React・Canvas・音・保存に触れない）
    types/                    #   状態・配置・パーティクルの型
    constants.ts              #   画面の広さ・時間・各ステージの配置・パーティクル設定
    difficulty.ts             #   ループごとの難易度
    cave-layout.ts            #   周ごとの洞窟の配置（鍵の部屋と部屋の名前）
    math.ts                   #   乱数・範囲の計算
    assert.ts                 #   デバッグ用アサーション
    game-state.ts             #   ゲーム全体の初期状態
    records.ts                #   遊んだ記録の型と、良くなった項目の取り込み
    initial-*-state.ts        #   ステージごとの初期状態（cave / prairie / boss）
    transition.ts             #   画面切替の状態前進
    boss-helpers.ts           #   ボスステージのプレイヤー座標
  application/                # ゲームの進行（描画・音・保存は型だけを知る）
    ports/                    #   音・保存・パーティクル・ステージ・ステージ遷移の型
    game-tick.ts              #   1ティックの更新（画面ごとの状態マシン）
    game-flow.ts              #   ビート進行・ダメージ・画面切替の開始
    start-game.ts             #   ゲーム開始（GOD MODE の判定を含む）
    next-loop.ts              #   次の周へ進む
    input.ts                  #   キー入力の状態とアクションキーの定義
    stage-tips.ts             #   初めてのステージの前に出す要点と、周ごとの予告
    stage-logic-context.ts    #   ステージのルールが受け取る依存
    stages/*-logic.ts         #   各ステージの初期化と更新（cave / prairie / boss）
  infrastructure/
    audio.ts                  #   効果音・BGM（Web Audio API）
    storage-repository.ts     #   ハイスコアと遊んだ記録の保存（localStorage）
  presentation/
    KeysAndArmsPage.tsx       # ページ
    KeysAndArmsGame.tsx       # React ラッパー（Canvas + 仮想パッド）
    KeysAndArmsGame.styles.ts # スタイル定義
    engine.ts                 # 各部品の組み立てと描画ループ
    engine-context.ts         # 画面・描画が受け取る依存
    canvas/                   # Canvas 描画の共通部品（配色・スプライト・HUD・エフェクト・パーティクル）
    screens/                  # タイトル・操作ガイド・ゲームオーバー・エンディング・トゥルーエンド
    stages/                   # 各ステージの背景と描画（cave / prairie / boss）。*-stage.ts がルールと描画を組み立てる
  __tests__/
    helpers/                  # テスト用エンジン・モック・決まった方針で遊ぶボット
    integration/              # ステージをまたぐ統合テスト
```

単体テストは対象と同じフォルダに `*.test.ts(x)` で置きます。

## 実装方針

- 依存は `EngineContext` にまとめて渡す。ステージのルールには描画を含まない `StageLogicContext` だけを渡す
- 更新は 30 ティック/秒、描画は `requestAnimationFrame` ごと。画面切替の残り時間・スコアの表示・パーティクル・エンディングの時間は描画側で進む
- localStorage キー `kaG` でハイスコア保存（元実装と同一）
- localStorage キー `kaG-records` で遊んだ記録を保存（最高到達周・真エンド到達・ノーダメージでクリアした周の数・最大コンボ）。
  良くなった時点で書き込む。GOD MODE での記録も、ハイスコアと同じく残る
- 左右の矢印（←→）は、`canvas/rendering.ts` が図形で描く。配信される `Press Start 2P` に ↑↓ はあるが ←→ が無いため
- フォント `Press Start 2P` は `manifest.ts` の `font` で指定し、ゲームのページを開いたときに読み込む

## 操作方法

| キー | 動作 |
|------|------|
| ←→↑↓ | 移動 |
| Z / スペース / ACT ボタン | アクション（拾う、攻撃、設置） |
| P / PAUSE ボタン | ポーズ / 再開 |
| ESC / RST ボタン | タイトルに戻る（プレイ中は確認あり） |
| ↑（タイトル画面） | 操作ガイド表示 |

### 各ステージの操作

- **CAVE（洞窟）**: ←→↑↓で移動、Zで鍵を拾う/置く、Z長押しでケージ開放
- **PRAIRIE（草原）**: ↑→↓で攻撃方向、←でガード、コンボで高スコア
- **CASTLE（城）**: ←→で移動、Zで宝石設置、↑でシールド、↓でカウンター

### 草原の決まり

- コンボ4で、次の攻撃が3レーンすべてに届く（スウィープ）。空振りするとコンボは切れる
- 空振りすると騎士がよろけ、次の攻撃まで半拍待つ（1周目は4分の1拍）。その間もガードは使える。
  当てたときは待たずに次を打てる。長さは `domain/difficulty.ts` の `grassWhiffStagger`
- ガードは1ステージ3回まで。補充はない
- 5体倒すごとにシールドを1つ得て（最大4つ）、城へ持ち越す

### 城の決まり

- 宝石を決まった個数まで置いた瞬間に、先に置いた宝石のどれかへ腕が1本、反撃の届く段階（3）まで伸びる。
  戻って弾くか、盾を張るか、急いで次を置くかを選ぶ。1周目は4個目だけ、2周目からは2・4・5個目
  （`domain/difficulty.ts` の `bossLungeAt`）
- 盗まれて置き直しても、同じ個数では2度伸びない

### 周ごとに変わること

- 鍵を守る仕掛け（檻・コウモリ・ミミック）が、3つの部屋を周ごとに入れ替わる。3周で一巡する
- 4周目から、草原に鎧の敵が出る。1撃目は鎧が割れて1歩下がるだけで、2撃目で倒れる。
  スウィープとガードなら1撃で倒せる。割合は9周目まで増える（`domain/difficulty.ts`）
- 罠の周期・腕の速さと休み・拍の長さの下限は、数周で頭打ちのまま変えていない

### 記録とスコアの表示

- タイトルに、ハイスコアと遊んだ記録を出す
- 画面上部の `NO DAMAGE` は、その周で一度も傷ついていない間だけ点灯する。点灯したまま城をクリアすると 10000×周 の加点
- ゲームオーバー画面に、ステージ別の得点の内訳を出す

### 案内の出し方

- 画面の案内は、キーと画面のボタンの両方の名前で書く（`Z/ACT`・`ESC/RST`・`P/PAUSE`）
- 各ステージの前の切替画面で、要点を1行出して2.5秒止まる（`Z/ACT` で飛ばせる）。同じ要点は、ページを開いている間は1回だけ

## 注意事項

- **音声あり**: Web Audio API による効果音・BGM が再生されます
- **フラッシュ演出あり**: ダメージ時やビートパルスで画面が点滅します

## デバッグ / 隠しコマンド（GOD MODE）

タイトル画面で隠しコマンドを入力すると、HP を増やした状態でゲームを開始できます。

1. **タイトル画面で**キーボードから `j` → `i` → `n`（"jin"）と入力する
2. 画面に **`— GOD MODE —`** と表示されればチート有効
3. **任意の開始キー（Z / スペース / Enter）** でゲームを開始すると、HP / 最大HP が `3` → `20` になる

- 判定ロジック: `application/start-game.ts`（`cheatBuf.endsWith('jin')` → `hp = cheat ? 20 : 3`）
- 入力蓄積: `application/game-tick.ts` の title 節（a〜z のキー入力を `game.cheatBuf` に蓄積。アクションキーは除外）
- 仮想パッドでは a〜z を入力できないため、**物理キーボード必須**

## 既知の問題

### （解消済み）GOD MODE が `z` 開始だと発動しなかった問題

以前は開始キー `z` が cheat 蓄積ループ（a〜z）に混入し、`z` 開始で `game.cheatBuf` が
`jin` → **`jinz`** になって GOD MODE が発動しないバグがあった。
`application/game-tick.ts` の cheat 蓄積ループで `isActionKey`（`application/input.ts` の単一定義）により
アクションキーを除外し、**`z`/`スペース`/`Enter` のいずれの開始でも発動するように修正済み**。

- **検証**: `__tests__/integration/god-mode.test.ts` が z/スペース/Enter での発動を実行可能な形で固定
- **発生源**: 2026-06 の状態管理リファクタリング以前から存在した既存バグ（当該リファクタとは無関係）

## 起動URL

- `/keys-and-arms`
