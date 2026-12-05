# 灰燼の城壁 反復7 段階3 本番6ステージ 実装計画

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 暫定ステージ（すべて `PLAINS_MAP`）を、専用のマップと台本を持つ本番6ステージに置き換え、難度の土台（総HP・時間圧 W=100・レーン数）が層ごとに単調に増えることをテストで固定する。

**Architecture:** マップは `domain/board/stage-maps.ts`（新規）、ステージは `domain/expedition/stage-pool.ts`（`STAGES` に置き換え）、3つの量は `domain/expedition/stage-difficulty.ts`（新規・純粋関数）。`StageMap` に `laneNames` を足し、presentation のレーン名と印をそこから引く。`demands` を消し、シミュレーションの獲得戦略から `nextDemands` を外す。

**Tech Stack:** React 19 / styled-components / Jest 30 / Playwright（ビルド済み dist）

**Spec:** `docs/superpowers/specs/2026-12-06-ashen-rampart-iteration7-stage3-design.md`（本人承認 2026-12-06）。マップの座標の出どころ: `docs/superpowers/specs/2026-12-06-ashen-rampart-iteration7-stage3-maps-draft.py` の `MAPS`。親: `docs/superpowers/specs/2026-09-23-ashen-rampart-iteration7-design.md` §5

## Global Constraints

- 盤面 9×7・砦はすべて (8,3)。`PLAINS_MAP`・`PLAINS_WAVES` の座標と台本は変えない（`laneNames: ['北','南']` だけ足す）
- 時間圧の窓 **`W = 100` tick**（設計書 §6。動かさない）。時間圧＝出現 tick `t` が `[s, s+W)` に入る敵の HP の合計の、`s` を出現 tick のどれかに取ったときの最大値
- 単調の規則: 各量について「層 n の2本の最小値 ≥ 層 n−1 の2本の最大値」（n=2,3）
- ステージの id: `narrows`・`dry-creek`（層1）、`quarry`・`raven-valley`（層2）、`castle-town`・`ash-hill`（層3）。名前は 隘路・涸れ沢・石切場・鴉の谷・城下・灰の丘（「（暫定）」を付けない）
- 台本は設計書 §5 の表のとおり（鴉の谷の北の雑兵3 は 360 tick。設計書 §7.1）。**各ステージの `waves` は `startTick` の昇順**（予告の `nextWavePreview` は配列の順で次の波を探す）
- レーンの印: 0＝丸・1＝四角・2＝三角。レーン名は `StageMap.laneNames`
- ログは **v9**（`ashen-rampart:play-log-v9`）
- `any`・`dangerouslySetInnerHTML` 禁止。コメント・文言は日本語。コミットのトレーラーは実際に作業したモデルの名義
- 重いテスト: サブエージェントは対象ファイルだけ。`useAshenRampartGame.test.ts` は `-t` で絞る。`npm test` 全体・`npm run ci`・build・E2E・manual テストの実行はコントローラ

## Review Focus

- **3レーンの城下で、北と南の敵が砦の上下 (8,2)・(8,4) から入り、中の敵の印・束ねと重ならない** → Task 7 の E2E（城下の開始から決着まで、手札と盤面が画面の中）と撮影
- **鴉の谷の共有区間 (4,3)〜(8,3) で、南の敵も北の印の道を進む**（道の持ち主の表示が北でも、南の敵は正しく砦へ向かう）→ Task 1 のテスト（南のレーンの点列が (4,3)〜(8,3) を含む）
- **遠征の抽選は各層から1本**（8通り）で、同じ層の2本が同じ遠征に出ない → Task 2 のテスト
- **予告のレーン名**: 隘路（1レーン）で「次: 西 …」、城下で「中」が出る → Task 3 のテスト
- **暫定ステージの id を読むコード（ログ・遠征の記録）が新しい id で壊れない** → Task 5 の全体実行

---

## ファイルの地図

| ファイル | 役割 | 状態 |
|---|---|---|
| `domain/board/stage-map.ts` | `StageMap.laneNames` | 変更 |
| `domain/board/stage-maps.ts` | 6マップ | 新規 |
| `domain/expedition/stage-pool.ts` | `STAGES`（6ステージ）・`stagesOfTier` | 変更 |
| `domain/expedition/stage-definition.ts` | `demands` を消す | 変更 |
| `domain/expedition/stage-difficulty.ts` | 総HP・時間圧・レーン数 | 新規 |
| `presentation/BoardGrid.tsx`・`RunSummary.tsx`・`wave-preview.ts` | 印3種・レーン名 | 変更 |
| `application/simulation/expedition-simulation.ts`・`counterfactual.ts` | `nextDemands` を外す | 変更 |
| `application/simulation/fixtures/provisional-stages.ts` | 暫定ステージの台本（テスト用・`demands` なし） | 新規 |
| `infrastructure/play-log/local-storage-play-log.ts` | v9 | 変更 |
| `e2e/ashen-rampart/fixtures/*`・各 spec | 新しいステージの固定値 | 変更 |

（`domain/`・`application/`・`presentation/`・`infrastructure/` は `src/features/ashen-rampart/` の下）

---

### Task 1: 6マップと `laneNames`

**Files:** Create: `domain/board/stage-maps.ts`・`stage-maps.test.ts`。Modify: `domain/board/stage-map.ts`（`laneNames: string[]` を必須で足す。`PLAINS_MAP` に `['北','南']`）

**Interfaces:** Produces: `NARROWS_MAP`・`DRY_CREEK_MAP`・`QUARRY_MAP`・`RAVEN_VALLEY_MAP`・`CASTLE_TOWN_MAP`・`ASH_HILL_MAP: StageMap`（id は Global Constraints のステージの id と同じ）、`STAGE_MAPS: readonly StageMap[]`（この順）。`laneNames`: 隘路 `['西']`、城下 `['北','中','南']`、ほかは `['北','南']`

- [ ] **Step 1: 失敗するテストを書く**（`stage-maps.test.ts`）: 座標は `…-maps-draft.py` の `MAPS` を写したもの（涸れ沢は直した版）を期待値に置き、`toEqual` で比べる／`it.each(STAGE_MAPS)`: 9×7・各レーンの隣り合うセルはマンハッタン距離1・最後は (8,3)・レーン内に重複なし・高台は道の外・滞留は道の上・`laneNames.length === lanes.length`／涸れ沢の2レーンは (8,3) 以外のセルを共有しない／鴉の谷の南のレーンが (4,3)〜(8,3) を含む／城下の砦の手前のセルは北 (8,2)・中 (7,3)・南 (8,4)
- [ ] **Step 2: 赤を確かめる** — `npx jest src/features/ashen-rampart/domain/board`
- [ ] **Step 3: 実装する**。`laneNames` を必須にして型エラーになる箇所（テストのマップの手組みなど）は `laneNames` を足す
- [ ] **Step 4: 緑を確かめる** — `domain/board` と `npm run typecheck` 0
- [ ] **Step 5: コミット** — `feat(ashen-rampart): 段階3 の6マップとレーン名を足す`

---

### Task 2: 6ステージの台本と難度の土台

**Files:** Create: `domain/expedition/stage-difficulty.ts`・`stage-difficulty.test.ts`。Modify: `domain/expedition/stage-pool.ts`（`PROVISIONAL_STAGES` を `STAGES` に置き換え）・`stage-pool.test.ts`・`stage-definition.ts`（`demands` を消す）・`domain/combat/enemies.test.ts`（射程持ちのレーンの検査を凍結台本だけに）・`domain/combat/enemies.ts`（docstring の「北レーン専属の3種」を直す）・**`domain/expedition/acquisition.test.ts`・`expedition-state.test.ts`・`domain/combat/run-simulation-collecting.test.ts`**（`PROVISIONAL_STAGES` を import しているので、この Task で `STAGES` に移す）。`axis-strategy.ts` は `demands` を読まず manual の記録が使うので触らない

**Interfaces:**
- Produces（`stage-difficulty.ts`）: `TIME_PRESSURE_WINDOW_TICKS = 100`、`timePressureOf(waves: readonly WaveDefinition[], windowTicks?: number): number`、`laneCountOf(map: StageMap): number`。総HP は既存の `totalEnemyHp`（`waves.ts`）を使う（重複して作らない）
- Produces（`stage-pool.ts`）: `STAGES: readonly StageDefinition[]`（6本・層の順）、`stagesOfTier(tier)` は今のまま
- `StageDefinition` は `{ id; name; tier; map; waves }`（`demands` なし）

- [ ] **Step 1: 失敗するテストを書く**
  - `stage-difficulty.test.ts`: 手で数えられる小さな台本で `totalHpOf`・`timePressureOf`（窓の端: `s+W` ちょうどは含まない）を確かめる／`STAGES` の値が設計書 §6 の表と一致（隘路 244・100・1／涸れ沢 192・88・2／石切場 379・194・2／鴉の谷 352・192・2／城下 546・342・3／灰の丘 623・357・2。違えば**止めて報告**）
  - 単調の規則を3つの量それぞれで表明（Global Constraints の規則）
  - `stage-pool.test.ts`: 6本・各層2本・id と名前と層が Global Constraints のとおり・各ステージのマップが Task 1 の対応するもの／台本の `laneIndex` がそのマップのレーン数未満／`demands` が型にも値にも無い（`'demands' in stage` が false）
  - 全ステージの `waves` が `startTick` の昇順
  - 抽選の「各層1本・8通り」は既存の `stage-draw.test.ts` が守っている（新しく書かない。`STAGES` で緑を確かめる）
  - **`STAGES` の並びは各層で暫定の a→b と同じ添字**（隘路・涸れ沢／石切場・鴉の谷／城下・灰の丘）。シードとステージの対応を保つ（シード 1 → 涸れ沢・2 → 城下・4 と 748559145 → 隘路）。`stage-pool.test` で `drawStages` のこの対応を表明する
- [ ] **Step 2: 赤を確かめる** — `npx jest src/features/ashen-rampart/domain/expedition src/features/ashen-rampart/domain/combat/enemies.test.ts`
- [ ] **Step 3: 実装する**。台本は設計書 §5 の表をそのまま（間隔を書いていないものは群れ 1・雑兵 8・俊足 6）。`stage-pool.ts` 冒頭の「暫定」のコメントを本番の説明に直す
- [ ] **Step 4: 緑を確かめる**（Step 2 と同じ）。`npm run typecheck` の赤は Task 4・5 で直すものが残ってよい（どこが赤かを報告に書く）。`domain/` の中に型エラーが残らないこと
- [ ] **Step 5: コミット** — `feat(ashen-rampart): 本番6ステージの台本と、層ごとに増える難度の土台を足す`

---

### Task 3: 3レーンの印とレーン名（presentation）

**Files:** Modify: `presentation/BoardGrid.tsx`・`RunSummary.tsx`・`wave-preview.ts`・`StartOverlay.tsx`（とテスト）・予告を出す呼び出し元（`ExpeditionView:61`・`RunStatusBar:49`・`useAshenRampartGame:351`）

**Interfaces:** `nextWavePreview(state: Pick<CombatState, 'waves' | 'tick'>, laneNames: readonly string[]): string`。`RunSummary` はレーン名を map から受け取る（props に `laneNames` を足す）。`LaneMark` の `$shape` は `'circle' | 'square' | 'triangle'`（三角は `clip-path: polygon(50% 0, 100% 100%, 0 100%)`）

- [ ] **Step 1: 失敗するテストを書く**: 城下の盤面でレーン0・1・2の道のマスの印が丸・四角・三角（`LaneMark` に `data-shape` を足して見る）／`nextWavePreview` が隘路で「西 雑兵…」、城下の中のレーンの敵で「中 …」（「次:」は `WavePreviewLine` が付けるので、「次: 西」は `RunStatusBar` か `StageView` の描画で確かめる）／`RunSummary` が `laneNames` で全レーンを列挙する（`RunSummary.tsx:101` の「北 … / 南 …」の決め打ちも直す）／`LANE_LABELS` と `laneIndex % 2` がソースに無い／開始説明が「射程を持つ敵は、経路の脇に置いた守り手も射程内なら壊します」（設計書 §7.1）
- [ ] **Step 2: 赤を確かめる**
- [ ] **Step 3: 実装する**
- [ ] **Step 4: 緑を確かめる**（`BoardGrid`・`RunSummary`・`wave-preview`・`StageView`・`RunStatusBar` のテスト）
- [ ] **Step 5: コミット** — `feat(ashen-rampart): レーンの印を3種類にし、レーン名をマップから出す`

---

### Task 3b: 構築画面と遠征の帯の予告（設計書 §7.1）

**Files:** Create: `presentation/stage-preview.ts`・`stage-preview.test.ts`。Modify: `DeckBuilder.tsx`（足元の帯の予約した欄）・`ExpeditionView.tsx`（獲得の3択の画面）とテスト

**Interfaces:** `tierPreviewOf(tier: StageTier): string` — 「層1: 隘路 または 涸れ沢（雑兵・俊足・重装・群れ）」のように、その層の2本の名前と、2本の台本に出る敵の種類（`ENEMY_IDS` の順・重複なし）。`stagePreviewOf(stage: StageDefinition): string` — 「次: 石切場（雑兵・群れ・盾衛・俊足）」

- [ ] **Step 1: 失敗するテストを書く**: 2つの関数の文字列（`STAGES` の台本から計算した敵の種類と一致。宣言を書かない）／構築画面の足元の帯に層1 の予告が出る（`DeckBuilder`）／獲得の3択の画面に次のステージの予告が出る（`ExpeditionView`）
- [ ] **Step 2〜4**: 赤 → 実装 → 緑（対象ファイル）。足元の帯・遠征の帯の高さが変わらない（予約した欄に収める。収まらなければ短い形「層1: 隘路／涸れ沢」に切り替え、止めて報告）
- [ ] **Step 5: コミット** — `feat(ashen-rampart): 構築画面と獲得の画面に、台本から作った次のステージの予告を出す`

---

### Task 4: 暫定ステージに依存するテストとシミュレーションを移す

**Files:**
- Create: `application/simulation/fixtures/provisional-stages.ts`（`PROVISIONAL_STAGES` の台本と `PLAINS_MAP` を `demands` なしで写す。「段階3 で製品から消した暫定ステージ。CI に常駐するテストの場面を保つためだけに残す」とコメント）
- Modify: `application/simulation/expedition-simulation.ts`・`counterfactual.ts`（`AcquireStrategy` から `nextDemands` を外す。`demandAwareAcquire`・`worstDemandAcquire` など軸を使う獲得戦略を消す。`counterfactual.ts` の `record` から `nextDemands` を消す。**反実仮想の既定の獲得戦略は「最後の提示から、実ランで取った札以外の先頭」**（`counterfactual.ts:194` の `worstDemandAcquire` を置き換える）。`counterfactual.test.ts` の軸の戦略の describe（17〜88 行付近）は消す）、CI に常駐するシミュレーションのテスト（`expedition-simulation.test`・`expedition-replay.test`・`counterfactual.test`・`counterfactual-confound.test`・`expedition-gate.test`）の既定の獲得戦略を `randomAcquireOf(createSeededRandom(seed))` に。**獲得戦略は実行のたびに新しく作る**（乱数の状態を共有すると、同じ `args` で2回回して `toEqual` を取る決定性のテストが壊れる）。`expedition-gate.test.ts` の demandAware の腕（82 行・85〜112 行付近）は消すか、random と noAcquire の比較に書き換える
- Modify: 暫定ステージの id を名指ししている単体テスト、および **`PLAINS_MAP` と遠征（シード）を組み合わせて平原の座標を暗黙に使うテスト**（例 `AshenRampartGame.test.tsx:326` の `laneOf(PLAINS_MAP,0)[3]`。`grep -rn "PLAINS_MAP" src` で遠征を開くテストを洗う）（`record-abandoned-expeditions.test`・`AshenRampartGame.test`・`StageEnemyList.test`・`StageView.test`・`useAshenRampartGame.test`・`useAshenRampartGame.threat.test`・`useExpedition.test`）を新しいステージに移す。場面が新しいステージで作れないもの（例: 射程持ちのいる涸れ沢・城下の6種）は、新しいステージで同じ性質を持つものを選ぶ（城下は今も6種に近いので `castle-town` で6種が出るかを確かめ、出なければ止めて報告）
- Modify: `demands` に依存する manual の記録（`axis-demand-gate`・`axis-effect-gate`・`axis-knockout-sanity`・`arm-exclusion-pilot`・`expedition-gate-redo`・`stage-demand-audit.retracted`）は冒頭に「段階3（2026-12-06）で `demands` を消したので走らない。過去の測定の記録として残す」と書き、`describe.skip` にする（型エラーにならないよう、消した関数の import は外し、本体は残せる範囲で残す）

- [ ] **Step 1**: `counterfactual-confound.test.ts` など固定シードの場面に依存するテストは、`fixtures/provisional-stages.ts` を `jest.mock` で差し込んで今の場面を保つ。差し込んでも赤なら止めて報告
- [ ] **Step 2**: `npx jest src/features/ashen-rampart --testPathIgnorePatterns manual -t "<変えたテストの名前>"` で各ファイルを緑に。`useAshenRampartGame.test.ts` は `-t` で絞る
- [ ] **Step 3**: `npm run typecheck`・`npx eslint src/features/ashen-rampart --max-warnings 0` 0。`grep -rn "demands\|PROVISIONAL_STAGES\|prov-t" src` が `fixtures/provisional-stages.ts` と skip した manual の記録と、それらを使うテストだけ
- [ ] **Step 4: コミット** — `refactor(ashen-rampart): 暫定ステージと要求軸をテスト用の固定データへ移し、製品から消す`

---

### Task 5: ログ v9 と全体（コントローラ）

- [ ] **Step 1**（サブエージェント）: `PLAY_LOG_STORAGE_KEY = 'ashen-rampart:play-log-v9'`・`SCHEMA_VERSION = 9`（コメントに「段階3 で暫定ステージを本番6ステージに置き換えた」）。v8 を「古い鍵を読まず、消しもしない」の表に足す。版 8 を前提にしたテストと e2e の鍵（`layout-helpers.ts`・`expedition-flow.spec.ts`・`layout-stability.spec.ts`）を v9 に。コミット `feat(ashen-rampart): ログを v9 にし、暫定ステージのログと分ける`
- [ ] **Step 2**（コントローラ）: `npm test` 全体と `npm run typecheck`・`npm run lint:ci`。赤は直す（閾値を緩めない）

---

### Task 6: E2E の固定値を新しいステージで探し直す

**Files:** Modify: `application/simulation/e2e-fixtures.manual.test.ts`（6枚の手札・簡略化した側の6枚・城下へ進む台本）・`e2e/ashen-rampart/fixtures/*.json`（コントローラが走らせて書き直す）・暫定ステージのシードや id に依存する e2e（`mesh-photos`・`ghost-photos`・`redesign-photos` などの「涸れ沢を引くシード '1'」、`screen-layout.spec.ts` の城下の6種・層1 のあふれる高さの計測、`layout-stability.spec.ts`）

- [ ] **Step 1**（サブエージェント）: 各 spec がどのステージ・シード・セルを前提にしているかを洗い出し、新しいステージで同じ性質を満たす固定値を探す manual の `it` を足すか直す（例: 「層1 で射程持ちがいて斜線の撮影で使った涸れ沢」→ 新しい涸れ沢には射程持ち（雑兵）が北にいる）。撮影の spec（`mesh-*`・`stripe-*`・`ghost-*`・`redesign-*`）は過去の記録なので、走らせない前提のまま `test.skip` の理由に「段階3 でステージが変わった」を足すだけでよい
- [ ] **Step 2**（コントローラ）: manual を走らせて fixtures を書き直し、`npm run build` → `CI=1 PLAYWRIGHT_BROWSERS_PATH=$PW npx playwright test e2e/ashen-rampart/ --grep-invert "計測" --retries=0` で全体を緑に。層1 の敵の欄があふれる高さは測り直して `OVERFLOW_HEIGHT` を直す（変わったら設計書 §8 の後に記録）
- [ ] **Step 3**: コミット `test(ashen-rampart): E2E の固定値を本番6ステージで探し直す`

---

### Task 7: 撮影と本人確認（コントローラ）

- [ ] **Step 1**: `e2e/ashen-rampart/stage3-photos.spec.ts`（サブエージェントが書く。`ASHEN_LAYOUT_OUT` が要る。1280×720）: 6ステージそれぞれの開始直後の戦闘画面を `2026-12-06-ashen-rampart-iteration7-stage3-<id>.png` に撮る（ステージを確実に出すシードは manual で探すか、層1 の2本はシードで、層2・3 は城下の台本のやり方で進める。進められないステージは開始説明の後の構築画面の予告で代える）。目で確かめて保全
- [ ] **Step 2**: `npm run ci`
- [ ] **Step 3**: 本人に6枚をまとめて「この画面で、困るところ・分からないところはありますか」。答えを設計書に原文で記録。通れば PR
