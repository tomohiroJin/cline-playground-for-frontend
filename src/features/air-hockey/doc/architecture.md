# アーキテクチャ・技術詳細

## ファイル構成

```
src/features/air-hockey/
  manifest.ts               # 登録情報（パス・題名・カード画像・ページの読み込み）
  assets/                   # 一覧のカード画像
  domain/                   # ルール・データ・計算（React・Canvas・音・保存に触れない）
    types.ts                # 型定義
    constants.ts            # 定数（キャンバス、物理、CPU、フィーバー、カムバック、ゾーン境界）
    config.ts               # ゲーム設定（フィールド、アイテム、2v2 のゴールサイズ）
    physics.ts              # 衝突判定・反射・摩擦
    entities.ts             # パック・マレット・ゲーム状態の生成、重なりの解消
    items.ts                # アイテムの効果（6種）
    impact.ts               # 打撃の強さに応じた反応量
    comeback.ts             # 点差による補正（ゴールの幅・マレットの大きさ）
    puck-motion.ts          # パックの移動（速度ゾーン・磁力・脱出）とシールド
    fixed-step.ts           # 画面の更新回数に関わらず1秒60回進めるための計算
    fever.ts                # フィーバーの開始とパックの追加
    obstacles.ts            # 壊せる障害物の当たり判定と復活
    particles.ts            # 破片の生成と更新
    random.ts               # 範囲を指定した乱数（乱数の関数は呼ぶ側から受け取る）
    ai.ts                   # CPU AI（壁反射予測、プレイスタイル）
    character-ai-profiles.ts # キャラ別 AI プロファイル
    story-balance.ts        # AI プリセット・ステージ別バランス・味方 CPU の補正
    pair-match-logic.ts     # 2v2 のマレット一覧と AI 更新
    swing.ts                # マレットのひと振りの見分け（1回の打撃を何度も数えない）
    item-guide.ts           # 物を「通す／止める」の合図
    keyboard.ts             # キー割り当てと移動計算
    multi-touch.ts          # タッチの割り当て（2P / 2v2）
    characters.ts           # キャラクター定義・背景の対応表
    dex.ts / dex-data.ts    # 図鑑の解放判定・データ
    story.ts                # ステージの型・解放判定
    dialogue-data.ts        # 第1章と全ステージの一覧
    chapter2-dialogue-data.ts # 第2章
    get-stage-asset-urls.ts # 先読みする画像の一覧
    achievements.ts         # 実績の定義・判定
    unlock.ts               # フィールド / アイテムの解放条件
    difficulty-adjust.ts    # 連勝・連敗による難易度の提案
    player-record.ts        # 一人用の戦績と、実績の進み具合
    daily-challenge.ts      # デイリーチャレンジの生成
    match-rules.ts          # 試合のルール（ステージの調整・デイリーの特殊ルール・ペアマッチのゴール幅）
    match-stats.ts          # 試合の統計の記録
    audio-settings.ts       # 音量設定の型と初期値
    exit-confirm.ts         # 終了確認の文言
  infrastructure/
    audio/sound.ts          # 効果音・BGM（Web Audio API）
    device/                 # gamepad（Gamepad API）・haptics（振動）・perf-probe（性能計測）
    storage/                # localStorage の読み書き（ストーリー進行・図鑑・実績・解放・
                            #   連勝記録・戦績・音量・デイリー結果・チュートリアル・物の案内）
  presentation/
    AirHockeyPage.tsx       # ページ（manifest から読み込まれる入口）
    AirHockeyGame.tsx       # 画面の切り替えと、フック・画面部品の組み立て
    styles.ts               # styled-components
    design-tokens.ts        # ゲーム固有のデザイントークン（AH_TOKENS）
    i18n-strings.ts         # 表示文字列（AH_STRINGS）
    renderer/               # Canvas 描画
      renderer.ts           # 入口（draw-*.ts をまとめる）
      draw-field.ts / draw-mallet.ts / draw-puck.ts / draw-item.ts # 台・マレット・パック・アイテム
      draw-item-guide.ts    # 物を「通す／止める」のゴールの光と、初回の一言
      draw-effects.ts       # 演出（ゴール・セリフ・破片・衝撃波・フィーバー・コンボ）
      draw-overlays.ts      # 重ねる案内（カウントダウン・ポーズ・遊び方・知らせ）
    components/             # 画面と部品（タイトル・結果・VS・ダイアログ・図鑑など）
    game-loop/              # ゲームループの中身
      run-frame.ts          # 1フレームの処理の順番（まずここを読む）
      context.ts / types.ts # ループの間使い回す値・渡す値の型
      human-input.ts / opponents.ts # 人の操作・CPU の AI
      collisions.ts / items-step.ts / pucks-step.ts / goal-step.ts # 衝突・アイテム・パック・得点
      hit.ts                # パックを打ったときの反応（振って当てたときも、受けたときも通る）
      phases.ts             # 進行を止める場面（カウントダウン・ポーズ・強打の停止・ゴールの演出）
      input-preview.ts      # 更新の多い画面で、入力の位置にマレットを先に描く
      draw.ts / shake.ts / perf-overlay.ts # 描く順番・画面の揺れ・計測の表示
    hooks/
      use-game-loop.ts      # ゲームループの開始と停止、更新ごとに進める回数（1秒60回にそろえる）
      use-game-mode.ts      # モード・難易度・フィールド・キャラの選択状態
      use-game-handlers.ts  # 画面遷移のハンドラ
      use-screen-navigation.ts / use-ui-overlay-state.ts # 画面・オーバーレイの状態
      use-result-processing.ts # 試合後の記録・実績・解放・進行
      use-story-screen.ts / use-free-battle-screen.ts / use-pair-match-setup.ts # モード別の派生データ
      use-audio-manager.ts  # 音量設定と音の生成
      use-input.ts / use-keyboard-input.ts / use-multi-touch-input.ts / use-gamepad-input.ts # 入力
      use-character-dex.ts / use-image-preloader.ts / use-reduced-motion.ts
  test-helpers/             # テスト用の localStorage・Canvas のモック
```

テストは対象のファイルと同じ場所に `<対象のファイル名>.test.ts(x)` で置く。

### 層の決まり

- `domain/` は他の層を参照しない。乱数（`RandomFn`）と時刻は、呼ぶ側から受け取る。
- `infrastructure/` は `domain/` の型と初期値だけを参照する。
- `presentation/` のフックが `domain/` の計算と `infrastructure/` の読み書きを組み合わせる。`application/` 層は無い。

## 状態管理

- React Hooks（`useState`, `useRef`, `useEffect`）
- カスタムフック（`useGameLoop`, `useInput`, `useKeyboardInput`）でゲームループと入力を分離
- `useRef` でゲームループの状態をフレーム間で保持
- localStorage でハイスコア、実績、音量設定、アンロック状態、デイリーチャレンジ結果を永続化

## 2P 対戦のアーキテクチャ

### 入力分離

`keyboard.ts` で 1P（矢印キー）と 2P（WASD）のキーマッピングを分離:
- `PLAYER1_KEY_MAP`: 矢印キーのみ
- `PLAYER2_KEY_MAP`: WASD のみ
- `updateKeyboardStateForPlayer()`: プレイヤー別に独立したキー状態を管理
- `calculateKeyboardMovement()`: `playerSlot` に応じて Y 軸クランプ範囲を切替（1P: 下半分、2P: 上半分）

### ゲームループの 2P 分岐

```
gameMode === '2p-local' の場合:
  AI 更新をスキップ → WASD 入力で CPU マレット位置を更新
gameMode !== '2p-local' の場合:
  従来の CPU AI でマレット位置を更新
```

### レイヤー配置

| レイヤー | 2P 対戦関連 |
|---------|------------|
| domain | `PlayerSlot`・`TwoPlayerConfig` 型、`keyboard.ts`・`multi-touch.ts` |
| presentation | `useGameMode`（キャラ選択状態）、`useGameLoop`（2P 入力分岐・スコアと勝敗） |
| presentation/components | `CharacterSelectScreen`、`TitleScreen`（2P ボタン）、`ResultScreen`（2P 表示） |

## 使用技術

| 技術 | 用途 |
|------|------|
| Canvas 2D | リアルタイム物理演算＆描画 |
| Web Audio API | 効果音・BGM の動的生成 |
| 物理演算 | 衝突判定（円-円、円-壁）、反射、摩擦 |
| AI | 難易度に応じた CPU 戦略（Easy: ブレ＋低速、Normal: 予測＋積極性、Hard: 壁反射予測＋ポジショニング） |
| CSS Transform | 画面シェイク、レスポンシブスケーリング |

## テスト

| 対象 | 主な確認 |
|------|------|
| `domain/*.test.ts` | ルール・データの整合（物理、AI、アイテム、実績、解放、ストーリー） |
| `infrastructure/storage/*.test.ts` | 保存の往復、壊れたデータの扱い |
| `infrastructure/{audio,device}/*.test.ts` | 音・ゲームパッド・振動・性能計測 |
| `presentation/hooks/use-game-loop.test.ts` | 1フレームずつ進めて得点・衝突・障害物・フィーバー・ポーズを確認 |
| `presentation/hooks/use-game-loop.recording.test.ts` | 試合の動きの記録（種と時刻を固定。遊びを意図して変えたときだけスナップショットを更新する） |
| `presentation/hooks/use-result-processing.test.ts` | 試合後の記録・実績・解放・進行 |
| `presentation/hooks/use-game-handlers.test.ts` | 画面遷移 |
| `presentation/renderer/*.test.ts` | 描く・描かないの条件、色、フォント、Canvas への呼び出しの列の記録 |
| `presentation/components/*.test.tsx` | 画面の表示と操作 |

### E2E / VRT（S9-V-1 / S9-C1-3）

| ファイル | 対象 |
|---|---|
| `e2e/air-hockey-visual.spec.ts` | 4 viewport × 主要画面の VRT スクショ比較 + scrollWidth 検証 |
| `e2e/air-hockey-perf.spec.ts` | PerfProbe スナップショット取得（`npm run test:e2e:perf`） |

### 補助スクリプト（S9-B2）

| ファイル | 対象 |
|---|---|
| `scripts/air-hockey/audit-portrait-fringe.ts` | ポートレート画像の白フリンジ・黒ずみ検出（閾値 2%） |
| `scripts/__tests__/audit-portrait-fringe.test.ts` | 純粋関数部分の単体テスト |
