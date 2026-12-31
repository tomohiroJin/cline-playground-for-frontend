# Deep Sea Interceptor（深海インターセプター）

## 概要

深海を舞台にした縦スクロールシューティングゲーム。
多彩な敵タイプとボス戦、チャージショットシステムを搭載。
パワーアップアイテムを集めて火力を強化しながら深海を進む。

## 操作方法

| 操作 | キーボード | タッチ・マウス（画面のボタン） |
|---|---|---|
| 移動 | 矢印キー / W A S D | 左下のスティック（斜めにも動く。浅く倒すとゆっくり） |
| ショット | Z（押し続けると連射） | SHOT（押し続けると連射） |
| チャージ | X を押し続けて離す | CHARGE を押し続けて離す |
| ポーズ・再開 | P / Esc | 左上の Ⅱ |

- 縦長の画面では、スティックとボタンを舞台の下に出す
- 画面の「遊び方」（タイトルとポーズ中）でも、操作・スコア・アイテムの説明を読める
- ポーズからタイトルへ戻ると、その回のスコアと実績は残らない

## スコアとアイテム

- **コンボ**: 3秒以内に続けて倒すとつながる。1つごとに得点の倍率が +0.1（最大5倍）。被弾すると切れる
- **グレイズ**: 敵弾をぎりぎりでかわすと 50点×コンボの倍率。コンボの残り時間も延びる

| 印 | 効果 |
|---|---|
| P | ショットが強くなる（最大5。被弾すると1つ下がる）。最大のときは500点 |
| S | 自機が速くなる（3段階まで） |
| B | 8秒間、ダメージを受けない |
| W | 10秒間、トーピードは左右に1発ずつ増え、ソナーウェーブは全方向へ撃つ（バイオミサイルは変わらない） |
| ★ | ボス以外の敵と敵弾をすべて消し、500点 |
| ♥ | ライフを1つ回復（最大5） |

## ステージ

| 面 | 環境 | 撃たない敵 | 撃つ敵の弾 |
|---|---|---|---|
| 1 浅層海域 | 海流に流される。向きは10秒ごとに変わる | クラゲ・ダーツ | （出ない） |
| 2 深海防衛ライン | 動かない機雷が増える（5個まで。自機のすぐそばには出ない） | クラゲ・ダーツ・甲殻 | 自機狙い1発 |
| 3 熱水噴出域 | 予告の点線の1秒後に熱水柱が噴き出し、触れると被弾する | ダーツ・甲殻 | 遅い3方向 |
| 4 生物発光帯 | 自機のまわりしか見えない。緑の光に触れると5秒間、全体が見える | クラゲ・ダーツ | ゆっくり広がる全方向（6発） |
| 5 最深部・海溝 | 面に入って30秒後から、左右の壁が迫る | ダーツ・甲殻 | 自機の両脇を抜ける速い2発 |

面の始まりの5秒間と「遊び方」に、環境の説明を出す。

## 難易度・ランク・実績

| 難易度 | 敵の出る速さ | 敵弾の速さ | 初期ライフ | 撃破の得点 |
|---|---|---|---|---|
| CADET | 0.7倍 | 0.8倍 | 5 | 0.5倍 |
| STANDARD | 1倍 | 1倍 | 3 | 1倍 |
| ABYSS | 1.3倍 | 1.2倍 | 2 | 2倍 |

- ボスが出る得点は難易度に合わせて変わり、倒す数は易しいほど少ない（`requiredStageScore`）
- ランクは次の評価の合計で決まり、得点と難易度は使わない（`rank.ts`）。クリアで6以上が S、3以上が A、ほかは B。クリアできなければ、3面まで終えていれば C、ほかは D
  - 被弾: 0回 4／2回まで 3／5回まで 1
  - 最大コンボ: 100以上 2／50以上 1
  - グレイズ: 30以上 2／10以上 1
- 実績は10個。タイトルの「実績を見る」で、解除の状況と条件を見られる

## 技術詳細

### ファイル構成

```
src/features/deep-sea-interceptor/
  manifest.ts               # 登録情報（パス・題名・説明・カード画像・注意書き）
  assets/card.webp          # 一覧のカード画像
  domain/                   # ゲームのルール（React・DOM・音・保存に触れない）
    types.ts                #   型定義
    constants.ts            #   ゲーム設定定数（ステージ・敵・アイテム・難易度・配色）
    entity-factory.ts       #   弾・敵・アイテム・パーティクル・泡の生成
    enemy.ts                #   敵の種別判定（ボス・ミッドボス）
    enemy-ai.ts             #   敵の発射判定と弾幕パターン
    enemy-visual.ts         #   通常敵の見た目・挙動メタデータ（描画・移動・予兆が共有）
    movement.ts             #   移動ロジック
    collision.ts            #   衝突・グレイズ判定
    weapon.ts               #   武器ごとの弾の生成
    achievements.ts         #   実績の定義と達成判定
    test-mode.ts            #   テストモードの入力判定
    frame-pacer.ts          # 描画の速さから、1回の描画で行う更新の回数を決める
    game-logic.ts           #   1フレームの更新（下のファイルを順に呼ぶ）
    initial-state.ts        #   ゲーム状態と画面の状態の初期値
    player-control.ts       #   プレイヤーの入力と移動
    stage-gimmicks.ts       #   ステージごとの環境ギミック
    enemy-update.ts         #   敵の出現・形態の変化・移動・射撃
    bullet-enemy-collision.ts #  自機の弾と敵の当たり（撃破・得点・落とすアイテム）
    player-contact.ts       #   アイテムの取得・被弾・グレイズ
    stage-progression.ts    #   ステージの進行の判定
    rank.ts                 #   結果のランク
  infrastructure/
    audio.ts                #   効果音（Web Audio API）
    achievement-storage.ts  #   実績の保存（localStorage）
  presentation/
    DeepSeaInterceptorPage.tsx        # ページ（薄いラッパー）
    DeepSeaInterceptorGame.tsx        # 画面の切り替えとプレイ画面
    DeepSeaInterceptorGame.styles.ts  # スタイル定義
    visuals.ts                        # 描画ヘルパー（ネオングロー・当たり判定半径・敵弾コア）
    weapon-info.ts                    # 武器の名前と説明
    how-to-play-info.ts               # 遊び方の文言（操作・スコア・アイテム）
    stage-layout.ts                   # 画面の大きさから、舞台の倍率と操作部の位置を決める
    hooks/use-deep-sea-game.ts        # 画面状態・入力・ポーズ・ゲームループ
    hooks/use-stage-layout.ts         # 今の画面に合わせた舞台の配置
    components/
      AchievementList.tsx             #   実績の一覧
      BossWarning.tsx                 #   ボス出現の警告
      BulletSprite.tsx                #   弾描画
      Darkness.tsx                    #   ステージ4の暗闇
      Dialog.tsx                      #   重ねて出す窓（遊び方・ポーズ）
      EnemyBulletSprite.tsx           #   敵弾描画
      EnemySprite.tsx                 #   敵描画
      HUD.tsx                         #   ヘッドアップディスプレイ
      HowToPlay.tsx                   #   遊び方の中身
      ItemSprite.tsx                  #   アイテム描画
      PlayerSprite.tsx                #   プレイヤー描画
      ResultScreen.tsx                #   リザルト画面（ランク・実績）
      ShockwaveRing.tsx               #   衝撃波リング（ボス撃破演出）
      Stage.tsx                       #   画面に合わせて拡大縮小する舞台
      StageClearMessage.tsx           #   ステージクリアの表示
      StageGimmicks.tsx               #   環境ギミックの表示
      StageHint.tsx                   #   面の始まりの説明
      TitleScreen.tsx                 #   タイトル画面（武器・難易度の選択）
      TouchControls.tsx               #   タッチ操作UI
  test-factories.ts         # テスト用の状態・エンティティの組み立て
```

テストは対象と同じフォルダに `*.test.ts(x)` で置く（`game-logic.ts` は `game-logic-*.test.ts` に分けている）。

### 状態管理

- `use-deep-sea-game.ts` が、毎フレーム書き換えるゲーム状態を `useRef`、画面に出す状態を `useState` で持つ
- 更新は画面の描画の速さによらず1秒60回（`domain/frame-pacer.ts`）。長く止まった後は、たまった時間を捨てる
- 時刻は `use-deep-sea-game.ts` の `now`（ゲームの中の時刻）を使う。捨てた時間の分だけ遅れるので、描画でも `Date.now()` と比べない
- ポーズ中は更新を行わず、ゲームの中の時刻も止める
- 舞台は 800×1000 の座標で描き、画面に合わせて全体を拡大縮小する（`stage-layout.ts`）。タイトルと結果は縮めず、縦に動かして見る
- ハイスコアは共通の `shared/storage/score-storage.ts` に保存する

### 使用技術

- **React の要素と SVG**: 描画
- **Web Audio API**: 効果音生成
- **エンティティシステム**: 弾、敵、アイテム、パーティクル、背景レイヤーを統一管理
- **ボス戦**: 専用の行動パターンと体力ゲージ
- **チャージショット**: 長押しでため撃ち
- **実績システム**: プレイ統計に基づく達成判定と localStorage への保存
- **敵弾演出**: 弾種別のネオングロー描画（`EnemyBulletSprite` + `visuals.ts`）
- **衝撃波リング**: ボス撃破時のリング拡散演出（`ShockwaveRing`）
- **敵ビジュアル個性化**: 通常敵の見た目・挙動メタデータを一元管理（`enemy-visual.ts`）
