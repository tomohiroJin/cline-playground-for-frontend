# IPNE（アイピーエヌイー）

## 概要

ランダム生成迷路を探索するローグライクRPG。
敵を倒し、アイテムを集め、ゴールを目指す。
クラスシステム、レベルアップ、罠・壁ギミックなど多彩な要素を搭載。
レイヤードアーキテクチャ＆DDD 風設計で整理されたコード構成。

## ゲームシステム

### 5ステージ制

全5ステージで構成され、各ステージごとに迷路サイズ・敵数・難易度が段階的に上昇する。

| ステージ | 名称 | 迷路サイズ | 敵数 | レベル上限 | ボス |
|---------|------|-----------|------|-----------|------|
| 1 | 第一層 | 60×60 | 25体 | Lv10 | ボス |
| 2 | 第二層 | 64×64 | 31体 | Lv13 | ボス |
| 3 | 第三層 | 68×68 | 40体 | Lv16 | ボス |
| 4 | 第四層 | 72×72 | 47体 | Lv19 | ボス |
| 5 | 最深部 | 76×76 | 55体 | Lv22 | メガボス |

敵数は上限。部屋の広さで1部屋に置ける数（1〜4体）が決まるので、実際に置かれる数はこれより少ない（ステージ1で平均18体ほど）。

### 鍵とゴール

- ゴール（床の紋章）は鍵がないと開かない。鍵がないうちは橙、鍵を持つと緑の光の柱が立つ。鍵はステージごとに必要
- 各ステージのボスとメガボスは、4マス以内のプレイヤーへ2マスを一気に詰める突進をすることがある
- 第四層までの鍵の入手方法は2つ。迷宮のどこかに1つ落ちている鍵を拾うか、ゴールの部屋にいるボスを倒す
- 最深部だけは鍵が落ちていない。中枢の番人を倒すと手に入る
- 最終ステージのゴールに着くと、ストーリーを挟んで最終クリア画面へ進む

### チュートリアルと一時停止

- 初めて遊ぶときだけ、移動・攻撃・鍵と扉だけを1枚で説明する（見終えたことを `ipne_tutorial_completed` に保存する）
- 回避・調査・技・層の仕掛けなどは、必要になった場面で「手がかり」として1回だけ知らせる（`tips.ts`。出したものは `ipne_seen_tips` に保存する）。同じ内容はヘルプでも読める
- 強化の選択・ヘルプ・一時停止・チュートリアルを開いている間は、敵も経過時間も止まる。ゲーム内の時刻は1つの時計（`pausable-clock.ts`）で測り、止めている間は進まないので、再開しても無敵や攻撃間隔の残りは変わらない

### レベルアップシステム

- 敵を撃破して経験値（累計撃破数）を獲得し、レベルアップ
- レベルアップのたびに、抽選で出る3つの候補から1つを選んで強化する。直前と同じ組は続けて出ない。「後で選ぶ」で閉じても候補は変わらない
- 候補は5つの能力値（上限に達したものを除く）と、下の特性。特性は1つの挑戦で1回だけ習得できる

| 特性 | 効果 | 職業 |
|------|------|------|
| 戦利の活力 | 敵を倒すたびに HP が1回復 | 共通 |
| 罠よけ | ダメージ罠と減速罠が効かない（転移罠は効く） | 共通 |
| 残心 | 見切りの後に攻められる時間が0.8秒延びる | 共通 |
| 軽業 | 次に回避できるまでの時間が30%短くなる | 共通 |
| 練気 | 技の気力が1.5倍たまる | 共通 |
| 剛撃 | 攻撃で敵を2マス弾き飛ばす | 戦士 |
| 背水 | HP が30%以下の間、攻撃力+2 | 戦士 |
| 不意打ち | 気づかれていない敵へのダメージが2倍 | 盗賊 |
| 残影 | 被弾後の無敵時間が1.5倍 | 盗賊 |

  - 攻撃力 +1（上限10）
  - 攻撃距離 +1（上限3）
  - 移動速度 +1（上限8）
  - 攻撃速度 +10%（クールダウン-0.1、上限0.5）
  - 回復量 +1（上限5）
- ステージごとにレベル上限があり、3レベルずつ拡張される

### 敵の動き

- 巡回型は、部屋の中を初期位置からまっすぐ往復する（往路は初期位置を含めて4〜8マス。部屋が狭ければ短くなる）
- プレイヤーに気づくと追いかけ、見失うと初期位置へ（壁があれば回り込んで）戻り、巡回を続ける

### 敵の攻撃と構え

- 敵は射程（縦横の合計マス数）にプレイヤーが入ると、その場で構えてから攻撃する。構えの間は動かず、攻撃が当たるマスを床に赤く示す。当たる前に赤いマスから出れば空振りする
- 構えの長さは `game-balance.ts` の `attackWindupMs`（通常の敵 300ms）と `bossAttackWindupMs`（ボス・ミニボス・メガボス 700ms）。敵は200msごとに動くので、実際に当たるのはそれぞれ約400ms・約800ms後
- 攻撃の間隔は、構えに入った時から数える。構えの途中で殴られて弾かれても構えは解けず、弾かれた先から届くマスに当たる。倒された敵は攻撃しない
- 攻撃は壁の向こうに届かない。壊した壁とすり抜け壁は、プレイヤーの攻撃と同じく通す。気づく・追いかける判定は距離だけを見る（壁は関係しない）
- 攻撃の合間に、隣から踏み込まれる・自分からぶつかると、構えなしで接触のダメージを受ける

### 回避と見切り

- 回避（Shift／Q／「回避」ボタン）は、押している方向（なければ向いている方向）へ戦士は2マス、盗賊は3マス動く。壁の手前で止まり、敵はすり抜けるが、敵のいるマスには止まらない。進めない向きでも、その場で身をかわす
- 回避の間（250ms）は攻撃を受けない。再使用は戦士1.2秒・盗賊0.9秒
- 敵の構えが届くマスから、構えの残りが450ms以内のときに回避すると「見切り」。相手の構えが解けて戦士1.5秒・盗賊1.9秒の間ひるみ（動かず、攻撃せず、弾かれず、触れても傷つかない）、その間の攻撃は戦士2倍・盗賊3倍になる。気力も大きくたまる
- 層の番人は、層ごとに名前と構えの長さの並びが違う（`stage-config.ts` の `guardian.windupPattern`）。並びを順に繰り返すので、覚えると見切りやすい
- 第2層以降の番人は、見切らずに殴り合うと体力の半分以上を失う硬さにしている（`stage-config.ts` の `bossHp`。`boss-dodge.test.ts` で確かめる）
- 品と罠は、マスに着いた瞬間に判定する（`resolve-arrival.ts`）。回避や影走りで通り抜けたマスの品は拾い、罠は飛び越える

### 気力と職業技

- 気力（0〜100）は、攻撃を当てる（+4）・倒す（+8）・見切る（+25）とたまる。満タンで技を1回出せる（E／「技」ボタン）。ステージをまたいで持ち越す。技ではたまらない
- 戦士「旋風斬り」: 周囲2マス（壁は越えない）の敵すべてに攻撃力の2倍を与え、弾き飛ばす
- 盗賊「影走り」: 向いている方向へ最大5マス駆け抜け、通り道の敵すべてに3倍を与える
- 技を出した直後の300msは攻撃を受けない

### 調査

- 各ステージに3地点。スタート・ゴール（ボス）・鍵の部屋を避け、別々の部屋に置く
- 隣か上に立っている間だけ進み、合わせて2.5秒で終わる。離れても進んだ分は残る
- 調べ始めた瞬間に警報が鳴り、3〜6マス離れた所に敵が2〜3体現れる（1地点につき1回）。現れた敵は0.9秒は動かず攻撃もしない
- 終えるごとに、先に入った三人の調査隊の記録（`survey-records.ts`。5ステージ×3件）を1つ読め、「調査の成果」を1つ選べる。3つ終えると HP が全回復する。記録は一時停止の画面で読み返せる
- 読んだ記録は `ipne_survey_records` に保存し、次の挑戦にも残る。まだ読んでいない記録から先に出す
- 調べずに進むこともできる。最終評価は、調査1件につき20秒を引いた時間で決める（表示と記録の時間は実時間のまま）

#### 調査の成果

調査でしか手に入らない強化（`insight-service.ts`）。3つの候補から1つを選ぶ。選べる回数の合計は、調査地点の数と同じ15回。レベルアップとは別に数える。

| 成果 | 効果 | 回数 |
|------|------|------|
| 見切りの刃 | 見切った後の攻撃の倍率 +0.5 | 2 |
| 先読み | 見切りになる間が75ms 延びる | 2 |
| 生還の意志 | 最大HP+3、その分だけ回復 | 4 |
| 長い踏み込み | 回避で進む距離 +1マス | 1 |
| 奥義 | 技の威力 +50% | 2 |
| 速記 | 調査の速さ +40% | 3 |
| 静かな手 | 警報で現れる敵が1体減る | 1 |

### 層ごとの仕掛け

数値は `game-balance.ts` の `layer`、判定は `layer-feature.ts` にある。

| 層 | 仕掛け |
|----|------|
| 第二層 | 迷宮のまねた調査地点が1つ混じる。灯りが途切れるのが見分ける印で、触れると警報だけが鳴る |
| 第三層 | 調べ始めると周りの道が塞がる。調べ終えるか、9秒たつと開く |
| 第四層 | 7秒ごとに2.5秒、壁の脈が光る。その間は敵が1.6倍速く動き、調査は2倍の速さで進む。光る前に前ぶれがある |
| 最深部 | 鍵は中枢の番人が持つ |

### 地図の手がかり

- ステージ開始時に、鍵とボスのおおよその方角（開始位置から見た8方位）を地図の縁に示す。位置は示さない。見つけると方角は消える
- 一度画面に映った鍵（黄のひし形）・回復薬（緑の十字）・ボス（赤い冠）・調査地点（水色の六角形。終えると灰色）は、離れても地図に残る。ボスは最後に見た位置に残る。拾う・倒すと消える。鍵を1つ持ったら、残りの鍵の印と方角も消える
- 小地図は戦場に重ねず、戦場の下の帯か操作ボタンの右のうち、広く取れるほうに置く。操作ボタンを出さない PC の画面では、戦場の右の欄に置く。どちらにも置けない小さな画面では、地図のボタンを押すまで出さない

### HP 自動回復

- 一定時間（基本12秒）ごとに HP が 1 回復する
- 回復量ボーナス（healBonus）により回復間隔が短縮される（ボーナス1あたり1秒短縮、最短5秒）
- 戦闘中も自動で回復するため、慎重な立ち回りが生存率を高める

### 画面の見た目

「灯り一つで古代の遺跡を調べる調査員」を軸に、暗い遺跡・暖かい灯り・調査端末の青緑でそろえる。

- **地形**: 床の石畳・壁の正面・壁の天面を、層ごとの配色から組み立てる（画像ファイルは使わない）。色は層ごとに、琥珀・蒼・青緑・紫・深紅
- **光**: 自分の灯りは壁で遮られ、曲がり角の先は暗い。松明・敵の核・品・ゴールも光る。暗い所でも敵と品は見える明るさを残す
- **敵**: 部品（球・手足・板・光る核）の組み合わせから作るドット絵。溜めと攻撃では核の光が広がる
- **ボスの体力**: ボスに9マスまで近づくと、戦場の下端に名前と体力を出す
- **画面の広さ**: 幅480px未満では戦場を横11マスにして1マスを大きく見せる。マウスで操作する幅900px以上の画面では十字ボタンを出さず、右の欄に能力値と小地図を置く。能力値は一時停止の画面でも見られる

### 物語と結末

筋・人物・謎の答えの設計は `.docs/ipne-20270101-02/story.md` にある。

- プロローグ、層の合間、結末を、絵1枚と本文の場面で見せる。押すまで次へ進まない（Enter・スペース・画面のどこを押しても進む。まとめて飛ばすこともできる）
- 層の調査記録を3件とも読むと、その層のあとに、三人の過去の場面が加わる
- 結末は、これまでの挑戦で読んだ記録の累計で3つに分かれる（0〜4件／5〜14件／15件）。速さの評価とは独立。最終クリアの画面に、見た結末と、次の結末までの残り件数を出す

### ステージクリア報酬

ボス撃破後、次ステージへ進む前に特別な報酬を1つ選択できる（最大HP+5、攻撃力+1、各種能力強化）。

### 挑戦の結果と記録

- ゲームオーバーと最終クリアの画面に、到達ステージ・経過時間・撃破数・レベル・最大コンボ・調査記録の数・選んだ報酬を出す
- 最終クリアでは、進み方に応じた称号も付く（無傷の踏破／影の潜行者＝倒したボスが最深部の番人だけ／核の破壊者＝全ステージのボスを撃破／調査完了＝累計で記録15件をすべて回収）
- 職業選択の画面に、職業ごとの最速タイムと最深到達を出す。最深到達は、ステージに入った時点・倒れた時点・全ステージ突破の時点で更新する
- 保存先は、最速タイムが `ipne_best_records`、最深到達が `ipne_deepest_records`。1ステージだけだった旧版の記録もそのまま読め、5ステージのクリアで置き換わるときは `legacy` に残す

## 操作方法

- **WASD / 矢印キー**: 移動
- **スペース**: 攻撃（押したまま方向を入れると、動かずに向きだけ変わる）
- **Shift / Q**: 回避
- **E**: 職業技（気力が満タンのとき）
- **M**: オートマップ切り替え
- **H**: ヘルプ
- **Esc**: 一時停止（開いている画面があれば閉じる）
- **モバイル**: 左に十字ボタン、右に攻撃・技・回避ボタン・右上のボタン（強化・ヘルプ・一時停止・マップ）

## 技術詳細

### ファイル構成

再エクスポートだけの窓口（`index.ts` など）は置かず、定義元のファイルを直接 import します。

```
src/features/ipne/
  manifest.ts                       # 登録情報（パス・題名・カード画像・ページの読み込み）
  assets/                           # 画像・動画
  domain/                           # ドメイン層（ビジネスルール、外部依存なし）
    types/                          # 型と種別の定数
      world.ts                      #   TileType, GameMap, Position, Direction, MazeConfig 等
      player.ts                     #   Player, PlayerClass, PlayerStats 等
      enemy.ts                      #   Enemy, EnemyType, EnemyState
      gimmicks.ts                   #   Trap, TrapType, Wall, WallType 等
      items.ts                      #   Item, ItemType
      stage.ts                      #   StageNumber, StageConfig, StageRewardType 等
      game-state.ts                 #   ScreenState, CombatState, Rating, GameRecord 等
      feedback.ts                   #   TimerState, GameTimer
      skill.ts / survey.ts          #   職業技の見た目・調査地点と記録
      audio.ts                      #   AudioSettings, SoundEffectType, BgmType 等
    entities/                       # 生成と状態変更（純粋関数。ID は IdGenerator から受け取る）
      player.ts / enemy.ts / trap.ts / wall.ts / item.ts
    value-objects/
      player-class.ts               #   職業設定（WARRIOR, THIEF）
    services/                       # ドメインサービス
      combat-service.ts             #   戦闘判定・ダメージ計算
      insight-service.ts            #   調査の成果の抽選と適用
      layer-feature.ts              #   層ごとの仕掛け（塞がる道・脈）
      collision-service.ts          #   衝突判定
      line-movement.ts              #   壁の手前まで直線に進むマス（回避・影走りで共用）
      dash-service.ts               #   回避と見切り
      skill-service.ts              #   気力と職業技
      survey-placement.ts           #   調査地点の配置
      movement-service.ts           #   連続移動
      geometry-service.ts           #   距離計算
      pathfinder-service.ts         #   経路探索
      maze-generator.ts             #   迷路生成（BSP法）
      map-service.ts                #   マップの作成
      upgrade-service.ts            #   強化の抽選・特性の定義と適用
      progression-service.ts        #   レベルアップ・能力値成長・ステージ報酬
      goal-service.ts               #   ゴール判定
      run-result.ts                 #   挑戦の結果・称号・最深到達の比較
      ending-service.ts             #   クリアタイムの評価・ゲームオーバーの文
      combo-service.ts              #   コンボカウンター
      gimmick-placement/            #   罠と特殊壁の配置（候補の検出・採点・決定）
    policies/enemy-ai/              # 敵AI（Strategy パターン）
      ai-geometry.ts                #   方向計算・検知と追跡の判定
      enemy-movement.ts             #   1歩の移動・突進
      attack-state.ts               #   攻撃可否・構え・攻撃/ノックバック状態の解決
      attack-reach.ts               #   攻撃が届くマス（当たり判定と床の予告で共用）
      behaviors/                    #   敵タイプ別の動き（patrol/charge/ranged/flee）
      enemy-ai-policy-registry.ts   #   種類から動きを選ぶ登録簿
      policies.ts / types.ts        #   登録簿の中身と型
      enemy-orchestrator.ts         #   全敵の一括更新・接触/攻撃ダメージの解決
    config/
      stage-config.ts               #   5ステージの設定
      game-balance.ts               #   バランス定数
      story.ts                      #   プロローグと層の合間の物語・評価別の報告・報酬の選択肢
      endings.ts                    #   記録の数で分かれる結末
      survey-records.ts             #   調査記録の本文
      guide.ts                      #   チュートリアルとヘルプの説明文
      tips.ts                       #   場面に応じて1回だけ出す手がかり
    ports/                          # 依存を差し替えるためのインターフェース
      id-generator.ts / random-provider.ts / clock-provider.ts
    contracts/
      assertions.ts                 #   DbC のアサーション（require, ensure, invariant 等）
  application/                      # アプリケーション層
    engine/
      tick-game-state.ts            #   1回分のゲーム更新（下の use-cases を順に呼ぶ）
    use-cases/
      resolve-player-damage.ts      #   ダメージ解決
      resolve-attack-outcome.ts     #   攻撃・技の結果（気力・コンボ・ドロップ・レベルアップ）
      resolve-survey.ts             #   調査の進み・警報・報酬
      resolve-item-pickup-effects.ts #  アイテム取得効果
      resolve-knockback.ts          #   ノックバック
      resolve-traps.ts              #   罠の発動
      resolve-regen.ts              #   HP 自動回復
      resolve-enemy-updates.ts      #   敵更新・死亡した敵の除去
      enemy-spawner.ts              #   敵の配置・警報で現れる敵
      auto-mapping.ts               #   オートマップ
      map-clues.ts                  #   見たものの印・鍵とボスの方角
      draw-map-clues.ts             #   印と方角の描画
    services/
      timer-service.ts              #   ゲームタイマー
  infrastructure/                   # インフラ層（外部依存の実装）
    audio/                          #   音声
      bgm.ts                        #     BGM
      sound-effect.ts               #     効果音
      audio-context.ts              #     AudioContext の管理
      audio-settings.ts             #     音量・ミュートの設定と保存
    browser/browser-env-provider.ts #   ブラウザ環境
    clock/clock-provider.ts         #   ClockProvider の実装
    clock/pausable-clock.ts         #   一時停止できるゲーム内の時計
    random/random-provider.ts       #   RandomProvider の実装
    id/sequential-id-generator.ts   #   IdGenerator の実装
    storage/                        #   localStorage の抽象と、クリア記録・最深到達の保存
    debug/debug-service.ts          #   デバッグ表示
  presentation/                     # プレゼンテーション層（React UI）
    IpnePage.tsx                    #   ページ（manifest から読み込まれる入口）
    IpnePage.styles.ts              #   スタイルコンポーネント
    config.ts                       #   スプライトの大きさ
    hooks/
      use-game-state.ts             #   画面全体の状態をまとめるフック
      use-game-setup.ts             #   マップ生成・初期化
      use-player-actions.ts         #   プレイヤーの操作（移動・向き・攻撃・回避・技）
      player-action-feedback.ts     #   攻撃・技の結果を音と演出に反映
      use-screen-transition.ts      #   画面遷移
      use-pause.ts                  #   重ねて出す画面の開閉と一時停止
      use-stage-management.ts       #   ステージ進行・報酬・引き継ぎ
      use-game-audio.ts             #   BGM の切り替え・音声設定
      use-boss-battle.ts            #   ボス戦の最中かどうかの判定
      use-game-loop.ts              #   ゲームループ
      use-tips.ts                   #   手がかりの表示と既読の保存
      use-effect-dispatcher.ts      #   更新結果を音・表示へ振り分ける
    screens/
      Title.tsx                     #   タイトル
      StorySlides.tsx               #   物語の場面（プロローグ・層の合間・結末で共用）
      Game.tsx                      #   メインゲーム画面
      GameCanvas.tsx / GameHUD.tsx / GameControls.tsx / GameModals.tsx
      BossBar.tsx / PlayerStatList.tsx / KeyGuide.tsx / HudIcons.tsx  # ボスの体力・能力値・キーの早見・図柄
      Tutorial.tsx / PauseMenu.tsx  #   初回のチュートリアル・一時停止
      StageClear.tsx / StageReward.tsx  # ステージの合間
      FinalClear.tsx / Clear.tsx    #   最終クリア・ゲームオーバー
      ActionButtons.tsx / ActionStatus.tsx  # 回避・技のボタン、気力と調査の残り
      SurveyNotice.tsx / SurveyLog.tsx      # 調査を終えた知らせ、記録の読み返し
      InsightOverlay.tsx            #   調査の成果の選択
      OwnedPerks.tsx                #   習得済みの特性と成果（強化の選択・一時停止で共用）
      RunSummary.tsx                #   挑戦の結果の一覧（上の2画面で共用）
      MiniMap.tsx / mini-map-layout.ts #  小地図と、その置き場所
      use-game-render.ts            #   Canvas 描画の呼び出し
      render/                       #   Canvas 描画（地形・光・敵の攻撃の予告・調査地点・敵・技・プレイヤー・重ね表示）
    hud-theme.ts                    #   画面の部品の色と書体
    sprites/                        #   ドット絵と描画（sprite-sculptor が部品から組み立て、terrain-* が地形を描く）
    effects/                        #   エフェクトシステム（後述）
    services/
      viewport-service.ts           #   ビューポート・タイルの大きさ
      story-images.ts / ending-asset-provider.ts  # 画像・動画の選択
    state/
      use-synced-state.ts           #   state と ref の同期
  __tests__/                        # テスト（対象の隣に置いたものもある）
    builders/ helpers/ mocks/       #   テストデータ・補助・差し替え用の実装
    integration/ scenarios/         #   統合テスト・決定的シナリオ
```

### エフェクトシステム

視覚演出を統合管理するシステム。パーティクル、フローティングテキスト、画面エフェクトを提供する。

```
presentation/effects/
  effect-types.ts        # エフェクト型定義
  effect-manager.ts      # エフェクト統合管理（パーティクル上限200個）
  particle-system.ts     # パーティクル生成・更新・描画基盤
  floating-text.ts       # ダメージ数値等のフローティングテキスト（上限30個）
  hit-effect-scaling.ts  # レベル連動ヒットエフェクトスケーリング
  enemy-death.ts         # 敵撃破アニメーション（3フェーズ300ms）
  death-effect.ts        # プレイヤー死亡アニメーション（3フェーズ1500ms）
  boss-effects.ts        # ボス戦演出（WARNING、HP残量オーラ）
  aura.ts                # パワーオーラシステム（レベル連動5段階）
  weapon-effect.ts       # 武器エフェクト（攻撃力連動4段階）
  stage-visual.ts        # ステージ報酬ビジュアルエフェクト
  screen-transition.ts   # 画面遷移演出（フェードイン、暗転）
  item-feedback.ts       # アイテム取得フィードバック
  color-utils.ts         # 色操作ユーティリティ
  effect-factories.ts    # 種別ごとのエフェクト生成
  shake.ts               # 画面シェイク
  hit-stop.ts            # ヒットストップ
  visibility.ts          # 灯りの届く範囲（壁で遮る）
  lighting.ts            # 暗さと光の重ね合わせ
```

#### コンボシステム

短時間連続撃破でコンボカウンターが加算され、エフェクト演出が強化される。

- コンボ時間窓: 3秒
- 表示最小値: 2コンボ以上
- エフェクト倍率: 最大1.8倍（10コンボ以上）
- ダメージには影響しない
- 3コンボ以上の撃破では、15%の確率で敵が回復薬（小）を落とす（もともと品を落とす敵は、その抽選を優先する）

#### ステージ別BGM

各ステージに固有の BGM パターンを割り当て、進行に応じた雰囲気変化を実現する。

| ステージ | トーン | 波形 |
|---------|--------|------|
| 1 | 探索的 | triangle |
| 2 | 神秘的 | triangle+sine |
| 3 | 不安 | sawtooth+triangle |
| 4 | 重厚 | sawtooth |
| 5 | 激しい | square+sawtooth |
| ボス戦 | 緊迫 | square |

ボス戦の BGM は、ボス（ミニボス・メガボスを含む）に5マスまで近づくと始まり、倒すか、ボスの追跡範囲から逃げ切るとステージの BGM に戻る。

### 状態管理

- React Hooks（`useState`, `useRef`, `useCallback`, `useEffect`）
- カスタムフック（`useGameLoop`・`useGameState`・`useSyncedState` など）でプレゼンテーション層を分離

### 使用技術

- **Canvas 2D**: タイルベース描画
- **Web Audio API**: BGM・効果音
- **レイヤードアーキテクチャ**: application / domain / infrastructure / presentation の4層
- **ローグライク要素**: ランダム迷路生成、リアルタイム戦闘、クラスシステム、レベルアップ
- **5ステージ進行**: 段階的な難易度上昇、層ごとの配色、ステージクリア報酬
- **成長システム**: 撃破数ベースのレベルアップ（最大Lv22）、能力値5種と特性6種からの抽選、HP自動回復
- **オートマップ**: 探索済みエリアの自動記録
- **ヘルプ**: ゲーム中に操作方法と鍵のルールを表示（表示中は時間が止まる）
