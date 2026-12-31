# Falldown Shooter（フォールダウンシューター）

## 概要

上から落ちてくるブロックを撃ち落とし、低い列へ積んでラインを揃えるシューティングゲーム。
ステージが進むと難易度が上昇し、パワーアップアイテムやスキルを駆使して高得点を目指す。

## 機能

- **ステージ制**: ライン消去で進行、最終ステージ（4）クリアでエンディング。盤面と出るブロックがステージごとに違う
- **エンドレス**: 4面クリア後、点を引き継いで続きを遊べる
- **結果の内訳**: 到達ステージ・消したライン・撃ち落とし・最大コンボ・時間（開始からの合計）
- **撃ち落とし**: 落下中のブロックを撃つと、当たったマスが真下か両隣の一番低い列へ落ちて積もる
- **難易度選択**: Easy / Normal / Hard の3段階（スコア倍率・落下速度・パワーアップ確率が変化）
- **ポーズ機能**: ゲーム中に一時停止可能（Esc / P キー）
- **ランキング**: 通常とエンドレスを分け、難易度別トップ10スコアを表示
- **パワーアップ**: トリプルショット、貫通弾、ダウンショット、スロー、爆弾
- **スキルシステム**: 3種類のスキル（縦レーザー / 一斉射撃 / 最下段消し）

## 撃つことと揃えること

- 落下中のマスは撃つと、真下と両隣のうち一番低い列へ落ちる（`gameLogic.dropCells`）。同じ高さなら真下、左、右の順。撃った高さより上へは動かず、行き先が無ければ消える
- 撃つ前に、自機の列で次に当たるマスへ水色の枠、落ちる先に影を出す。撃つとラインが揃うときは影が金色の★になる。硬い殻は割れるだけなので枠だけ
  - 見通しは `gameLogic.previewShot` が、本物の弾の処理（`processBullets`・`dropCells`）を通して求める。真上への弾1発の結果で、3方向弾の斜めの分は含まない。弾が届くまでに盤面が動くと、変わることがある
- 積もったマスは下方射撃で削れる（落ちずに消える）
- 弾が当たるたびにコンボが1つ進み、2秒当たらないと切れる。コンボの倍率はラインの点に掛かる（10コンボで最大5倍）
- 壊したマスの点は、ステージごとに「必要ライン数 × 12マス × 10点」（難易度倍率を掛ける前）で頭打ちになる。ラインを揃えずに撃ち続けても稼げない（`domain/scoring.ts`）
- スキルは役割が違う
  - ⚡ 縦レーザー: 自機の列の山を上から崩し、盤面で一番低い列へ1マスずつ移す。今より低い所へ移せなくなったら止まる。マスは消えない
  - 💥 一斉射撃: 全部の列へ1発ずつ撃つ。各列で一番下の落下中のマスに当たり、低い列へ落ちる。硬い殻は割れるだけ。パワーアップも効く。赤い線より上に積もる分は消えるので、これだけで負けることはない
  - ✨ 最下段消し: 最下段を消して山を1段下げる。空きが4マス以内（`SWEEP_LINE_GAPS`）なら1ライン分として数え、ラインの点が入る。それより空いていれば目標には数えず、点は消したマスの分だけ
  - ⚡と💥で揃ったラインは目標に数える。どれも、効き目が無いとき（崩せる山が無い・落下中のマスが無い・最下段が空）は発動せず、ゲージも減らない
- スキルゲージは当てたマスと消したラインで溜まる。コンボ・ステージの倍率と得点の上限は影響しない

## 操作方法

| 操作 | キー | 説明 |
|------|------|------|
| 移動 | ← → | 左右移動。長押しで連続 |
| 射撃 | Space / ↑ | 弾を発射。長押しで連射 |
| スキル | 1 / 2 / 3 | 縦レーザー / 一斉射撃 / 最下段消し（ゲージ100%で） |
| ポーズ | Esc / P | 一時停止と再開 |
| 画面のボタン | - | 移動・射撃（長押しも同じ動き）とスキル |

キーと表記は `domain/constants.ts` の `KEY_BINDINGS` にまとめてあり、実際のキー・スタート画面・遊び方・スキルのボタンはここから作る。パワーアップの残り時間とコンボの待ち時間は、ポーズ中は減らない。

## ステージ

| ステージ | 必要ライン | 始まりの盤面 | 硬いブロック |
|---|---|---|---|
| 1 | 1 | 空 | なし |
| 2 | 2 | 谷（真ん中が低い） | なし |
| 3 | 4 | 空 | 30% |
| 4 | 8 | 山（真ん中が高い） | 20% |
| 5〜（エンドレス） | 10 から2ずつ増え、16 まで | 柱 → 谷 → 空 → 山 の繰り返し | 20〜50% |

- 硬いブロック（白い二重の枠）は、1発目で殻が割れ、2発目から普通に撃ち落とせる。殻を割る1発は点にならないが、コンボには数える
- エンドレスは進むほどブロックの出る間隔も縮む（通常の50%まで）
- エンドレスの記録は、ゲームオーバーか「記録してやめる」・Title で1件残る。保存先は難易度に `-endless` を付けた別の枠で、それまでの記録には触らない。途中でページを閉じると、エンドレスの分は残らない（4面クリアの時点の点は通常の枠に残っている）
- 性質は `domain/constants.ts` の `STAGE_RULES`・`ENDLESS_RULES` で決める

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
    combo.ts              # コンボ倍率
    scoring.ts            # 得点とライン成立のルール（scoringDomain）
    stage.ts              # ステージの性質・初期状態・エンドレスの判定（stageDomain）
    collision.ts          # 衝突判定（collisionDomain）
    game-logic.ts         # 弾の処理・撃つ前の見通し・撃ち落とし・爆発・スキル・落下・ゲームオーバー判定（gameLogic）
    utils.ts              # ID 生成・ランダム選択・タイミング計算

  infrastructure/
    audio.ts              # 効果音生成（gameAudio、Web Audio API）

  presentation/
    FalldownShooterPage.tsx        # ページ（薄いラッパー）
    FalldownShooterPage.styles.ts  # スタイル定義（レスポンシブ対応）
    FalldownShooterGame.tsx        # メインゲームコンポーネント
    hooks/
      use-game-state.ts        # ゲーム状態管理（stateRef, updateState）
      use-game-flow.ts         # ゲームフロー（開始・タイトル・次ステージ）
      use-high-score.ts        # 記録の読み書き
      use-game-controls.ts     # 操作（左右移動・射撃）
      use-game-loop.ts         # ゲームループ（時間・出現・弾・落下）
      use-line-settlement.ts   # ライン成立の後始末（得点・ステージの行方・記録の指示）
      use-skill-charge.ts      # スキルゲージ
      use-drop-trails.ts       # 撃ち落としたマスの軌跡
      use-skill-system.ts      # スキルの発動
      use-power-up.ts          # パワーアップ管理
      use-combo-system.ts      # コンボ管理
      use-floating-scores.ts   # 浮かぶスコア表示の管理
      use-screen-shake.ts      # 画面の揺れ
      use-responsive-size.ts   # セルサイズ・画面の向きの計算
      use-test-mode.ts         # テストモードの切り替え（隠しコマンド）
      use-test-mode-actions.ts # テストモードの操作
      use-keyboard.ts          # キーボード入力
      use-held-input.ts        # 押し続けている操作のくり返し（キーとボタンで共用）
      use-idle-timer.ts        # 無操作の検知（デモ表示）
      use-interval.ts          # 一定間隔の実行
      use-safe-timeout.ts      # アンマウント時に解放されるタイマー
    components/
      GameBoard.tsx            # ゲーム盤面
      CellView.tsx             # セル
      BulletView.tsx           # 弾
      ShotPreviewView.tsx      # 次に当たるマスの枠と、落ちる先の影
      PlayerShip.tsx           # プレイヤー（SVG）
      Effects.tsx              # レーザー・爆発・ブラスト・撃ち落としの軌跡
      StatusBar.tsx            # ステージ・ライン・スコア
      SkillGauge.tsx           # スキルゲージ（ARIA対応）
      PowerUpIndicator.tsx     # 効いているパワーアップと残り時間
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
  __tests__/helpers/autopilot.ts  # 本番と同じ刻みで遊ぶ自動操作（難しさの確認にも使う）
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
