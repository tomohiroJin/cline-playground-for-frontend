# Deep Sea Interceptor（深海インターセプター）

## 概要

深海を舞台にした縦スクロールシューティングゲーム。
多彩な敵タイプとボス戦、チャージショットシステムを搭載。
パワーアップアイテムを集めて火力を強化しながら深海を進む。

## 操作方法

- **矢印キー / WASD**: 自機移動
- **Z**: 射撃
- **X の長押し**: チャージショット
- **モバイル**: 画面下の方向ボタンと SHOT・CHARGE ボタン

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
    hooks/use-deep-sea-game.ts        # 画面状態・入力・ゲームループ
    components/
      BossWarning.tsx                 #   ボス出現の警告
      BulletSprite.tsx                #   弾描画
      EnemyBulletSprite.tsx           #   敵弾描画
      EnemySprite.tsx                 #   敵描画
      HUD.tsx                         #   ヘッドアップディスプレイ
      ItemSprite.tsx                  #   アイテム描画
      PlayerSprite.tsx                #   プレイヤー描画
      ResultScreen.tsx                #   リザルト画面（ランク・実績）
      ShockwaveRing.tsx               #   衝撃波リング（ボス撃破演出）
      StageClearMessage.tsx           #   ステージクリアの表示
      StageGimmicks.tsx               #   環境ギミックの表示
      TitleScreen.tsx                 #   タイトル画面（武器・難易度の選択）
      TouchControls.tsx               #   タッチ操作UI
  test-factories.ts         # テスト用の状態・エンティティの組み立て
```

テストは対象と同じフォルダに `*.test.ts(x)` で置く（`game-logic.ts` は `game-logic-*.test.ts` に分けている）。

### 状態管理

- `use-deep-sea-game.ts` が、毎フレーム書き換えるゲーム状態を `useRef`、画面に出す状態を `useState` で持つ
- 更新は画面の描画の速さによらず1秒60回（`domain/frame-pacer.ts`）。長く止まった後は、たまった時間を捨てる
- 時刻は `use-deep-sea-game.ts` の `now`（ゲームの中の時刻）を使う。捨てた時間の分だけ遅れるので、描画でも `Date.now()` と比べない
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
