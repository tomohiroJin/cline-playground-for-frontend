# RISK LCD

## 概要

液晶ゲーム機風の3レーン回避アクション×ローグライトゲーム。
レトロな LCD 筐体の中で、予告を読み、障害を回避しながら高スコアを目指す。
ステージ間で獲得するパークを重ねてビルドを構築し、リスクとリターンのバランスで勝負。

## 操作方法

- **← / → キー**: プレイヤーをレーン移動
- **スペース / Enter**: 決定（メニュー選択・パーク選択）
- **↑ / ↓ キー**: メニュー / リスト項目の選択
- **クリック / タップ**: メニュー項目・リスト項目を直接クリック/タップで選択・実行
- **タッチスワイプ**: 左右で移動、上下で項目選択
- **Esc / Backspace / 画面右上の Ⅱ**: プレイ中の中断

## ゲームモード

### GAME START（通常モード）

メインのゲームモード。全6ステージ（裏ステージはアンロック購入で解禁）をクリアして高スコアを目指す。
初回プレイ時はチュートリアルが表示される。

### EXTRA（クリア後）

最後のステージをクリアすると、EXTRA へ続けるか、そこで終えるかを選ぶ（通常モードとデイリー）。

- 最後のステージを元に、1段ごとに1サイクルの長さが ×0.93、同時障害の確率が +8% になる。上限は無い
- 避難所は無くなる。居続けるだけで先へ進めてしまうため。パークの「狭路」も候補に出ない
- 倒れてもクリアとして記録する。中断メニューの「ここで終える」でも記録を残して終えられる

### 記録

- ベストは、全体・その日のデイリー・スタイルの組み合わせごと（`SaveData.styleBest`、通常モードのみ）に残す
- 結果画面の MAX COMBO と NEAR MISS はラン全体の値。ステージのボーナスは、ステージごとの値で計算する

### DAILY（デイリーチャレンジ）

毎日変わるシード付きチャレンジモード。同日に全プレイヤーが同一条件（モディファイア・障害パターン・パーク候補）でプレイ可能。

- **日替わり条件**: 日付ベースのシード（FNV-1a ハッシュ → mulberry32 PRNG）で決定論的に生成。ステージごとの修飾はデイリー画面に出す
- **報酬**: 初回プレイ +50 PT、自己ベスト更新時 差分の10%
- **再プレイ**: 同日中は何度でもプレイ可能（同一条件）
- **装備の固定**: 装備しているスタイルと UNLOCK の効果は使わず、全員が STANDARD・全5ステージ・パーク3択で遊ぶ（獲得 PT が増える「黄金のオーラ」だけは有効）
- **自己ベストのゴースト**: 2回目からは、その日の自己ベストの動きを ◇ で表示する。共有 URL から始めたときは、共有した人の動きを優先する

### PRACTICE（練習モード）

本番で到達したステージと、付ける修飾を選んで1ステージだけ遊ぶ。スコアと PT は残らない。
未プレイならステージ1だけ選べる。選んだ内容は、ページを閉じるまで覚えている。

### 中断と音量

プレイ中に中断すると、進行と演出がすべて止まる。中断メニューから再開・音量・タイトルへ戻るを選ぶ。

- 止めたまま次の手を考えられないよう、中断中は盤面を隠す。再開すると盤面を見せて0.8秒置いてから動き出す
- 別のタブやアプリへ移ると自動で中断する
- タイトルへ戻ると、そのランの記録と PT は残らない
- 音量は3段階と消音。タイトルの SOUND でも変えられ、保存される

## ゲームシステム

### 基本ルール

- 3レーン×8セグメントのフィールドで障害を回避
- 各レーンには倍率（×1〜×8）が割り当てられ、安全に回避したレーンの倍率に応じてスコア獲得
- 予告システムにより、障害が来るレーンが段階的に表示される
- 全6ステージ（裏ステージはアンロック購入で解禁）

### ランク

クリアすれば B 以上。3500点で A、6000点で S、12000点で S+。

閾値は、反応の速さと高い倍率を狙う度合いを変えた自動プレイ（`__tests__/helpers/rank-simulation.ts`）の、本編クリア時の得点で決めた。
パークは候補から無作為に選ぶ。人の実力の分布を写したものではない。クリアしたランでの割合:

| 装備 | S+ | S | A | B |
|---|---|---|---|---|
| STANDARD | 0% | 33% | 51% | 16% |
| ハイリスク信者 | 2% | 20% | 31% | 46% |
| 慎重派 | 0% | 66% | 31% | 2% |
| 瞬間判断型 | 0% | 51% | 39% | 10% |
| 一発逆転型 | 0% | 38% | 50% | 12% |
| 3スタイル＋ほぼ全購入 | 41% | 47% | 11% | 0% |

どの装備でも1つのランクが7割を超えないことを `rank-distribution.test.ts` で確かめる。`PRINT_RANKS=1` を付けて実行すると割合を表示する。

### フェイク「SAFE?」

ST4 以降、30% のサイクルで1つのレーンに `?` の列と `SAFE?` が出る。落ちてくる場合と、消える場合が半々にある。
途中の行で、落ちてくるなら `╳`、消えるなら `SAFE` に変わる。予告が短いレーンほど変わるのが遅い（`isFakeRevealed`）。
避難所のレーンには出さない。

### プレイスタイル

| スタイル | 特徴 |
|---|---|
| STANDARD | バランス型（初期所持） |
| ハイリスク信者 | 最大×8 / 1レーン避難所化 / 死亡PT+50% |
| 慎重派 | 安全×3 / クリアBONUS+100% |
| 瞬間判断型 | 移動CD-40% / 予告+2 / 加速+25% |
| 一発逆転型 | 各ST1回シールド / 発動後5CY凍結 |

### パーク（ステージ間選択）

ステージクリア時に BUFF パークまたは RISK パークから選択。
BUFF はシールド・予告強化・スコアUP、RISK は高倍率と引き換えにデメリットを受ける。
パークを重ねることでビルドが形成され、プレイごとに異なる戦略が楽しめる。

### モディファイア

ステージ開始時にランダムで付与される特殊条件:

- **DOUBLE THREAT**: 同時障害+50%
- **RUSH HOUR**: 速度+20%
- **BONUS ROUND**: 全得点×2
- **FOG OF WAR**: 予告-1段
- **CALM BEFORE STORM**: 前半緩速 / 終盤加速

### ショップ（UNLOCK）

ゲームで獲得した PT を使ってスタイルやアンロックを購入:

- スタイル追加（4種）
- UI 強化（危険強調・タイミングバー・アート強化）
  - **危険強調**: 障害の予告が出ているレーンを、列ごと濃くする。フェイクは正体が分かるまで濃くしない
  - **タイミングバー+**: 判定の瞬間に満ちるバーを太くし、予告の1段ごとに目盛りを入れる（細いバーは買わなくても動く）
  - **アート強化**: コンボ中やシールドがあるときにキャラクターの絵が変わる
- ゲームプレイ強化（初期シールド・スタイル複合・選択肢拡張・基本報酬UP）
- 上位アンロック（裏ステージ・神託の目・黄金のオーラ）

全品について、買う前後で遊びの画面が変わることを `shop-effects.test.tsx` で確かめる。

## チュートリアル

初回プレイ時（`tutorialDone === false && plays === 0`）に自動で4ステップのチュートリアルを表示:

1. **予告を読め**: セグメント表示の見方
2. **回避せよ**: レーン移動操作。実際に危険なレーンから動くまで先へ進めない
3. **倍率とスコア**: リスク＆リターンの仕組み
4. **ビルドを構築**: パーク選択の基本

既存ユーザー（プレイ回数 > 0）はマイグレーションにより自動スキップ。

## リザルト共有

ゲーム終了後のリザルト画面から、プレイ結果を共有可能:

- **SHARE ボタン**: Web Share API（`navigator.share`）対応ブラウザで SNS 等に共有テキストを共有
- **COPY ボタン**: クリップボードに共有 URL をコピー（"COPIED!" フィードバック表示）

### 共有テキスト形式

```
RISK LCD Daily 2026-02-18
Score: 2500 | Rank: B
Build: 鷹の目, 緊急防壁
<共有URL>
```

### ビルドコード

スタイルとパークの組み合わせを `s:<スタイル>_p:<パーク>` の短縮コードで表現（複数は `.` でつなぐ）:

| 種別 | ID | コード |
|------|-----|--------|
| スタイル | standard | St |
| スタイル | highrisk | HR |
| スタイル | cautious | Ca |
| スタイル | quickjudge | QJ |
| スタイル | reversal | Re |
| パーク | vis_up | Vu |
| パーク | gamble | Gk |
| パーク | shield | Sh |
| ... | ... | ... |

### 共有URL

URLクエリパラメータベースで共有データを伝達:

```
?rlcd=1&daily=2026-02-18&score=2500&build=s:St_p:Vu.Sh&ghost=<ghost-base64url>
```

- `rlcd`: 共有データの印（固定値 `1`）
- `daily`: デイリーID（デイリーモード時のみ）
- `score`: スコア
- `build`: ビルドコード（実際の URL では `:` を `%3A` に変換）
- `ghost`: ゴーストデータ（デイリーモード時のみ。Base64url エンコード済み）

## ゴーストデータ

### データ記録

ゲームプレイ中、各サイクルのプレイヤーレーン位置を `GameState.ghostLog` に記録。

### 圧縮方式

ランレングス圧縮（RLE）+ Base64url エンコード:

1. 連続する同一レーン値をペア (lane, count) に圧縮
2. 各ペアを1バイトにパック（上位2bit: lane、下位6bit: count、最大63連続）
3. バイト列を Base64url でエンコード（パディングなし）

### クラス

- **`GhostRecorder`**: 記録用。`record(lane)` でログ追加、`compress()` で圧縮文字列を生成
- 自己ベストの動きは `SaveData.daily.ghost` に保存する。ベストを更新したときだけ入れ替え、日付が変われば捨てる
- 再生では、判定が終わったサイクルでゴーストが居た位置を出す。先の位置を出すと、避ける先の答えになるため。記録が終わったら消す
- **`GhostPlayer`**: 再生用。コンストラクタで展開、`getPosition(tick)` で任意 tick のレーン位置を取得

## 技術詳細

### ファイル構成

テストは対象のファイルの隣に `*.test.ts(x)` で置く。

```
src/features/risk-lcd/
  manifest.ts                     # 登録情報（パス・題名・説明・注意書き・ページの読み込み）
  assets/card.webp                # 一覧のカード画像
  domain/                         # ルール（React・DOM・音・保存に触らない）
    types.ts                      # 型定義（ScreenId/GameState/StyleDef/SaveData 等）
    game-config.ts                # ステージ/スタイル/パーク/モディファイア/ショップ/ランクの設定
    judgment.ts                   # 1サイクルの判定（被弾/シールド/復活/得点）
    scoring.ts                    # 得点・ランク・予告段数・デイリー報酬の計算
    obstacle.ts                   # 障害の配置
    stage-progress.ts             # ステージのクリア判定と設定の生成・EXTRA の難度
    style-merge.ts                # 複数スタイルの合成
    cycle-helpers.ts              # サイクルの速度計算とフェイクの抽選・正体が分かる行
    resolve-helpers.ts            # 判定結果をゲーム状態へ反映
    practice.ts                   # 練習で選べるステージと修飾
    rng.ts                        # 乱数のインターフェース（RngApi）
    daily-rng.ts                  # デイリーの乱数（日付と用途ごとの列）・固定の装備・モディファイアの抽選
    seeded-random.ts              # SeededRand（mulberry32 PRNG）/ dateToSeed / getDailyId
    save-data/                    # セーブデータの更新（PT・装備・デイリー記録）
      point-ops.ts
      style-ops.ts
      daily-ops.ts
      volume-ops.ts
  infrastructure/
    audio-config.ts               # 効果音の設定（周波数・長さ・波形）
    share.ts                      # 共有 URL の生成とパース、ビルドコードの生成
    random.ts                     # rand（RngApi の Math.random による実装）
    ghost.ts                      # ゴーストの記録・再生（RLE 圧縮・Base64url 変換）
    save-storage.ts               # セーブデータの読み書き（旧キーからの移行・欠けた項目の補完）
    storage-constants.ts          # localStorage のキー
  presentation/
    RiskLcdPage.tsx               # ページ（全画面の背景）
    RiskLcdGame.tsx               # 全画面を統合するメインコンポーネント
    ui-config.ts                  # 演出時間・ヘルプの文章・メニュー項目
    ascii-art.ts                  # キャラクターの ASCII アート（8状態×複数フレーム）
    emotion-art.ts                # エモーションパネルのアート（7状態×複数フレーム）
    hooks/
      use-game-engine.ts          # ゲーム進行の統合（状態・タイマー・乱数の切り替え・入力の振り分け）
      use-store.ts                # セーブデータの状態管理（読み書きは save-storage.ts）
      use-audio.ts                # Web Audio API での効果音の再生
      use-input.ts                # キーボード・スワイプ入力
      cascade-renderer.ts         # 障害が降りてくる表示の組み立て
      pausable-timers.ts          # まとめて止めて再開できる setTimeout の束
      segment-helpers.ts          # セグメント表示の初期化
      render-effects.ts           # 被弾・回避の演出
      phases/
        types.ts                  # フェーズ共通の型（PhaseContext/PhaseCallbacks）
        create-game-state.ts      # ゲーム状態の初期化
        use-running-phase.ts      # プレイ中（サイクル進行・判定・移動）
        use-perk-phase.ts         # パーク選択
        use-result-phase.ts       # リザルト（通常/デイリー/練習）
        use-shop-phase.ts         # スタイル・ショップ・ヘルプ画面の入力
    components/
      styles.ts                   # styled-components（LCD の色・フォント・アニメーション）
      DeviceFrame.tsx             # ゲーム機の筐体（ベゼル・ブランドロゴ）
      ControlButtons.tsx          # LEFT/ACTION/RIGHT の3ボタン
      LcdScreen.tsx               # LCD 画面の枠
      ListPanel.tsx               # 共通リストパネル
      CharacterArt.tsx            # キャラクターの ASCII アート表示
      EmotionPanel.tsx            # エモーションパネル表示
      TitleScreen.tsx             # タイトル画面（7メニュー項目）
      DailyScreen.tsx             # デイリーチャレンジ画面
      PracticeScreen.tsx          # 練習の設定画面
      PauseOverlay.tsx            # 中断メニュー
      TutorialScreen.tsx          # チュートリアル画面（4ステップ）
      StyleListScreen.tsx         # プレイスタイルの装備画面
      UnlockShopScreen.tsx        # PT でのアンロック画面
      HelpScreen.tsx              # カテゴリ別ヘルプ画面
      GameScreen.tsx              # ゲーム画面の統合
      GameHud.tsx                 # スコア/ステージ/コンボ/シールド表示
      LaneGrid.tsx                # 3レーン×8セグメントのグリッド
      AnnounceOverlay.tsx         # ステージ開始/クリアの表示
      PerkSelectScreen.tsx        # パーク選択画面
      ClearChoiceScreen.tsx       # 全クリア後、EXTRA へ続けるかの選択
      ResultScreen.tsx            # リザルト画面（共有ボタン・モード別表示）
  __tests__/test-helpers.ts       # テスト共通のモック（音・ストア・AudioContext）
  __tests__/helpers/rank-simulation.ts # ランクの閾値を決めるための自動プレイ
```

### 状態管理

- `useRef<GameState>` でミュータブルなゲーム状態を管理（高速な更新に対応）
- `useState<RenderState>` で描画トリガーを管理（必要な時だけ再レンダリング）
- `useStore` でセーブデータを管理し、変更のたびに `infrastructure/save-storage.ts` で保存（マイグレーション対応）

### RNG（乱数生成）アーキテクチャ

通常モードでは `rand`（`Math.random` ベース）を、デイリーモードでは `SeededRand`（mulberry32 PRNG）を使用。
デイリーの乱数は、ステージの進行・モディファイア・パーク候補・パークの効果ごとに `日付#用途` から別々に作る（`daily-rng.ts` の `rngFor`）。1本の列を使い回すと、選んだパークや装備で消費数が変わり、その後の条件が人によってずれるため。
`RngApi` インターフェースで統一し、`PhaseContext.rng` ref を通じて全フェーズフックに注入。

```typescript
interface RngApi {
  int(n: number): number;
  pick<T>(a: readonly T[]): T;
  chance(p: number): boolean;
  shuffle<T>(a: readonly T[]): T[];
  random(): number;
}
```

### 使用技術

- **styled-components**: LCD 風 UI（スキャンライン/反射/ピクセルフォント）
- **Web Audio API**: オシレーターベースのビープ音/SE（16種類の効果音）
- **Web Share API**: リザルト共有（対応ブラウザのみ）
- **Web Fonts**: Silkscreen（ピクセルフォント）、Orbitron（テクノフォント）
- **タイマーベース制御**: setTimeout の束（`PausableTimers`）でビートを刻む。進行に関わるタイマーは必ず `addTimer` で積む（直接 setTimeout を使うと中断で止まらない）
- **ローグライト要素**: ランダムパーク選択/モディファイア/スタイル組み合わせ
- **決定論的RNG**: mulberry32 PRNG + FNV-1a ハッシュによるシード生成
- **データ圧縮**: ランレングス符号化 + Base64url によるゴーストデータ圧縮
