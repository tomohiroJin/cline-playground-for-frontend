# Non-Brake Descent（ノンブレーキ・デッセント）

## 概要

ブレーキなしで高速下り坂を走り続けるハイスピードランニングアクション。
障害物を避け、コインを集めてハイスコアを目指す。
DDD風のドメイン分離による整理されたコード構成が特徴。

## 操作方法

| 操作 | キー |
|------|------|
| 左右移動 | ← / → |
| 加速 | Z |
| ジャンプ | X |
| 開始・再挑戦（新しいコース） | Space |
| 結果画面から、同じコースでもう一度 | R |
| ポーズ・再開 | P / Escape |
| ポーズ中・結果画面からタイトルへ | T（結果画面では Escape も可） |

モバイルでは、画面のタップで開始し、下のタッチボタン（◀ ▶ / JUMP / ACCEL）で操作する。
ポーズは画面右下の「II」ボタン。再開・タイトルへ・同じコースでもう一度は、画面のボタンで選ぶ。

遊び方（速度帯の規則・障害物・アイテム）は、タイトルとポーズ中に表示する。

## 障害物のルール

坂を1本下るごとの点は、速度ランクが上がると 2 倍・3 倍になる。速度 8 以上で坂を続けて下るとコンボになる（最大 5x）。

速度ランクは LOW（6 未満）・MID（6 以上 10 未満）・HIGH（10 以上）の3段階。

| 障害物 | 避け方 | 触れたとき |
|------|------|------|
| 小さい穴 | 跳ぶ。MID 以上なら素通りできる | LOW では落ちる |
| 大きい穴 | 跳ぶ | 落ちる |
| 岩 | 跳ぶ | 激突する |
| 歩く敵 | 跳ぶ（左右に動くので、タイミングを読む） | LOW: 弾かれる / MID: 倒す / HIGH: ミス |
| 飛ぶ敵 | 跳ばずに下をくぐる。跳ぶと当たる | 同上 |

- 飛ぶ敵と、跳ぶ必要がある障害物（大きい穴・岩・歩く敵）が同じ坂に出るときは、必ず「くぐってから跳ぶ」順に離して置く
- 敵の描画と当たり判定は、同じ位置の計算（`getObstacleOffset`）を使う
- ニアミスの加点は、その速度で触れると損をする障害物だけが対象（MID 以上の小さい穴、MID の敵、下をくぐる飛ぶ敵は対象外）
- 隠しコマンドの無敵で出した点は、保存もハイスコアの更新もしない

## 得点

得点は内訳（坂・コンボ・コイン・敵・ニアミス・速度・タイム）だけを持ち、合計は `domain/score-breakdown.ts` で計算する。
速度とタイムのボーナスは終わったときに加わる（タイムはゴールしたときだけ。ポーズ中の時間は数えない）。
結果画面には、内訳・死因・次のランクまでの差・最大コンボを出す。

## コース

100 本の坂を3区間に分け、障害物の配分・2つ並ぶ確率・坂の形を `domain/course-sections.ts` の表で決める。

| 区間 | 坂 | 危険物の割合 | 1本に2つ置く確率 |
|------|------|------|------|
| ZONE 1 | 1〜33 本目 | 81% | 25% |
| ZONE 2 | 34〜66 本目 | 83% | 37% |
| FINAL ZONE | 67〜100 本目 | 86% | 41% |

- 最初の3本と最後の2本には障害物を置かない
- 抽選は乱数1回で行い、表の割合がそのまま実際の割合になる。区間分けの前に実際に出ていた割合（危険物は約 83%）を出発点にした
- コースは種から作る。同じ種からは同じコースができ、結果画面の「同じコースでもう一度」で挑み直せる

## 技術詳細

### ファイル構成

```
src/features/non-brake-descent/
  manifest.ts               # 登録情報（題名・説明・カード画像・ページの読み込み）
  assets/card.webp          # 一覧のカード画像
  domain/                   # ルールと計算（React・音・保存に触れない）
    config.ts               #   速度・当たり判定・演出などの調整値
    constants.ts            #   ゲーム状態・障害物・坂・ランクなどの種類
    types.ts                #   型定義
    course-sections.ts      #   コースの区間ごとの配分
    seeded-random.ts        #   種から作る乱数
    score-breakdown.ts      #   得点の内訳と合計
    math-utils.ts           #   数学ユーティリティ
    entities/               #   生成関数（player, obstacle, ramp, particle, background）
    services/               #   衝突判定・コンボ・危険度・座標・物理・スコア・速度
                            #   コース生成（generator）・パーティクル更新（particle）
                            #   演出の計算（camera-zoom, combo-tint, dust, speed-line, squash-stretch, trail）
  application/              # 複数のルールの組み立て
    collision-handlers.ts   #   障害物に当たったときの処理
    game-loop/              #   1フレームの処理（入力・移動・坂の加点・当たり）と、ヒットストップ・スローモー、動きを減らす設定の係数
  infrastructure/
    audio/                  # Web Audio による効果音・BGM（game-audio.ts が共有の実体）
  presentation/
    NonBrakeDescentPage.tsx #   ページ（共有ボタンを含む外枠）
    NonBrakeDescentGame.tsx #   画面の切り替え
    hooks/                  #   use-game-engine（遊びの状態とゲームループ）, use-visual-effects（見た目の演出）,
                            #   use-game-input（入力）, use-screen-timers（画面ごとの時間の進行）, use-cheat-code, use-is-mobile, use-reduced-motion
    screens/                #   タイトル・プレイ・リザルト画面
    renderers/              #   SVG と HUD、遊び方・ポーズ・結果の描画
  __tests__/helpers/        # テスト用の生成関数
```

テストは対象のファイルと同じフォルダに置く。ハイスコアの保存は `src/shared/storage/score-storage` を使う。

### 状態管理

- React Hooks（`useState`, `useRef`, `useCallback`, `useMemo`）
- カスタムフック（`useCheatCode`, `useIsMobile`）

### 使用技術

- **CSS / Styled Components**: DOM ベースのレンダリング（Canvas 不使用）
- **Web Audio API**: 効果音
- **DDD 風設計**: ドメインロジックを `domain/` に分離
- **パーティクルシステム**: エフェクト表現
- **スコアポップアップ**: コンボ時のビジュアルフィードバック
