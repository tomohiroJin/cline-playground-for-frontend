# 灰燼の城壁 反復7 獲得を「強化」に作り直す 実装計画

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** ステージ間の獲得3択を「持っている札のどれを強化するか」に変え、強化した札（名前ごとに全枚数・1回まで）は数値が上がり、金の縁と星の付いた絵で一目で分かるようにする。

**Architecture:** 強化した札は別の id（`<基の id>+`）を持つ定義として `domain/cards/card-upgrade.ts` で基の定義から機械的に作り、`card-pool.ts` の `CARD_MAP` に加える。デッキは文字列の配列のまま、獲得は「その名前の札を `+` の id に置き換える」になる。**ステージの山札（`startStage`）は強化を写したデッキから作る**。戦闘の中で基の札の定義を直接引いている魔力炉と業火は、設置物に `cardId` を持たせて強化した定義を引く。見た目は presentation で `+` の id を見分けて金の縁と星を重ねる。

> 2026-12-05 に計画を敵対的に検証した（Critical 3・Important 7・Minor 7）。下はそれを反映した版。

**Tech Stack:** React 19 / styled-components / Jest 30 + Testing Library / Playwright（ビルド済み dist）

**Spec:** `docs/superpowers/specs/2026-12-05-ashen-rampart-iteration7-upgrade-design.md`（本人承認 2026-12-05）。親: `docs/superpowers/specs/2026-09-23-ashen-rampart-iteration7-design.md`

## Global Constraints

- デッキは 12 枚のまま。強化は**札の名前ごとに全枚数**・**1回まで**（+1 のみ）。獲得は遠征中2回
- 強化の数値（設計書 §5。切り上げ＝`Math.ceil`、tick は `Math.round`）:
  - 攻撃塔（`damage > 0`）: `damage` ×1.4 切り上げ・`hp` ×1.3 切り上げ
  - 支援塔（`aura` あり）: `aura.towerDamageBonus` と `aura.towerRangeBonus` ×1.5（小数のまま。`Number(x.toFixed(2))`）・`hp` ×1.3 切り上げ
  - 石壁（`tower` で `damage === 0` かつ `aura` なし）: `hp` ×1.6 切り上げ
  - 魔力炉: `intervalTicks` ×0.6
  - 棘罠（`trap.damage > 0`）: `damage` ×1.4 切り上げ・`uses` +1
  - 落網（`trap.damage === 0`）: `groundedTicks` ×1.5・`uses` +1
  - 業火: `damage` ×1.4 切り上げ・`cooldownTicks` ×0.8
  - 時泥: `durationTicks` ×1.5
  - **コストは変えない**。`retired`（徴発）は強化しない
- 強化した札の名前は「基の名前＋`+`」（例「弩砲+」）
- 支援塔の強化の値は **×1.5 をそのまま**（丸めない。篝火 0.25→0.375）。表示は％の整数（`Math.round(x*100)`。篝火「+25% → +38%」）
- 強化した札の `description` は基の説明に「（強化済み。数値は能力表示で確かめる）」を足す。**3択の画面には説明文を出さない**（強化前の数値が残るため。差分の行で示す）
- 弩砲+ は攻撃 13 で `HEAVY_HIT_DAMAGE_THRESHOLD = 12` 以上になり、`heavy-hit` の軸を持つ。軸は難度の土台から外した（親 §1）ので意図した変化として受け入れ、Task 2 のテストで固定する
- 遠征の帯の「獲得 n枚」は「強化 n」、結果画面の「獲得した札」は「強化した札」に直す
- domain の戦闘・山札・手札の規則は変えない。強化した札も同じ `getCardDefinition` で引く
- ログは **v8**（`ashen-rampart:play-log-v8`）。獲得のイベント `card_acquired` を `card_upgraded`（`expeditionId`・`offerIndex`・`cardId`＝強化した**基の id**・`offered`＝3択の基の id）に替える。`card_offered` はそのまま
- 画面の寸法の E2E（`layout-stability`・`screen-layout`・`hand-height`）が緑のまま
- `any`・`dangerouslySetInnerHTML` 禁止。コメント・文言は日本語。コミットのトレーラーは実際に作業したモデルの名義
- 重いテスト: サブエージェントは対象ファイルだけ `npx jest <path>`。`useAshenRampartGame.test.ts` は `-t` で絞る。`npm test` 全体・`npm run ci`・build・E2E・manual テストの実行はコントローラ

## Review Focus

- **3択の候補が足りない**（デッキの名前が3種類未満・2回目で強化済みを除くと減る）→ あるだけ出し、0 なら今の `useExpedition` の「候補0枚」の扱い（`declineOffer`）に落ちる。Task 3 のテスト
- **プリセットの重厚型・速攻型どちらでも、2回目の3択に1回目で強化した札が出ない** → Task 3 のテスト
- **再挑戦・遠征の作り直しで強化が持ち越されない**（遠征ごとに戻る）→ Task 3 のテスト（`startExpedition` の初期デッキに `+` が無い）
- **構築画面で `+` の札を選べない**（`BUILDABLE_CARD_IDS`・`validateDeck` に `+` が入らない）→ Task 2 のテスト
- **強化した札が手札・盤面・能力表示で「弩砲+」と金の縁で出る** → Task 5 の単体と Task 6 の E2E

---

## ファイルの地図

| ファイル | 役割 | 状態 |
|---|---|---|
| `domain/combat/combat-state.ts`・`step-tick.ts` | 魔力炉・燠火の設置物に `cardId`、2回目以降も強化した定義を引く | 変更 |
| `application/use-cases/start-expedition.ts` | `startStage` の山札を強化を写したデッキから作る | 変更 |
| `domain/cards/card-upgrade.ts` | 強化の id の規則と、基の定義から強化した定義を作る純粋関数 | 新規 |
| `domain/cards/card-pool.ts` | `CARD_MAP` に強化した定義を加える | 変更 |
| `domain/expedition/acquisition.ts` | 3択＝強化の候補、選ぶ＝置き換え | 変更 |
| `domain/expedition/expedition-state.ts` | `chooseAcquisition` の中身（名前は変えない） | 変更 |
| `application/ports/play-log-port.ts`・`infrastructure/play-log/local-storage-play-log.ts` | `card_upgraded`・v8 | 変更 |
| `presentation/useExpedition.ts` | `card_upgraded` を記録 | 変更 |
| `presentation/art/card-art.tsx`・`CardArt.tsx`・`UnitPlate.tsx` | `+` の id は基の絵＋金の縁と星 | 変更 |
| `presentation/art/UpgradeMark.tsx` | 金の縁と星（`ArtIcon` に重ねる） | 新規 |
| `presentation/upgrade-diff.ts` | 3択に出す「強化前 → 強化後」 | 新規 |
| `presentation/OfferChoice.tsx` | 「〇〇を強化」と差分 | 変更 |
| `application/simulation/expedition-simulation.ts` | 獲得の戦略の型と既存の戦略（候補が基の id になるだけ） | 変更（必要なら） |
| `application/simulation/upgrade-effect.manual.test.ts` | 層2・層3 の参考の測定 | 新規 |
| `e2e/ashen-rampart/upgrade.spec.ts`・`upgrade-photos.spec.ts` | 強化の E2E と撮影 | 新規 |

（`domain/`・`application/`・`presentation/`・`infrastructure/` は `src/features/ashen-rampart/` の下）

---

### Task 1: 判定項目の測定前の変更を親の設計書に書く（コントローラ）

**Files:** Modify: `docs/superpowers/specs/2026-09-23-ashen-rampart-iteration7-design.md`（§2 の表の項目1・2a と、その下に変更の注記）

- [ ] **Step 1**: 項目1 の行を「**参考（判定に使わない）**」に下げ、項目2a の行を設計書（強化）§4 の3 の定義・指標・予測（0.9 以上）に書き換える。表の下に「**項目1・2a の変更（2026-12-05・測定の前・本人の選択）**: 獲得を強化に作り直した（`2026-12-05-ashen-rampart-iteration7-upgrade-design.md`）。実プレイの測定を1回もしていない時点での変更」を足す
- [ ] **Step 2**: コミット `docs(ashen-rampart): 獲得を強化にしたことに合わせ、判定項目1・2a を測定の前に変える`

---

### Task 2: 強化した札の定義

**Files:**
- Create: `domain/cards/card-upgrade.ts`・`domain/cards/card-upgrade.test.ts`
- Modify: `domain/cards/card-pool.ts`・`domain/cards/card-pool.test.ts`

**Interfaces:**
- Produces（`card-upgrade.ts`）:
  - `UPGRADE_SUFFIX = '+'`
  - `upgradedIdOf(id: string): string`（`${id}+`。既に `+` なら例外）
  - `isUpgradedId(id: string): boolean`
  - `upgradeBaseIdOf(id: string): string`（`+` を外す。無ければそのまま。`knockout-cards.ts` に別の意味の `baseIdOf` があるので名前を分ける）
  - `upgradeCard(card: CardDefinition): CardDefinition`（Global Constraints の規則。`id`・`name` に `+`、`description` は基の説明の後ろに「（強化済み）」）
- Produces（`card-pool.ts`）: `UPGRADED_CARD_IDS: readonly string[]`（`retired` を除く基の札の `+`）。`getCardDefinition('ballista+')` が引ける。`CARD_IDS`・`BUILDABLE_CARD_IDS`・`ACQUIRABLE_CARD_IDS` は**基の札のまま**（`+` を含めない）

- [ ] **Step 1: 失敗するテストを書く**

```ts
// card-upgrade.test.ts
it.each(CARD_IDS.filter((id) => availabilityOf(id) !== 'retired'))('%s の強化はコストが同じで名前に + が付く', (id) => {
  const base = getCardDefinition(id); const up = getCardDefinition(upgradedIdOf(id));
  expect(up.cost).toBe(base.cost); expect(up.name).toBe(`${base.name}+`); expect(up.type).toBe(base.type);
});
it('弩砲+ は攻撃 ceil(×1.4)・HP ceil(×1.3)、射程と間隔は同じ', () => { /* 基の値から計算した期待値と比べる */ });
it('篝火+・鍛冶場+ は強化の値 ×1.5（丸めない。篝火 0.375）・HP ceil(×1.3)、攻撃 0 のまま', …);
it('弩砲+ は heavy-hit の軸を持つ（攻撃 13 ≥ 12。意図した変化）', () => expect(axesOf(getCardDefinition('ballista+'))).toContain('heavy-hit'));
it('石壁+ は HP ceil(×1.6) だけが変わる', …);
it('魔力炉+ はマナを生む間隔 round(×0.6)', …);
it('棘罠+ はダメージ ceil(×1.4)・回数 +1', …);
it('落網+ は地上化 round(×1.5)・回数 +1、ダメージ 0 のまま', …);
it('業火+ はダメージ ceil(×1.4)・クールダウン round(×0.8)', …);
it('時泥+ は効果の時間 round(×1.5)、遅さの倍率は同じ', …);
it('徴発（retired）には強化が無い', () => expect(() => getCardDefinition(upgradedIdOf('levy'))).toThrow());
it('構築で選べる札・獲得の札の一覧に + は入らない', () =>
  [...CARD_IDS, ...BUILDABLE_CARD_IDS, ...ACQUIRABLE_CARD_IDS].forEach((id) => expect(isUpgradedId(id)).toBe(false)));
it('validateDeck は + の札を構築で受け付けない', () => expect(validateDeck([...12枚のうち1枚を 'ballista+' に]).isValid).toBe(false));
it('upgradedIdOf は二重に + を付けない', () => expect(() => upgradedIdOf('ballista+')).toThrow());
```

各期待値は基の定義の値から計算する（定数を写さない。基の値が変わっても規則で守る）。

- [ ] **Step 2: 赤を確かめる** — `npx jest src/features/ashen-rampart/domain/cards/card-upgrade.test.ts src/features/ashen-rampart/domain/cards/card-pool.test.ts`
- [ ] **Step 3: 実装する**。`CARD_MAP` は `[...KNOCKOUT_CARDS, ...UPGRADED_CARDS, ...CARDS]`（基礎札が後ろ＝勝つ。既存のコメントの向き）。`validateDeck` が `+` を拒むのは「構築で選べる札」の検査で既に落ちるかを確かめ、落ちなければ `isUpgradedId` で拒む
- [ ] **Step 4: 緑を確かめる**（`domain/cards` の全テスト）。`npm run typecheck` 0
- [ ] **Step 5: コミット** — `feat(ashen-rampart): 強化した札の定義を基の札から規則で作る`

---

### Task 2b: 魔力炉と業火が2回目以降も強化した定義を引く（domain）

> 検証 C2: `step-tick.ts` は魔力炉の2回目以降の間隔と業火の再点火を `getCardDefinition('reactor')`・`getCardDefinition('ember-blast')` の定数で引いている。`PlacedReactor`・`PlacedEmber` が `cardId` を持たない（`board-plates.ts`・`run-summary.ts` のコメントが「2種類目を足したら cardId を持たせる」と警告している）。

**Files:** Modify: `domain/combat/combat-state.ts`・`step-tick.ts`（とテスト）・`presentation/board-plates.ts`・`application/.../run-summary.ts`（`grep -rn "getCardDefinition('reactor')\|getCardDefinition('ember-blast')" src` の全箇所）

**Interfaces:** Produces: `PlacedReactor { cardId: string; pos; ticksToMana }`・`PlacedEmber { cardId: string; pos; cooldownLeft }`。設置するときに出した札の id（`reactor+` など）を入れる

- [ ] **Step 1: 失敗するテストを書く**（`step-tick` のテスト）: `reactor+` を置くと1回目も2回目も 36 tick ごとにマナが出る（基は 60）／`ember-blast+` を置いた燠火の再点火が 12 ダメージ・クールダウン 240／盤面の台座（`buildPlates`）が `reactor+`・`ember-blast+` の id を持ち、状態バーの最大値が 36・240
- [ ] **Step 2: 赤を確かめる** — `npx jest src/features/ashen-rampart/domain/combat src/features/ashen-rampart/presentation/board-plates.test.ts`
- [ ] **Step 3: 実装する**。`grep` の全箇所を設置物の `cardId` で引くようにし、警告のコメントを消す。初期状態や較正で `PlacedReactor` を手で作っているテストは `cardId: 'reactor'` を足す
- [ ] **Step 4: 緑を確かめる**（`domain/combat`・`presentation/board-plates`・`run-summary` のテスト・`npx jest src/features/ashen-rampart/application/simulation --testPathIgnorePatterns manual`）。`npm run typecheck` 0
- [ ] **Step 5: コミット** — `feat(ashen-rampart): 魔力炉と燠火の設置物に札の id を持たせ、強化した定義を引く`

---

### Task 3: 獲得を強化にする（domain・application）

**Files:**
- Modify: `domain/expedition/acquisition.ts`・`acquisition.test.ts`・`expedition-state.ts`・`expedition-state.test.ts`・`domain/cards/deck-builder.ts`（`validateRuntimeDeck` は `+` を受け付け、**12枚ちょうど**に締める。`deck-builder.test.ts` の 12〜14 の表明を直す）・**`application/use-cases/start-expedition.ts`**（`startStage`）・`advance-stage.test.ts`・`start-expedition.test.ts`
- Modify: `application/simulation/counterfactual-confound.test.ts`（下の Step 4）
- Modify（必要なら）: `application/simulation/expedition-simulation.ts`（戦略は候補の基の id を返す。`costOf` などは `getCardDefinition` で引けるので型だけ合わせる）

**Interfaces:**
- Consumes: `upgradedIdOf`・`isUpgradedId`・`upgradeBaseIdOf`（Task 2）
- Produces:
  - `buildOffer(deckCards: readonly string[], rng: RandomFn): string[]` — 候補は「デッキにある札の**基の id** のうち、デッキに `+` 版が無く、`retired` でないもの」（`CARD_IDS` の順で重複なし）。抽選のやり方（`OFFER_SIZE = 3`・1枚ごとに乱数1回・足りなければあるだけ）は今のまま
  - `applyAcquisition(deckCards, offer, cardId): string[]` — `cardId`（基の id）が `offer` に無ければ例外。デッキの `cardId` をすべて `upgradedIdOf(cardId)` に置き換えた配列（枚数・順は同じ）
  - `ExpeditionState.acquired` は「強化した基の id」の並び（意味のコメントを直す）。`deckCards` のコメント「initialDeckCards ＋ acquired」を「initialDeckCards を強化で置き換えたもの」に直す
  - **`startStage`（検証 C1）**: 今は `initialDeckCards` をシャッフルして `insertAcquired(…, acquired)` で足している。これを「`initialDeckCards` をシャッフルした後、`acquired` にある名前の札をすべて `upgradedIdOf` に写す」に変える（シャッフルの並びは強化しない腕と同じ＝反実仮想の比較を保つ）。`insertAcquired`・`ACQUIRED_INSERT_OFFSET` は消し、`start-expedition.test.ts` の挿入のテストは置き換える

- [ ] **Step 1: 失敗するテストを書く**
  - `buildOffer`: 速攻型・重厚型のプリセットで、3択はデッキの基の id から3つ・重複なし／デッキに `ballista+` があれば `ballista` は候補に出ない／1回目に強化した札が2回目の3択に出ない（`chooseAcquisition` を通して確かめる）
  - `applyAcquisition`: `['ballista','ballista','reactor',…]` で `ballista` を選ぶと弩砲がすべて `ballista+`・枚数12・順は同じ／提示に無い札は例外
  - `chooseAcquisition`: 2回強化すると `deckCards` の長さは 12 のまま・`acquired` が2件
  - `validateRuntimeDeck`: `+` を含む12枚のデッキが有効
  - `startStage`: 弩砲を強化した遠征の次のステージで、手札＋山札が `exp.deckCards` と多重集合で一致し12枚・`ballista` が0枚・`ballista+` が3枚／同じシードで強化しない遠征と比べ、札の並びが「`+` を外せば同じ」
  - 再挑戦（`AshenRampartGame` の `cards`）: 強化した後に遠征をやり直すと、手札と山札に `+` が無い（持ち越しの経路はこちら）
  - `advance-stage.test.ts`・`start-expedition.test.ts` の「デッキが 13・14 枚に育つ」を前提にした表明は「12 のままで `+` が増える」に直す（`grep -n "13\|14\|length" ` で探す）
- [ ] **Step 2: 赤を確かめる** — `npx jest src/features/ashen-rampart/domain/expedition src/features/ashen-rampart/domain/cards src/features/ashen-rampart/application/use-cases`
- [ ] **Step 3: 実装する**。`acquisition.ts` 冒頭のコメント（「デッキは 12 → 13 → 14 と育つ」）を強化の説明に直す。`RUNTIME_DECK_MAX` は 12 になるが、定数は残してコメントで意味を直す（較正の古い記録が参照しうる）
- [ ] **Step 4: 緑を確かめる**（Step 2 と同じ＋`npx jest src/features/ashen-rampart/application/simulation --testPathIgnorePatterns manual`）。較正のテストが「獲得で枚数が増える」を前提にしていれば、強化の意味に合わせて直し、直した理由を報告する（閾値は動かさない。閾値に効くなら止めて報告）。**`counterfactual-confound.test.ts`**（重厚型のシード [20,21,34,39,54] で「獲得した実ランが層2 で負け、獲得を抜いた再生が勝つ」を要求）は、札を足して薄まる場面に依存しているので消える見込み（推測）。赤になったら、場面を作る台本（強化で弱くなる札は無いので、`jest.mock` で `buildOffer` か強化の定義を差し替えて「強化を抜くと勝つ」場面を作る）に直す。直せなければ止めて報告。`npm run typecheck` 0
- [ ] **Step 5: コミット** — `feat(ashen-rampart): 獲得の3択を持っている札の強化にする`

---

### Task 4: ログ v8 と記録

**Files:** Modify: `application/ports/play-log-port.ts`・`infrastructure/play-log/local-storage-play-log.ts`（とテスト）・`presentation/useExpedition.ts`・`useExpedition.test.tsx`

**Interfaces:**
- Produces: イベント `{ kind: 'card_upgraded'; expeditionId: string; offerIndex: number; cardId: string; offered: string[] }`（`card_acquired` を置き換える）。`PLAY_LOG_STORAGE_KEY = 'ashen-rampart:play-log-v8'`・`SCHEMA_VERSION = 8`

- [ ] **Step 1: 失敗するテストを書く**: `useExpedition` で3択から選ぶと `card_upgraded`（`cardId` は基の id・`offered` は3択）が1件記録され、`card_acquired` は記録されない／保存の鍵が v8・`version: 8`／v7 の保存データは読まない（今の版違いの扱いに合わせる。既存テストの v7 の扱いを v8 に直す）
- [ ] **Step 2: 赤を確かめる** — 対象のテストファイル
- [ ] **Step 3: 実装する**。v8 のコメントに「`card_acquired` → `card_upgraded`（獲得を強化に作り直した）」を書く
- [ ] **Step 4: 緑を確かめる**。`grep -rn "card_acquired\|play-log-v7" src e2e` を0件に（e2e が鍵を消していれば v8 に直す。`layout-helpers.ts`・`expedition-flow.spec.ts`）。`local-storage-play-log.test.ts` の「古い鍵を消さない」の表に v7 を足す。`expedition_ended.acquired` は名前を変えず、意味（強化した基の id）をコメントで書く。`npm run typecheck` 0
- [ ] **Step 5: コミット** — `feat(ashen-rampart): ログを v8 にし、獲得を card_upgraded で記録する`

---

### Task 5: 強化した札の見た目と3択の画面

**Files:**
- Create: `presentation/art/UpgradeMark.tsx`・`UpgradeMark.test.tsx`・`presentation/upgrade-diff.ts`・`upgrade-diff.test.ts`
- Modify: `presentation/art/card-art.tsx`（`cardArtOf` が `+` の id で基の絵を返す）・`CardArt.tsx`（`Frame` に `position: relative` を足す）・`UnitPlate.tsx`・`OfferChoice.tsx`・`ExpeditionBar.tsx`（「獲得 n枚」→「強化 n」）・`ExpeditionSummary.tsx`（「獲得した札」→「強化した札」）・各テスト（`ExpeditionBar.test.tsx`・`ExpeditionSummary.test.tsx`・`AshenRampartGame.test.tsx` の `を加える`）
- 名前や id で引く表（`card-text.ts` の `cardStatsOf`・`cardBadgesOf` など）が `+` の id で例外になるなら、`upgradeBaseIdOf` で基の表を引き、数値は定義から出す（`grep -rn "Record<string" src/features/ashen-rampart/presentation` で洗う）

**Interfaces:**
- Consumes: `isUpgradedId`・`upgradeBaseIdOf`（Task 2）
- Produces:
  - `UpgradeMark: React.FC`（`ArtIcon` と同じ箱に `position: absolute; inset: 0; pointer-events: none` で重ねる SVG。`viewBox 0 0 100 100`。金の縁取り（`stroke` `#e8c34a`・太さ 6 以上・角丸の枠）と右上の星。`data-testid="upgrade-mark"`・`aria-hidden="true"`）
  - `upgradeDiffOf(baseId: string): { label: string; before: string; after: string }[]` — 基と `+` の定義を比べ、**変わった値だけ**を札の種類の表示名と**表示用の文字列**で返す（攻撃・HP・強化（攻撃）は「+25%」の整数％・強化（射程）・マナの間隔（秒）・ダメージ・回数・地上化（秒）・クールダウン（秒）・効果（秒））。tick は `toSeconds`（`card-text.ts`）で秒に

決めたこと:
- `CardArt` と `UnitPlate` は、`isUpgradedId(cardId)` なら絵の上に `UpgradeMark` を重ね、`data-upgraded="true"` を付ける。名前は定義の `name`（「弩砲+」）がそのまま出る。能力表示（`InspectPanel`）は絵を持たないので、名前の「+」だけで示す（設計書 §2 の目標3 は Task 6 で「能力表示は名前の +」と直す）
- 獲得の3択（`OfferChoice`）: ボタンの名前を「`{名前}を強化`」（例「弩砲を強化」）にし、中に強化後の絵（`UpgradeMark` 付き）と `upgradeDiffOf` の各行「攻撃 9 → 13」を出す。**説明文は出さない**。見出しは「強化する札を1つ選ぶ（同じ名前の札すべてが強くなる）」
- E2E が使う既存の名前（`/を加える$/`）は `/を強化$/` に変わる。`e2e/ashen-rampart/screen-layout.spec.ts` などの `を加える` を直す

- [ ] **Step 1: 失敗するテストを書く**: `cardArtOf('ballista+')` が `cardArtOf('ballista')` と同じ／`CardArt` と `UnitPlate` で `+` の札だけに `upgrade-mark` と `data-upgraded="true"`／`upgradeDiffOf('ballista')` が攻撃と HP の2行（期待値は定義から計算）・`upgradeDiffOf('stone-wall')` が HP の1行・`upgradeDiffOf('reactor')` がマナの間隔の1行（秒）／`OfferChoice` のボタン名が「弩砲を強化」で、中に「→」の行と `upgrade-mark` がある
- [ ] **Step 2: 赤を確かめる**
- [ ] **Step 3: 実装する**
- [ ] **Step 4: 緑を確かめる**（`presentation` の対象ファイル＋`ExpeditionView.test.tsx`・`ExpeditionBar.test.tsx`・`ExpeditionSummary.test.tsx`・`AshenRampartGame.test.tsx`）。`npm run typecheck`・`npx eslint src/features/ashen-rampart/presentation --max-warnings 0` 0
- [ ] **Step 5: コミット** — `feat(ashen-rampart): 強化した札に金の縁と星を付け、3択に強化前後の数値を出す`

---

### Task 6: 参考の測定・E2E・撮影・本人確認（コントローラ）

- [ ] **Step 1: シミュレーションの参考の測定** — `application/simulation/upgrade-effect.manual.test.ts`（`ASHEN_RAMPART_UPGRADE_EFFECT=1` のときだけ走る。サブエージェントが書き、コントローラが走らせる）: シード 1〜200、プリセット2種、行動は既存の素直な戦略。腕は `noAcquire` と `randomAcquireOf`（強化の候補から無作為）と `cheapestAcquire`。`StageOutcome` に**漏れで失ったライフ**（leak の回数×1）を足して測る。比べ方は**同じシード・同じプリセットで両腕がそのステージに挑んだ組だけ**（強化した腕のほうが層3 に多く着く偏りを避ける）。各腕の層2・層3 の勝率と漏れの平均を `docs/superpowers/specs/2026-12-05-ashen-rampart-iteration7-upgrade-effect.json` に書く。**`randomAcquireOf` が層2・層3 の両方で `noAcquire` より漏れの平均が少なくならなければ止めて報告**（設計書 §8。`cheapestAcquire` は魔力炉ばかり選ぶので参考）
- [ ] **Step 2: 全体** — `npm run ci`
- [ ] **Step 3: 城下の台本を作り直す（検証 C3）** — `e2e-fixtures.manual.test.ts` の城下の `it` を新しい規則（獲得＝強化。台本の各層の後に**強化する札の名前**を記録し、層1 の後は必ず「弩砲」を選ぶ）で作り直し、`fixtures/reach-castle-town.json` を書き直す。札の名前に `+` が付くので、**E2E で札の名前から正規表現を作る箇所はすべてエスケープする**（`layout-helpers.ts` に `escapeRegExp` を置き、`waitForCardInHand`・`screen-layout.spec.ts`・`mesh-photos`・`ghost-photos`・`redesign-photos`・`layout-before` の `new RegExp(\`${name} コスト\`)` を置き換える）。3択のボタンの名前は `/を強化$/`
- [ ] **Step 4: E2E** — `e2e/ashen-rampart/upgrade.spec.ts`（サブエージェントが書く）: 作り直した城下の台本で層1 を勝ち、3択で「弩砲を強化」を選ぶと、層2 の手札に来た弩砲が「弩砲+」で `data-upgraded="true"`。手札の札の高さが 50px のまま（「火砲台+」で名前が伸びても）。`npm run build` → `CI=1 PLAYWRIGHT_BROWSERS_PATH=$PW npx playwright test e2e/ashen-rampart/ --grep-invert "計測" --retries=0` で全体が緑
- [ ] **Step 5: 撮影** — `upgrade-photos.spec.ts`（1280×720）: 獲得の3択の画面 → `2026-12-05-ashen-rampart-iteration7-upgrade-offer.png`、強化した弩砲を盤面に置き手札にも弩砲+ がある画面 → `…-upgrade-board.png`。目で確かめて保全
- [ ] **Step 6: 本人に見せる（止まる分岐）** — 先に設計書 §2 の目標3 を「能力表示は名前の +（絵を持たないため）」に直してコミット。 — 2枚をまとめて「この画面で、困るところ・分からないところはありますか」。答えを設計書に原文で記録。通れば遠征を1回遊んでもらい「強化で楽になったと感じたか」を聞く
