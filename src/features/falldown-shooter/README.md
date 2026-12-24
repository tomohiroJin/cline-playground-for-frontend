# Falldown Shooter（フォールダウンシューター）

## 概要

上から落ちてくるブロックを弾で撃って消すシューティングゲーム。
ステージが進むと難易度が上昇し、パワーアップアイテムやスキルを駆使して高得点を目指す。

## 機能

- **ステージ制**: ライン消去で進行、最終ステージクリアでエンディング
- **難易度選択**: Easy / Normal / Hard の3段階（スコア倍率・落下速度・パワーアップ確率が変化）
- **ポーズ機能**: ゲーム中に一時停止可能（Escape / P キー）
- **ランキング**: 難易度別トップ10スコアを表示
- **パワーアップ**: トリプルショット、貫通弾、ダウンショット、スロー、爆弾
- **スキルシステム**: 3種類のスキル（レーザー / ブラスト / クリア）

## 操作方法

| 操作 | キー | 説明 |
|------|------|------|
| 移動 | ← → | 左右移動 |
| 射撃 | Space / ↑ | 弾を発射 |
| スキル | 1 / 2 / 3 | レーザー / ブラスト / クリア |
| ポーズ | Escape / P | 一時停止トグル |
| モバイル | タッチボタン | 画面下部のコントロールボタン |

## 難易度パラメータ

| パラメータ | Easy | Normal | Hard |
|-----------|------|--------|------|
| スポーン間隔倍率 | 1.5x（遅い） | 1.0x | 0.7x（速い） |
| 落下速度倍率 | 1.3x（遅い） | 1.0x | 0.8x（速い） |
| スコア倍率 | 0.8x | 1.0x | 1.5x |
| パワーアップ出現率 | 20% | 15% | 10% |
| スキルチャージ速度 | 1.2x（速い） | 1.0x | 0.8x（遅い） |

## ファイル構成

```
src/features/falldown-shooter/
  manifest.ts             # 登録情報（パス・題名・カード画像・ページの読み込み）
  assets/card.webp        # 一覧のカード画像

  domain/                 # ゲームのルール（React・DOM に依存しない）
    types.ts              # 型定義（GameState, Difficulty, Powers 等）
    constants.ts          # ゲーム設定定数（CONFIG, COMBO_CONFIG, EFFECT 等）
    difficulty.ts         # 難易度定義（DIFFICULTIES）
    block.ts              # ブロック生成・移動判定（blockDomain）
    bullet.ts             # 弾の生成・移動（bulletDomain）
    grid.ts               # グリッド操作（gridDomain）
    stage.ts              # ステージの初期状態・最終判定（stageDomain）
    collision.ts          # 衝突判定（collisionDomain）
    game-logic.ts         # 弾の処理・爆発・スキル・落下・ゲームオーバー判定（gameLogic）
    utils.ts              # ID 生成・ランダム選択・タイミング計算

  infrastructure/
    audio.ts              # 効果音生成（gameAudio、Web Audio API）

  presentation/
    FalldownShooterPage.tsx        # ページ（薄いラッパー）
    FalldownShooterPage.styles.ts  # スタイル定義（レスポンシブ対応）
    FalldownShooterGame.tsx        # メインゲームコンポーネント
    hooks/
      use-game-state.ts        # ゲーム状態管理（stateRef, updateState）
      use-game-flow.ts         # ゲームフロー（開始・タイトル・次ステージ・ハイスコア読み込み）
      use-game-controls.ts     # 操作（左右移動・射撃）
      use-game-loop.ts         # ゲームループ（時間・出現・弾・落下、スコア計算と保存）
      use-skill-system.ts      # スキルのチャージと発動
      use-power-up.ts          # パワーアップ管理
      use-combo-system.ts      # コンボ管理
      use-floating-scores.ts   # 浮かぶスコア表示の管理
      use-screen-shake.ts      # 画面の揺れ
      use-responsive-size.ts   # セルサイズ・画面の向きの計算
      use-test-mode.ts         # テストモードの切り替え（隠しコマンド）
      use-test-mode-actions.ts # テストモードの操作
      use-keyboard.ts          # キーボード入力
      use-idle-timer.ts        # 無操作の検知（デモ表示）
      use-interval.ts          # 一定間隔の実行
      use-safe-timeout.ts      # アンマウント時に解放されるタイマー
    components/
      GameBoard.tsx            # ゲーム盤面
      CellView.tsx             # セル
      BulletView.tsx           # 弾
      PlayerShip.tsx           # プレイヤー（SVG）
      Effects.tsx              # レーザー・爆発・ブラスト
      StatusBar.tsx            # ステージ・ライン・スコア
      SkillGauge.tsx           # スキルゲージ（ARIA対応）
      PowerUpIndicator.tsx     # パワーアップ状態
      ComboDisplay.tsx         # コンボ表示
      FloatingScore.tsx        # 浮かぶスコア
      HighScoreEffect.tsx      # ハイスコア更新の演出
      GameController.tsx       # タッチ用の操作ボタン
      ControllerIcons.tsx      # 操作ボタンのアイコン
      GameOverlays.tsx         # オーバーレイの出し分け
      Overlays.tsx             # スタート・クリア・ゲームオーバー・エンディング・デモ
      PauseOverlay.tsx         # ポーズ画面
      RankingOverlay.tsx       # ランキング（難易度別タブ）
      DifficultySelector.tsx   # 難易度選択
      TestModeIndicator.tsx    # テストモードの表示
      TestModePanel.tsx        # テストモードの操作パネル

  __tests__/helpers/factories.ts  # テスト用のデータ生成
```

テストは対象のファイルの隣に `*.test.ts(x)` で置く。スコアの保存・取得は共通の `src/shared/storage/score-storage.ts` を使う（難易度別キー対応）。

## 状態管理

- React Hooks（`useState`, `useRef`, `useCallback`）によるゲーム状態管理
- `useRef` でゲームループの高頻度更新に対応（`Object.assign` によるミューテーション）
- 状態・ループ・操作・演出はカスタムフックに分け、メインコンポーネントは組み立てを担当

## 使用技術

- **CSS Animation**: レーザー、爆発、デンジャーラインエフェクト
- **Web Audio API**: 効果音生成（AudioContext suspended 対応）
- **localStorage**: スコア保存（難易度別キー、QuotaExceededError 対応）
- **React.memo**: セル・弾・自機・ゲージなど、よく再描画される部品のレンダリング最適化
- **ARIA**: スキルゲージ、ボタンラベル、ライブリージョンによるアクセシビリティ対応

## テスト実行

```bash
# falldown-shooter のテストのみ実行
npx jest --testPathPatterns='falldown-shooter' --no-coverage

# カバレッジ付き
npx jest --testPathPatterns='falldown-shooter' --coverage
```
