# 灰燼の城壁 反復8（マナ曲線）Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** デッキ20枚・魔力炉の上限8・重い札3種・ステージの型（序盤から速い／後半に重い）・組む前の来方の表示を入れて、「速攻」と「後からどっかり」を選び分けられるようにする。

**Architecture:** 既存の Clean Architecture（`src/features/ashen-rampart/` の domain / application / presentation）にそのまま乗せる。新しい type・能力は足さず、札は `tower` の数値だけ、ステージは `StageDefinition` に `tempo` を1つ足すだけにする。較正は既存の `stage-calibration.ts`・`expedition-simulation.ts` に新しい打ち手 `rampStrategy` とゲート評価を足して測る。

**Tech Stack:** TypeScript / React 19 / styled-components / Jest 30 / Playwright

**Spec:** `docs/superpowers/specs/2026-12-17-ashen-rampart-iteration8-design.md`（以下「設計書」）

## Global Constraints

- `DECK_SIZE = 20`。魔力炉 `reactor` の同名上限 `maxCopies: 8`。ほかの札は `MAX_COPIES = 3` のまま
- 手札上限 5・ドロー間隔 40 tick・配置の間合い 60 tick（**魔力炉だけに掛かる**。`step-tick.ts:356-358`）・初期マナ 2 は変えない
- 新しい `CardType`・能力を足さない。重い札は `type: 'tower'` の数値だけで作る
- 6ステージの id・名前・マップ・層の中の並び順（`STAGES` の順）は変えない。`waves` だけ書き直す
- 型の表示文言: `rush` →「序盤から速い」、`late` →「後半に重い」
- `balance.test.ts`（20枚時代の凍結記録）は触らない
- `any` 禁止、コメントは日本語、テストは対象と同じディレクトリに `*.test.ts(x)`
- **重いテストはサブエージェントが回さない。** `npm test` / `npm run ci` / `npx jest src/features/ashen-rampart`（全体）/ `domain/combat` 全体 / `ASHEN_RAMPART_*` 付きの測定 / E2E はコントローラが回す。サブエージェントはタスクに名指しした単一ファイルのテストだけを回す。詰まったら待ちループに入らず `BLOCKED` で報告する
- コミットは Conventional Commits・日本語。トレーラーは実際に作業したモデルの名義
- **型を変えたタスクは `npm run typecheck` を回す**（軽い。サブエージェントが回してよい）。jest（SWC）は型を見ない
- 計画の検証（2026-12-17・確信度60以上 16件）を反映済み。既存テストの不変条件を変えるときは、変える理由をテストのコメントに書く

## Review Focus

1. **20枚に変えた後の既存テストの直し漏れ** — 12枚を前提にした fixture が `validateDeck` で弾かれ、無関係なテストが赤くなる。Task 2 で `DECK_SIZE` を参照する全テストファイルを直す（参照箇所は §「参照箇所」に列挙）
2. **構築画面のシードと遠征のステージの不一致** — 画面に出した3ステージと、実際に始まる3ステージが違うと機能そのものが嘘になる。Task 6 で「同じシードなら `previewExpeditionStages` と `startExpedition(...).stages` が一致する」をシード 50 本で固定する
3. **シード欄を書き換えた途中の値（空・数字以外）** — 欄が空や不正な間はプレビューを出さず「シードを数字で入れると戦うステージが出ます」を出す。Task 6 でテストする
4. **魔力炉を8枚入れたデッキの強化** — 強化版の魔力炉（間隔 60→36）が8枚に一度に効く。壊れていないかは較正（Task 8）の K1〜K5 で見る。ユニットテストは足さない
5. **「同じデッキで別のシードに挑む」で構築画面に戻ったとき、前回のシードが残る事故の再発**（`SeedField.tsx` の冒頭コメントの事故）— 戻るたびに**新しい**シードが入ることを Task 6 でテストする

## 参照箇所（調査済み）

- `DECK_SIZE` / `MAX_COPIES` / `maxCopiesOf`: `domain/cards/deck-builder.ts:65,76-77,113,128`、`presentation/DeckBuilder.tsx:158,162`、`presentation/DeckCardRow.tsx:106`
- `DECK_SIZE` を前提にしたテスト: `deck-builder.test` / `card-pool.test` / `DeckBuilder.test` / `start-run.test` / `start-expedition.test` / `axis-knockout.test` / `AshenRampartGame.test` / `useAshenRampartGame.test` / `DeckCardRow.test`（`balance.test` は除く）
- E2E の12枚直書き: `e2e/ashen-rampart/` の `ghost-photos:91`・`layout-before:58`・`mesh-photos:19,58`・`redesign-photos:18,112`・`stripe-photos:41`（組み立ては `layout-helpers.ts:93-123`）
- E2E のシード固定値: `expedition-flow.spec.ts:18`・`layout-stability.spec.ts:22`
- `e2e/ashen-rampart/deck-footer.spec.ts:24,67`（13種の最後の札が帯に隠れない）

---

### Task 1: 重い札3種を足す

**Files:**
- Modify: `src/features/ashen-rampart/domain/cards/card-pool.ts`（`CARDS` の末尾、`levy` の前）
- Modify: `src/features/ashen-rampart/presentation/art/card-art.tsx`（`CARD_ART` に3件）
- Modify: `src/features/ashen-rampart/presentation/card-text.ts`（`WEAKNESS` に3件）
- Test: `src/features/ashen-rampart/domain/cards/card-pool.test.ts`・`presentation/CardArt.test.tsx`

**既存の不変条件で更新するもの（検証で判明）:** `card-pool.test.ts:28,332,368` と `CardArt.test.tsx:85` の「14種」→「17種」／`:120`「飛行に当たる塔は弩砲と徹甲弩だけ」→ 攻城弩・城塞を足す／`:125`「範囲は火砲台と投石機だけ」→ 大筒を足す。
**守る不変条件:** `:150-159`「HPと攻撃力の逆相関（最も硬い札は攻撃しない）」は設計の不変条件として**守る**。城塞の HP を 50（石壁 60 未満）にしたのはこのため。初期値で逆相関の検査が落ちたら数値を勝手に変えず `BLOCKED` で報告する

**Interfaces:**
- Produces: 札 id `siege-bow`・`great-cannon`・`citadel`（`BUILDABLE_CARD_IDS` に入る）。強化版 `siege-bow+` 等は既存の自動生成で出る

初期値（較正 Task 8 で動かしてよい。動かしたら設計書ではなく計画のこの表と JSON に記録する）:

| id | name | cost | hp | range | damage | cooldownTicks | splashRadius | hitsFlying | description |
|---|---|---|---|---|---|---|---|---|---|
| `siege-bow` | 攻城弩 | 6 | 20 | 3.2 | 36 | 20 | 0 | true | 遠くの一体を重い矢で射抜く。飛行も撃てる。 |
| `great-cannon` | 大筒 | 7 | 24 | 2.4 | 30（初版 28。28 ではノックアウト変種が導出できず Task 1 で変更） | 18 | 1.6 | false | 広く焼き払う。飛行には当たらない。 |
| `citadel` | 城塞 | 8 | 50 | 2.0 | 8 | 4 | 0 | true | 硬く、絶え間なく撃つ。置けば一帯を支える。 |

- [ ] **Step 1: 失敗するテストを書く**（`card-pool.test.ts`）

```ts
describe('重い札（反復8 設計書 §4.2）', () => {
  it.each(['siege-bow', 'great-cannon', 'citadel'])('%s は構築で選べる塔で、コスト6以上', (id) => {
    expect(BUILDABLE_CARD_IDS).toContain(id);
    const card = getCardDefinition(id);
    expect(card.type).toBe('tower');
    expect(card.cost).toBeGreaterThanOrEqual(6);
  });
  it('1マナあたりの DPS は弓兵より低く、1枚あたりの DPS は弓兵の3倍以上（安い札との天秤）', () => {
    const dps = (id: string) => { const t = getCardDefinition(id).tower!; return t.damage / t.cooldownTicks; };
    const arrow = dps('arrow-tower') / getCardDefinition('arrow-tower').cost;
    ['siege-bow', 'great-cannon', 'citadel'].forEach((id) => {
      expect(dps(id) / getCardDefinition(id).cost).toBeLessThan(arrow);
      expect(dps(id)).toBeGreaterThanOrEqual(dps('arrow-tower') * 3);
    });
  });
  it('強化版が引ける', () => {
    ['siege-bow+', 'great-cannon+', 'citadel+'].forEach((id) => expect(getCardDefinition(id).cost).toBeGreaterThanOrEqual(6));
  });
});
```
（`!` は既存テストの書き方に合わせて型ガードに置き換えてよい。`any` は使わない）

- [ ] **Step 2: 走らせて落ちるのを見る** — `npx jest src/features/ashen-rampart/domain/cards/card-pool.test.ts` → FAIL（未知のカード ID）
- [ ] **Step 3: 表のとおり3枚を `CARDS` に足す。** `CARD_ART` は既存の塔の描画関数を流用し（攻城弩→弩砲、大筒→火砲台、城塞→石壁）、色または線の太さで区別がつくようにする。`WEAKNESS` は「コストが重い。序盤には間に合わない」を基本に、大筒は「飛行に当たらない」を足す
- [ ] **Step 4: 通るのを見る** — 同じコマンドで PASS。あわせて `npx jest src/features/ashen-rampart/domain/cards/knockout-cards.test.ts src/features/ashen-rampart/presentation/card-text.test.ts src/features/ashen-rampart/presentation/CardArt.test.tsx` が PASS（ノックアウト変種の導出失敗 0 件を含む）
- [ ] **Step 5: コミット** — `feat(ashen-rampart): 重い札3種（攻城弩・大筒・城塞）を足す`

---

### Task 2: デッキ20枚・魔力炉の上限8・プリセット3種

**Files:**
- Modify: `src/features/ashen-rampart/domain/cards/card-pool.ts`（`DECK_SIZE`、`reactor` に `maxCopies: 8`、`PRESET_DECKS`、関連コメント）
- Modify: `src/features/ashen-rampart/domain/cards/card-definition.ts:107` 付近の `maxCopies` のコメント（「未使用」の記述を直す）
- Modify: `src/features/ashen-rampart/domain/combat/run-simulation.ts:362-365` のコメント（20枚に戻った旨）
- Modify: 12枚・360 tick 前提のテスト。少なくとも: `deck-builder.test` / `card-pool.test`（`:185-186` 同名上限に例外なし → 魔力炉だけ8、`:192` の `['swift','heavy']` → balanced を足す）/ `DeckBuilder.test` / `start-run.test` / `start-expedition.test` / `axis-knockout.test` / `AshenRampartGame.test` / `useAshenRampartGame.test` / `application/simulation/stage-calibration.test.ts:138,259-260` / `domain/expedition/acquisition.test.ts:120` / `domain/expedition/expedition-state.test.ts:113` / `presentation/deck-count-text.test.ts` / `presentation/useExpedition.test.tsx` / `domain/combat/plains-fixture.test.ts`。**Step 4 の最初に `grep -rln "12枚\|toHaveLength(12)\|DECK_SIZE\|360" src/features/ashen-rampart --include=*.test.ts --include=*.test.tsx` で一覧を作り直し、`balance.test.ts` 以外をすべて確かめる**
- Test: `src/features/ashen-rampart/domain/cards/card-pool.test.ts`・`deck-builder.test.ts`

**Interfaces:**
- Consumes: Task 1 の札 id
- Produces: `DECK_SIZE === 20`、`maxCopiesOf('reactor') === 8`、`PRESET_DECKS.swift`（速攻型）・`PRESET_DECKS.heavy`（id は据え置き、name を「どっかり型」へ）・`PRESET_DECKS.balanced`（中間型・新規）。すべて20枚

プリセットの初期の中身（較正 Task 8 で動かしてよい。**並び順は宣言順のまま**）:

- `swift` 速攻型（魔力炉4）: reactor×4, stone-wall×3, arrow-tower×3, spike-trap×3, ballista×3, cannon-tower×2, mud-time×1, piercer×1
- `heavy` どっかり型（魔力炉8）: reactor×8, stone-wall×3, arrow-tower×2, ballista×2, siege-bow×2, great-cannon×1, citadel×2
- `balanced` 中間型（魔力炉6）: reactor×6, stone-wall×3, arrow-tower×3, ballista×3, cannon-tower×2, siege-bow×1, great-cannon×1, citadel×1

- [ ] **Step 1: 失敗するテストを書く**

```ts
// card-pool.test.ts
it('デッキは20枚、魔力炉だけ同名8枚まで（反復8 設計書 §4.1）', () => {
  expect(DECK_SIZE).toBe(20);
  expect(maxCopiesOf('reactor')).toBe(8);
  expect(maxCopiesOf('arrow-tower')).toBe(3);
});
it.each(['swift', 'heavy', 'balanced'])('プリセット %s は構築規則を満たす', (id) => {
  expect(validateDeck(PRESET_DECKS[id]!.cards).isValid).toBe(true);
});
it('魔力炉の枚数は 速攻型 < 中間型 < どっかり型、重い札は速攻型に入らない', () => {
  const count = (id: string, card: string) => PRESET_DECKS[id]!.cards.filter((c) => c === card).length;
  expect(count('swift', 'reactor')).toBeLessThan(count('balanced', 'reactor'));
  expect(count('balanced', 'reactor')).toBeLessThan(count('heavy', 'reactor'));
  expect(PRESET_DECKS.swift!.cards.some((c) => getCardDefinition(c).cost >= 6)).toBe(false);
  expect(PRESET_DECKS.heavy!.name).toBe('どっかり型');
});
// deck-builder.test.ts
it('魔力炉9枚は上限超過、8枚は通る', () => { /* reactor×9 + 他11枚 → isValid false、reactor×8 + 他12枚 → true */ });
```

- [ ] **Step 2: 落ちるのを見る** — `npx jest src/features/ashen-rampart/domain/cards/card-pool.test.ts src/features/ashen-rampart/domain/cards/deck-builder.test.ts` → FAIL
- [ ] **Step 3: 実装する**（定数・`maxCopies`・プリセット・コメント）
- [ ] **Step 4: 12枚前提のテストを直す。** Files の一覧と grep の結果の各ファイルを1つずつ `npx jest <そのファイル>` で回して直す。直し方は「プリセットを使う」か「20枚の fixture を組む」のどちらか。**テストの意図（何を検査しているか）を変えない。** 期待値が枚数に依存して変わったもの（例: 山札の残り枚数）は、新しい値を計算して書き、コミットメッセージに列挙する
- [ ] **Step 5: 通るのを見る** — Step 2 のファイルと、Step 4 で触った各ファイルが単独で PASS。`npm run typecheck` が PASS。**全体はコントローラが回す**（ここで `npm test` を回さない）
- [ ] **Step 6: コミット** — `feat(ashen-rampart): デッキを20枚・魔力炉の上限を8にし、プリセットを3種にする`

---

### Task 3: ステージの型（tempo）と台本の書き直し

**Files:**
- Modify: `src/features/ashen-rampart/domain/expedition/stage-definition.ts`（`StageTempo` 型・`tempo` フィールド・表示文言）
- Modify: `src/features/ashen-rampart/domain/expedition/stage-pool.ts`（6ステージの `waves` と `tempo`）
- Modify: `src/features/ashen-rampart/domain/expedition/stage-difficulty.ts`（`earlyHpShareOf`・`lastWaveHpShareOf`）
- Modify: `src/features/ashen-rampart/application/simulation/fixtures/provisional-stages.ts:91-97`（`tempo` を足す。暫定ステージは `late` で揃え、理由をコメントに書く）
- Test: `src/features/ashen-rampart/domain/expedition/stage-difficulty.test.ts`・`stage-pool.test.ts`
- Test（台本に連動して期待値が変わるもの。新しい台本で値を計算し直す）: `presentation/stage-preview.test.ts:19-32`・`presentation/wave-preview.test.ts:43-55`・`presentation/StageEnemyList.test.tsx`・`application/simulation/stage-calibration.test.ts:123-161`・`application/simulation/expedition-gate.test.ts`

**Interfaces:**
- Produces:
  - `export type StageTempo = 'rush' | 'late'`、`StageDefinition.tempo: StageTempo`
  - `export const STAGE_TEMPO_LABEL: Readonly<Record<StageTempo, string>> = { rush: '序盤から速い', late: '後半に重い' }`（`stage-definition.ts`）
  - `export const EARLY_WINDOW_TICKS = 200`、`earlyHpShareOf(waves): number`（`startTick < 200` の波の HP ÷ 総HP）、`lastWaveHpShareOf(waves): number`（最後の波の HP ÷ 総HP）（`stage-difficulty.ts`。総HP 0 なら 0）

台本の初期値（較正 Task 8 で動かしてよい）。**`stage-pool.test.ts` の「層2 のどちらにも新敵が1種以上」「層3 のどちらにも盾衛と癒し手の両方」を満たすように組んである（動かすときも守る）。** レーン数はマップのまま（narrows 1・dry-creek 2・quarry 2・raven-valley 2・castle-town 3・ash-hill 2）。`spawn(enemyId, count, laneIndex)`、間隔は既定値:

| ステージ | tempo | waves（startTick: 中身） | 総HP | 前半割合 | 最後の波割合 |
|---|---|---|---|---|---|
| narrows | late | 0: grunt2 L0 / 220: grunt3 L0 / 400: brute2 L0, grunt3 L0 | 280 | 0.14 | 0.64 |
| dry-creek | rush | 0: runner4 L0, swarm6 L1 / 80: grunt2 L0, swarm6 L1 / 160: runner3 L1 / 380: grunt2 L0 | 260 | 0.85 | 0.15 |
| quarry | late | 0: grunt3 L0 / 200: swarm6 L1, grunt2 L0 / 380: warden4 L0, brute2 L1, grunt4 L1 | 528 | 0.11 | 0.72 |
| raven-valley | rush | 0: runner5 L0, raven4 L1 / 80: swarm12 L1, raven4 L0 / 160: grunt5 L0, runner4 L1, mender2 L1 / 380: raven4 L0, grunt2 L1 | 572 | 0.82 | 0.18 |
| castle-town | rush | 0: runner4 L0, swarm10 L2 / 60: grunt4 L1, raven4 L0 / 140: swarm12 L2, runner4 L1, mender2 L1 / 360: brute2 L1, raven3 L0, warden2 L1 | 710 | 0.64 | 0.36 |
| ash-hill | late | 0: grunt3 L0 / 200: swarm8 L1, grunt2 L0 / 380: brute3 L0, warden3 L1, mender2 L1, grunt4 L0 | 595 | 0.10 | 0.72 |

- [ ] **Step 1: 失敗するテストを書く**

```ts
// stage-difficulty.test.ts
describe('ステージの型の裏付け（反復8 設計書 §4.3）', () => {
  it.each([1, 2, 3] as const)('層%i は rush 1本・late 1本', (tier) => {
    expect(stagesOfTier(tier).map((s) => s.tempo).sort()).toEqual(['late', 'rush']);
  });
  it.each([1, 2, 3] as const)('層%i: rush の前半割合 > late の前半割合、late の最後の波割合 > rush の最後の波割合', (tier) => {
    const rush = stagesOfTier(tier).find((s) => s.tempo === 'rush')!;
    const late = stagesOfTier(tier).find((s) => s.tempo === 'late')!;
    expect(earlyHpShareOf(rush.waves)).toBeGreaterThan(earlyHpShareOf(late.waves));
    expect(lastWaveHpShareOf(late.waves)).toBeGreaterThan(lastWaveHpShareOf(rush.waves));
  });
});
```
- `EXPECTED` 表は `totalHp`・`lanes` を上の表の値に、`timePressure` は実装後の計算値に書き換える（計算値をそのまま写す。表の検査は「台本が意図せず変わっていない」ための固定）
- 「難度の土台は層ごとに単調に増える」の `MEASURES` から **時間圧の行を外す**（設計書 §4.3。外した理由をコメントに書く）。総HP・レーン数は残す
- `earlyHpShareOf` / `lastWaveHpShareOf` の単体テスト（手書きの波2つで割合が合う・空なら 0）

- [ ] **Step 2: 落ちるのを見る** — `npx jest src/features/ashen-rampart/domain/expedition/stage-difficulty.test.ts` → FAIL
- [ ] **Step 3: 実装する。** `stage-pool.ts` の冒頭コメントの「時間圧は層ごとに単調に増える」を反復8 の説明に直す
- [ ] **Step 4: 通るのを見る** — `npx jest src/features/ashen-rampart/domain/expedition` と、Files の「連動するテスト」各ファイル → PASS（重ければファイルごとに回す）。`npm run typecheck` → PASS
- [ ] **Step 5: コミット** — `feat(ashen-rampart): ステージに型（序盤から速い／後半に重い）を持たせ、台本を書き直す`

---

### Task 4: 貯める打ち手 `rampStrategy`

**Files:**
- Modify: `src/features/ashen-rampart/domain/combat/run-simulation.ts`
- Test: `src/features/ashen-rampart/domain/combat/ramp-strategy.test.ts`（新規）

**Interfaces:**
- Consumes: `greedyStrategy`、`choosePlacement`（同ファイル内）、`goalFor`（`enemy-position.ts`）
- Produces: `export const HEAVY_CARD_MIN_COST = 6`、`export const DANGER_DISTANCE_CELLS = 3`、`export const rampStrategy: Strategy`

振る舞い（上から順に最初に当たったもの。燠火の点火は `greedyStrategy` と同じく毎 tick 先に積む）:
1. 手札に魔力炉があり `placeCooldown === 0` で置き場所があれば、魔力炉を置く
2. **危険**（**生きている**敵（`enemy.alive`）のいずれかで `goalFor(map, enemy) - enemy.progress <= DANGER_DISTANCE_CELLS`。倒した敵・漏れた敵は `alive:false` のまま `state.enemies` に残る — `step-tick.ts:540,852`）なら、**払えて置き場所のある攻撃札（`tower` で `damage > 0`、`trap` で `damage > 0`、`ember`）のうちコストが最も低いもの**を出す（同コストは手札の先頭側）。攻撃札が出せなければ `greedyStrategy` と同じ行動（設計書 §6.1-3）
3. 手札にコスト `>= HEAVY_CARD_MIN_COST` の札があり、そのどれかがマナで払えて置き場所があれば、その札（コストが最も高いもの）を置く
4. 手札にコスト `>= HEAVY_CARD_MIN_COST` の札があり、払えないなら**何も出さない**。ただし手札が上限（`HAND_LIMIT`）なら、重い札でも魔力炉でもない札のうちコストが最も低いものを捨てる
5. それ以外は `greedyStrategy` と同じ行動

- [ ] **Step 1: 失敗するテストを書く**（`createCombatState` で状態を手組みする。既存の `step-tick-*.test.ts` の組み方に倣う）
  - `'魔力炉が手札にあり間合いが空いていれば最優先で置く'`（手札 [arrow-tower, reactor]、マナ 5 → 行動は reactor の play-card）
  - `'重い札を払えず危険でないときは何も出さない'`（手札 [arrow-tower, siege-bow]、マナ 3、敵は遠い → play-card を含まない）
  - `'重い札を払えるならそれを置く'`（手札 [arrow-tower, siege-bow]、マナ 6 → siege-bow の play-card）
  - `'危険なら払える最も安い攻撃札を出す'`（手札 [stone-wall, ballista, arrow-tower]、マナ 3、生きた敵の残り距離 2 → arrow-tower の play-card。greedy なら先頭の stone-wall になるので区別できる）
  - `'倒した敵・漏れた敵は危険に数えない'`（手札 [arrow-tower, siege-bow]、マナ 3、`alive:false` の敵を残り距離 0 に置く → play-card を含まない）
  - `'重い札を待っていて手札が上限なら、最も安い普通の札を捨てる'`（手札 [siege-bow, reactor, arrow-tower, ballista, stone-wall]、マナ 0、魔力炉の間合い中 → discard の handIndex は arrow-tower か stone-wall のうち先の方。コスト1同士は手札の先頭側）
  - `'重い札が無ければ greedyStrategy と同じ'`（同じ状態で両者の行動が一致）
- [ ] **Step 2: 落ちるのを見る** — `npx jest src/features/ashen-rampart/domain/combat/ramp-strategy.test.ts` → FAIL
- [ ] **Step 3: 実装する**
- [ ] **Step 4: 通るのを見る** — 同じコマンドで PASS
- [ ] **Step 5: コミット** — `feat(ashen-rampart): 較正用に「貯める打ち手」を足す`

---

### Task 5: 反復8 の較正ゲート（評価関数と測定）

**Files:**
- Create: `src/features/ashen-rampart/application/simulation/iteration8-gates.ts`（純粋な評価関数）
- Create: `src/features/ashen-rampart/application/simulation/iteration8-gates.test.ts`（CI 常駐・手書きの数で）
- Create: `src/features/ashen-rampart/application/simulation/iteration8-gates.manual.test.ts`（測定。環境変数ゲート）
- Modify: `src/features/ashen-rampart/application/simulation/stage4-gates.manual.test.ts` の冒頭コメントに「反復7 の記録。反復8 の台本・デッキでは閾値の意味が変わる」と1行足す（コードは変えない）

- Create: `src/features/ashen-rampart/application/use-cases/preview-expedition.ts`（＋ `preview-expedition.test.ts`）— K5 で遠征の型の組み合わせを知るため、**Task 6 から前倒し**（検証の指摘。`simulateExpedition` は負けた時点で止まり、抽選された3ステージを返さない）
- Modify: `src/features/ashen-rampart/application/use-cases/start-expedition.ts:44-45`（`previewExpeditionStages` を使い、導出を1か所にする）

**Interfaces:**
- Produces（ほかのタスクも使う）: `export const previewExpeditionStages = (seed: number, randomFactory: SeededRandomFactory): readonly StageDefinition[]`
- Consumes: `rampStrategy`・`greedyStrategy`（Task 4）、`PRESET_DECKS`（Task 2）、`STAGES`・`tempo`（Task 3）、`runStageForCalibration`・`simulateExpedition`・`noAcquire`
- Produces（`iteration8-gates.ts`）:

```ts
export type ArmId = 'swift-greedy' | 'heavy-ramp' | 'balanced-greedy' | 'balanced-ramp';
export interface StageCell { stageId: string; tier: StageTier; tempo: StageTempo; arm: ArmId; wins: number; runs: number }
export interface ExpeditionCell { rushCount: 0 | 1 | 2 | 3; arm: ArmId; cleared: number; runs: number }
export interface GateResult { pass: boolean; details: readonly string[] }
export interface Iteration8GateReport { k1: GateResult; k2: GateResult; k3: GateResult; k4: GateResult; k5: GateResult }
export const K1_MIN_GAP_POINTS = 15;
export const K2_MAX_EXCESS_POINTS = 5;
export const K4_MIN_PERCENT = 30;
export const K4_MAX_PERCENT = 80;
export const evaluateIteration8Gates = (stageCells: readonly StageCell[], expeditionCells: readonly ExpeditionCell[]): Iteration8GateReport;
```

ゲートの定義（設計書 §6.2 をそのまま。勝率の比較は整数の交差積で、浮動小数の丸めで境界をずらさない）:
- 専門の組: `rush` → `swift-greedy`、`late` → `heavy-ramp`。相手の組: その逆
- K1: 各ステージで（専門の勝率 − 相手の勝率）≥ 15pt。6ステージすべて
- K2: 各ステージで max(`balanced-greedy`, `balanced-ramp`) の勝率 − 専門の勝率 ≤ 5pt。6ステージすべて
- K3: 4つの組それぞれで、層の平均勝率（その層の2ステージの勝ち数の和 ÷ ラン数の和）が 層1 ≥ 層2 ≥ 層3
- K4: 層3 の2ステージで、専門の勝率が 30% 以上 80% 以下
- K5: `rushCount >= 2` の遠征をまとめて `swift-greedy` の踏破率 ≥ max(`balanced-greedy`, `balanced-ramp`)、`rushCount <= 1` の遠征をまとめて `heavy-ramp` の踏破率 ≥ max(`balanced-*`)

- [ ] **Step 0: `previewExpeditionStages` を TDD で作る。** テスト `'同じシードなら startExpedition のステージと一致する'`（シード 1〜50。`startExpedition` を書き換える**前**に赤→緑にし、その後で `startExpedition` をこの関数に寄せる。寄せた後は同語反復になるので、寄せる前に一度通したことをコミットで残す）、`'デッキが違っても同じシードなら同じステージ'`。コミット `feat(ashen-rampart): シードから遠征の3ステージを先に引く関数を足す`
- [ ] **Step 1: 失敗するテストを書く**（`iteration8-gates.test.ts`）— 各ゲートについて、ちょうど境界（15pt ちょうどで Pass・14.5pt で Fail、K2 の 5pt ちょうどで Pass、K4 の 30%・80% ちょうどで Pass）と、明らかな Fail を手書きの `StageCell` / `ExpeditionCell` で表明する。`details` に Fail したステージ id が入ることも表明する
- [ ] **Step 2: 落ちるのを見る** — `npx jest src/features/ashen-rampart/application/simulation/iteration8-gates.test.ts` → FAIL
- [ ] **Step 3: `evaluateIteration8Gates` を実装する**
- [ ] **Step 4: 通るのを見る** — 同じコマンドで PASS
- [ ] **Step 5: 測定スクリプトを書く**（`iteration8-gates.manual.test.ts`。構造は `stage4-gates.manual.test.ts` に倣う）
  - 環境変数: `ASHEN_RAMPART_ITER8_GATES=1`（無ければ skip）、`ASHEN_RAMPART_ITER8_STAGE_SEEDS=1-200`、`ASHEN_RAMPART_ITER8_EXPEDITION_SEEDS=1-400`、`ASHEN_RAMPART_ITER8_OUT=<path>`
  - 4つの組 × 6ステージ × ステージのシード、4つの組 × 遠征のシード（獲得なし `noAcquire`）を回す
  - 遠征の `rushCount` は `previewExpeditionStages(seed, createSeededRandom)` の `tempo` から数える
  - 書き出す JSON: `{ commit, stageSeeds, expeditionSeeds, cards: <重い札3種の数値>, presets: <3種の中身>, stageCells, expeditionCells, report, afterHeavy }`。**全セルを書き出す**（載せなかったセルを作らない）
  - `afterHeavy`（反目標3「重い札を置いた後に判断が消える」の観察。ゲートではない）: `heavy-ramp` と `balanced-ramp` の各ステージ×各シードについて、最初にコスト6以上の札を出した tick・最後に札を出した tick・決着の tick。重い札を一度も出さなかったランは `null`
  - テストの表明は「JSON を書き出したこと」だけ。Pass/Fail で落とさない
  - **このステップでは測定を回さない**（コントローラが回す）。`ASHEN_RAMPART_ITER8_GATES` 無しで `npx jest iteration8-gates.manual` が skip になることだけ確かめる
- [ ] **Step 6: コミット** — `test(ashen-rampart): 反復8 の較正ゲート K1〜K5 の評価と測定を足す`

---

### Task 6: 組む前に来方を見せる（構築画面・シード・再挑戦・戦闘の上帯）

**Files:**
- Create: `src/features/ashen-rampart/presentation/seed-text.ts`（＋ `seed-text.test.ts`）
- Create: `src/features/ashen-rampart/presentation/RoutePreview.tsx`（＋ `RoutePreview.test.tsx`）
- Modify: `src/features/ashen-rampart/presentation/DeckBuilder.tsx`（`RoutePreview` を置く・シード欄の初期値）
- Modify: `src/features/ashen-rampart/presentation/SeedField.tsx`（ラベル）
- Modify: `src/features/ashen-rampart/presentation/AshenRampartGame.tsx`（`onRetry` を構築画面へ）
- Modify: `src/features/ashen-rampart/presentation/ExpeditionBar.tsx:45`（いまのステージの型。**`BattleTopBand` ではない**。上の帯の高さ 28px を保つ）
- 既存テストで書き換えるもの（検証で判明）: ラベル直書き `AshenRampartGame.test.tsx:54,133,395,437`・`DeckBuilder.test.tsx:135,177` → `SEED_LABEL` 定数を参照する形へ／「欄は空」の表明 `DeckBuilder.test.tsx:178`・`AshenRampartGame.test.tsx:437`・`SeedField.test.tsx:14` → 「数字が入っている」へ／「再挑戦は直接遠征に入る」`AshenRampartGame.test.tsx:426-427` → 構築画面へ戻るへ／帯の高さ 40px `DeckBuilder.test.tsx:234` → 新しい予約高さへ
- 構築画面の既存の予告帯 `PreviewSlot`（`DeckBuilder.tsx:156`、`tierPreviewOf(1)`「層1: 隘路 または 涸れ沢」）は**`RoutePreview` に置き換える**（「または」と決まった3本が同じ画面に並ぶ矛盾を消す）。`stage-preview.ts:7` の「抽選前」前提のコメントを直す。`tierPreviewOf` がほかで使われていなければ消す
- Test: 上記それぞれの既存テスト

**Interfaces:**
- Consumes: `previewExpeditionStages`（Task 5）、`STAGE_TEMPO_LABEL`（Task 3）、`createSeed`
- Produces:
  - `export const parseSeedText = (text: string): number | undefined`（`seed-text.ts`。`/^\d+$/` に合う文字列だけを数にする。`"1e3"`・`"12abc"`・`""`・`" 12"` は undefined）。**プレビューと `onStart` の両方がこれを使う**（`Number.parseInt` の寛容な解釈でプレビューと開始がずれる経路を塞ぐ）
  - `RoutePreview: React.FC<{ stages: readonly StageDefinition[] | undefined }>`（高さを予約し、案内文と3行で高さが変わらない）

文言（固定）:
- 見出し: `この遠征で戦うステージ`
- 1行ごと: `層{tier} {name} — {STAGE_TEMPO_LABEL[tempo]}`
- シードが空・数字でないとき: `シードを数字で入れると、戦うステージが出ます`
- シード欄のラベル: `シード（変えると戦うステージが変わる）`
- 戦闘の上帯: いまのステージ名の横に `（序盤から速い）` / `（後半に重い）`

- [ ] **Step 1: 失敗するテストを書く**
  - `seed-text.test.ts`: `'12' → 12`、`'0' → 0`、`'1e3'`・`'12abc'`・`''`・`' 12'`・`'-3'` → undefined
  - `DeckBuilder.test.tsx`: `'表示している3ステージと、始めたときの onStart のシードから引いた3ステージが一致する'`（欄に `'12abc'` を入れたときはプレビューが案内文で、開始ボタンは欄のシードを使わない＝既存どおり新しいシード）
  - `RoutePreview.test.tsx`: 見出しと3行の文言、`stages` が `undefined` のときの案内文
  - `DeckBuilder.test.tsx`: `'開いた時点でシード欄に数字が入っていて、3ステージが出る'`、`'シード欄を空にすると案内文になり、数字を入れ直すと3ステージに戻る'`、`'開くたびに別のシードが入る'`（2回マウントして欄の値が異なる。`createSeed` はカウンタを混ぜるので連続でも異なる）、`'始めるボタンは欄のシードで遠征を始める'`（`onStart` の第2引数が欄の値）
  - `AshenRampartGame.test.tsx`: `'「同じデッキで別のシードに挑む」で構築画面に戻り、デッキは引き継がれ、シード欄には前回と違うシードが入っている'`
  - `ExpeditionBar.test.tsx`: 型の文言が出る
- [ ] **Step 2: 落ちるのを見る** — 上の各テストファイルを個別に `npx jest <file>` → FAIL
- [ ] **Step 3: 実装する。** `DeckBuilder` の `seedText` の初期値を `String(createSeed())` にする（`useState` の初期化関数で。マウントごとに新しい値）。`SeedField` の冒頭コメントに「反復8: 空欄ではなく新しいシードを入れて始める。古いシードが残る事故は、毎回新しい値を入れることで防ぐ」と足す。「前回のシードを使う」ボタンは残す。`onRetry` は `setPhase('building')` にする（`onRebuild` と同じ遷移。ボタンの文言は変えない）。プレビューは既存の画面の寸法の検査（`deck-footer`）を壊さない位置に置く（見出しの直下、1行ずつ）
- [ ] **Step 4: 通るのを見る** — 上の各ファイルが PASS
- [ ] **Step 5: コミット** — `feat(ashen-rampart): デッキを組む前に、この遠征で戦う3ステージと型を見せる`

---

### Task 7: プレイログ v10

**Files:**
- Modify: `src/features/ashen-rampart/application/ports/play-log-port.ts`（`expedition_started.stageTempos: StageTempo[]`、`:11` の `CURRENT_ITERATION = 7` → 8。`local-storage-play-log.test.ts:127-128` も直す）
- Modify: E2E の初期化で `play-log-v9` を消している箇所 → v10（`expedition-flow.spec.ts:29`・`layout-stability.spec.ts:62`・`layout-helpers.ts:104`）
- Modify: `src/features/ashen-rampart/infrastructure/play-log/local-storage-play-log.ts`（`PLAY_LOG_STORAGE_KEY = 'ashen-rampart:play-log-v10'`、`SCHEMA_VERSION = 10`、版の履歴コメントに1行）
- Modify: `src/features/ashen-rampart/presentation/useExpedition.ts:88-90`（`stageTempos` を積む）
- Test: `local-storage-play-log.test.ts`・`presentation/useExpedition.test.tsx`

- [ ] **Step 1: 失敗するテストを書く** — キーと版が v10、`expedition_started` に `stageTempos` が `stageIds` と同じ長さ・同じ順で入る
- [ ] **Step 2: 落ちるのを見る** — 個別に `npx jest <file>` → FAIL
- [ ] **Step 3: 実装する**
- [ ] **Step 4: 通るのを見る** — PASS
- [ ] **Step 5: コミット** — `feat(ashen-rampart): プレイログを v10 にし、遠征の開始にステージの型を記録する`

---

### Task 8: 較正（コントローラが行う。サブエージェントに渡さない）

設計書 §6.2 の写像どおり。

- [ ] **Step 1: 測定1回目** — `ASHEN_RAMPART_ITER8_GATES=1 ASHEN_RAMPART_ITER8_STAGE_SEEDS=1-200 ASHEN_RAMPART_ITER8_EXPEDITION_SEEDS=1-400 ASHEN_RAMPART_ITER8_OUT=docs/superpowers/specs/2026-12-17-ashen-rampart-iteration8-calibration-1.json npx jest iteration8-gates.manual --silent=false`（背景実行）
- [ ] **Step 2: JSON を読み、K1〜K5 の Pass/Fail と全セルを `docs/superpowers/specs/2026-12-17-ashen-rampart-iteration8-tuning-log.md` に記録する。** 調整するなら、何を・なぜ動かしたかを書いてから動かす（札の数値・台本・プリセットの中身。台本を動かしたら Task 3 のテストの表も直す）
- [ ] **Step 3: 調整と測定を最大4回まで繰り返す。** 各回の JSON を `-calibration-N.json` で git に追加する
- [ ] **Step 4: 確認帯で測る** — 最後の版で `STAGE_SEEDS=5001-5200`・`EXPEDITION_SEEDS=5001-5400`、出力 `-calibration-confirm.json`
- [ ] **Step 5: 調整後に `npm test` をコントローラが背景実行し、緑を確かめる**（台本・プリセットの変更で固定値が変わったテストを直す）
- [ ] **Step 6: コミット** — `test(ashen-rampart): 反復8 の較正を記録する`（通らなかったゲートがあれば本文に明記）

---

### Task 9: E2E の更新と撮影

**Files:**
- Modify: `e2e/ashen-rampart/layout-helpers.ts:93-123`（20枚のデッキを組む補助）と12枚直書きの5ファイル
- Modify: `e2e/ashen-rampart/expedition-flow.spec.ts:18`・`layout-stability.spec.ts:22`（シード固定値）
- Modify: `e2e/ashen-rampart/deck-footer.spec.ts`（16種の最後の札）
- Create: `e2e/ashen-rampart/route-preview.spec.ts`
- Modify: `application/simulation/e2e-fixtures.manual.test.ts`（12枚デッキを名前で組んでいる箇所を20枚へ）→ **Task 8 の後に** `e2e/ashen-rampart/fixtures/` の4つ（`reach-castle-town.json`・`stage3-routes.json`・`six-card-hand*.json`）を作り直す（旧台本・12枚の tick・札・セルの台本で、`screen-layout`・`upgrade`・`stage3-photos` などが使う）

- [ ] **Step 1: `route-preview.spec.ts` を書く** — 1280×720 と 360×740 で、構築画面を開いた時点で見出し「この遠征で戦うステージ」と3行が**ビューポートの中**（`top + height <= innerHeight`）にある。シード欄を書き換えると3行が変わる。始めた遠征の最初のステージ名が、プレビューの層1 の名前と一致する
- [ ] **Step 2: 既存 E2E を直す**（20枚の組み立て・シード固定値の測り直し・16種・fixture の作り直し・シード欄のラベルは `SEED_LABEL` と同じ新しい文言）。上帯（`ExpeditionBar`）が 360px 幅で 28px を保つことを確かめる
- [ ] **Step 3: コントローラが回す** — `npm run build` → `CI=1 PLAYWRIGHT_BROWSERS_PATH=<scratchpad>/pw npx playwright test e2e/ashen-rampart --retries=0` が全部 PASS
- [ ] **Step 4: 撮影** — 構築画面（1280×720・360×740）と、重い札を置いた戦闘画面を1枚ずつ撮り、`docs/superpowers/specs/2026-12-17-ashen-rampart-iteration8-*.png` に保全する。**コントローラが目で確かめてから**本人に渡す
- [ ] **Step 5: コミット** — `test(ashen-rampart): E2E を20枚デッキと来方の表示に合わせる`

---

### Task 10: 仕上げ（コントローラ）

- [ ] **Step 1:** `npm run ci` をコントローラが背景実行し、緑を確かめる
- [ ] **Step 2:** ブランチ全体を、新しいサブエージェントで敵対的レビューにかける（設計整合／テストの空虚さ／既存機能の退行／判定の健全性の4視点）。指摘を直す
- [ ] **Step 3:** 実プレイの依頼文を `docs/superpowers/specs/2026-12-17-ashen-rampart-iteration8-playtest-request.md` に書く。**設計書 §7.1・§7.2 の全文（問い1・2a・2b・3・4・5）をそのまま写す**
- [ ] **Step 4:** push と PR 作成（本文は git-workflow の構成。判定はまだであることを明記）
