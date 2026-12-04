# 灰燼の城壁 盤面と札の見た目の作り直し 実装計画

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 盤面の地面（草原・土の道・岩の高台・ぬかるみ・城）と、札14種・敵7種を意味のある SVG の絵にし、札を選んでマスに乗せたときは白い点線の枠と半透明の札の絵を出す。

**Architecture:** 絵は presentation の純粋な React 部品（JSX の SVG・`viewBox="0 0 100 100"`）として `art/` に集め、札の id・敵の id から引く。盤面は今の `Frame`（9×7 のグリッド）の一番下に地面の SVG を1枚敷き、セルは透明にして上に重ねる。位置の決め方（百分率・`cqw`）・読み上げ・`data-testid` は変えない。

**Tech Stack:** React 19 / styled-components / Jest 30 + Testing Library（jsdom）/ Playwright（ビルド済み dist）

**Spec:** `docs/superpowers/specs/2026-12-04-ashen-rampart-visual-redesign-design.md`（本人承認 2026-12-04）。見た目の手本は `…-visual-redesign-mock-a.png` とその生成スクリプト `…-mock-gen.py`（形と色の出発点として流用してよい）。

## Global Constraints

- domain・application・ログ（v7）は変えない。presentation の見た目だけ
- 盤面の大きさ 9×7・位置の決め方（百分率・`cqw`）・`aria-label`・`data-testid`・`data-*` の属性は残す（既存の E2E が使う）
- `any`・`dangerouslySetInnerHTML` 禁止。SVG は JSX で書く。外部の画像素材・ライブラリは使わない
- 色は `theme.ts` の役割に従う（赤＝危険・緑＝回復）。**緑＝回復の決まりは残す**。草原は彩度を落とし、HP バーには暗い縁 1px を付けて草原の上で 3:1 以上
- 盤面の外の画面の地（`COLORS.dominant`）は変えない
- 手札の札の大きさ・並びは変えない（本人の選択「中くらい・札の形は今のまま」）。手札の帯の高さ（`HAND_CARD_ROW_PX = 50`）が変わるなら**止めて報告**
- 動きは今あるもの（台座の `popIn`・撃ったときの脈動・`prefers-reduced-motion`）だけ。新しいアニメーションは足さない
- コメント・文言は日本語。コミットのトレーラーは実際に作業したモデルの名義
- 重いテスト: サブエージェントは対象ファイルだけ `npx jest <path>`。`useAshenRampartGame.test.ts` は `-t` で絞る。`npm test` 全体・`npm run build`・E2E はコントローラ

## Review Focus

- **360px 幅（1マス約37px）で札と敵の絵が見分けられない** → Task 7 の 360×740 の撮影を目で確かめる。各絵は `viewBox` 100 で、細い線（stroke 2 未満）を使わない（Task 1 の単体テストで全絵の `stroke-width` を数える）
- **絵を足して盤面と手札の位置が動く** → Task 7 で `layout-stability.spec.ts` の 0px。Task 5 で手札の札の高さを jsdom で測れないので、E2E を必ず走らせる
- **道のマスで乗せた表示が出ない／草地だけに出る**（道に置けることが伝わらない）→ Task 6 の単体テストで「道のマスに乗せても枠と絵が出る」
- **1 tick ごとの再描画でもたつく** → 地面の SVG は `React.memo` で `map` が変わらない限り描き直さない（Task 2 のテストで、`state` だけ変えた再描画で地面の部品が再度呼ばれないことを数える）
- **既存のレーン印・進行方向の矢印が新しい道の上で読めない** → Task 2 の `board-colors.test.ts` で、印と矢印の合成色が新しい道の色に対して 3:1 以上

---

## ファイルの地図

（`src/features/ashen-rampart/presentation/` の下）

| ファイル | 役割 | 状態 |
|---|---|---|
| `art/card-art.tsx` | 札14種の絵（`CARD_ART`）と取り漏れ（`MISSING_CARD_ART_IDS`） | 新規 |
| `art/enemy-art.tsx` | 敵7種の絵（`ENEMY_ART`）と取り漏れ | 新規 |
| `art/ArtIcon.tsx` | 絵を1つの `<svg viewBox="0 0 100 100">` で描く部品 | 新規 |
| `BoardTerrain.tsx` | 盤面の地面（草原・道・高台・ぬかるみ・城）の SVG | 新規 |
| `board-colors.ts` | 地面の色（草原・道・道の縁・岩・ぬかるみ） | 変更 |
| `BoardGrid.tsx` | 地面を敷き、セルを透明に。乗せたときの表示 | 変更 |
| `UnitPlate.tsx` | 漢字1字と形の代わりに札の絵 | 変更 |
| `EnemyMarker.tsx` / `enemy-visual.ts` | 色と形の代わりに敵の絵。HP バーに縁 | 変更 |
| `PlacedStatusBar.tsx` | 守り手の HP バーに縁 | 変更 |
| `CardArt.tsx`（`CardGlyph.tsx` を置き換え） | 手札・デッキ構成・獲得の札の絵（36px） | 新規・削除 |
| `HandArea.tsx` / `DeckCardRow.tsx` / `OfferChoice.tsx` | `CardGlyph` → `CardArt` | 変更 |
| `unit-visual.ts` | `glyph` と `getRoleClipPath` を消す（使う所が無くなる） | 変更 |
| `StartOverlay.tsx` | 「道に置くと敵を足止めできます」 | 変更 |
| `e2e/ashen-rampart/redesign-photos.spec.ts` | 本人に見せる5枚 | 新規 |

---

### Task 1: 絵の部品（札14種・敵7種）

**Files:**
- Create: `art/card-art.tsx`・`art/enemy-art.tsx`・`art/ArtIcon.tsx`
- Test: `art/card-art.test.tsx`・`art/enemy-art.test.tsx`・`art/ArtIcon.test.tsx`

**Interfaces:**
- Produces:
  - `type ArtRenderer = () => React.ReactElement`（`viewBox 0 0 100 100` の中に置く `<g>`。`<svg>` は含まない）
  - `CARD_ART: Readonly<Record<string, ArtRenderer>>`・`MISSING_CARD_ART_IDS: readonly string[]`（`CARD_IDS` から引いて無いもの）
  - `ENEMY_ART: Readonly<Record<string, ArtRenderer>>`・`MISSING_ENEMY_ART_IDS: readonly string[]`（`ENEMY_IDS` 相当。`domain/combat/enemies.ts` の一覧から）
  - `ArtIcon: React.FC<{ art: ArtRenderer; artId: string; className?: string; style?: React.CSSProperties }>` → `<svg viewBox="0 0 100 100" aria-hidden="true" focusable="false" data-art={artId} …>{art()}</svg>`。幅と高さは親が決める（`width="100%" height="100%"`）
  - `cardArtOf(cardId: string): ArtRenderer`・`enemyArtOf(enemyId: string): ArtRenderer`（未定義の id で例外。`getUnitVisual` と同じ方針）

絵の中身（形の方向。細部は作り手に任せる。手本はモックアップの `SYMBOLS`）:

| id | 絵 |
|---|---|
| `ballista` 弩砲 | 車輪つきの台に大きな弩と矢 |
| `arrow-tower` 弓兵 | 赤い屋根の木の見張り塔 |
| `cannon-tower` 火砲台 | 車輪つきの大砲 |
| `piercer` 徹甲弩 | 弩砲より細長い弩と、長い鋼の矢（弩砲と色で区別） |
| `catapult` 投石機 | 腕の先に石を載せた投石機 |
| `forge` 鍛冶場 | 金床と槌 |
| `beacon` 篝火 | 台に載った炎 |
| `stone-wall` 石壁 | 石積みと胸壁 |
| `reactor` 魔力炉 | 青い結晶 |
| `spike-trap` 棘罠 | 板に並んだ棘 |
| `snare-net` 落網 | 結び目のある網 |
| `ember-blast` 業火 | 地面から上がる炎の爆ぜ |
| `mud-time` 時泥 | 泥の渦と砂時計 |
| `levy` 徴発 | 巻物と封蝋 |
| `grunt` 雑兵 | 兜と棍棒の歩兵 |
| `runner` 俊足 | 前傾で走る細身の兵（速さの線） |
| `swarm` 群れ | 小さな虫3匹 |
| `brute` 重装 | 大柄で鎧を着た兵 |
| `raven` 鴉 | 翼を広げた黒い鳥 |
| `warden` 盾衛 | 十字の大盾 |
| `mender` 癒し手 | ローブと緑の玉の杖 |

敵の絵の主な色は `enemy-visual.ts` の今の `color`（雑兵 `#8a95a5` など）を使う（凡例・能力表示との対応を保つ）。

- [ ] **Step 1: 失敗するテストを書く**

```ts
// art/card-art.test.tsx
it('全札に絵がある', () => expect(MISSING_CARD_ART_IDS).toEqual([]));
it.each(CARD_IDS)('%s の絵は SVG の要素を1つ以上描き、細すぎる線（stroke-width < 2）を使わない', (id) => {
  const { container } = render(<svg>{cardArtOf(id)()}</svg>);
  const drawn = container.querySelectorAll('path,rect,circle,ellipse,polygon,polyline,line');
  expect(drawn.length).toBeGreaterThan(0);
  drawn.forEach((el) => {
    const w = el.getAttribute('stroke-width');
    if (w !== null) expect(Number(w)).toBeGreaterThanOrEqual(2);
  });
});
it('未知の id は例外', () => expect(() => cardArtOf('nope')).toThrow());
it('14種の絵はすべて互いに違う（同じ関数の使い回しをしない）', () =>
  expect(new Set(CARD_IDS.map((id) => cardArtOf(id))).size).toBe(CARD_IDS.length));
```

`enemy-art.test.tsx` も同じ4件（敵7種）。`ArtIcon.test.tsx`: `viewBox="0 0 100 100"`・`aria-hidden="true"`・`data-art` が渡した id。

- [ ] **Step 2: 赤を確かめる** — `npx jest src/features/ashen-rampart/presentation/art` → モジュールが無くて FAIL
- [ ] **Step 3: 実装する**（上の表の絵。SVG の `id` 属性は使わない＝同じ絵を何度描いても id が衝突しない。グラデーションが要るなら単色で代える）
- [ ] **Step 4: 緑を確かめる** — 同じコマンドで PASS。`npm run typecheck` 0
- [ ] **Step 5: コミット** — `feat(ashen-rampart): 札14種と敵7種の SVG の絵を足す`

---

### Task 2: 盤面の地面

**Files:**
- Create: `BoardTerrain.tsx`・`BoardTerrain.test.tsx`
- Modify: `board-colors.ts`・`board-colors.test.ts`・`BoardGrid.tsx`・`BoardGrid.test.tsx`

**Interfaces:**
- Consumes: `StageMap`・`laneOf`・`isHighGround`・`isSlowCell`（domain）
- Produces:
  - `BoardTerrain: React.FC<{ map: StageMap }>`（`React.memo`）。`Frame` の最初の子に置く `<svg data-testid="board-terrain" viewBox="0 0 {width*100} {height*100}" preserveAspectRatio="none" aria-hidden="true">`、`position:absolute; inset:0; pointer-events:none; z-index:0`
  - 中の目印: 道はレーンごとに `<g data-terrain="road" data-lane={i}>`、高台はマスごとに `data-terrain="high"`、滞留は `data-terrain="mud"`、砦は `data-terrain="fort"`
  - `BOARD_COLORS` に `grass`・`grassBlade`・`road`・`roadEdge`・`rock`・`mud` を足す。`path`・`pathEdge`・`slot` は消す（使う所を新しい名前に替える）

決めたこと:
- 草原: `pattern`（`id` は `ar-grass-{useId}` のように `React.useId()` で一意にする）で地の色＋短い草の線。地の色の初期値 `#4b5e3c`（くすんだ緑）、草の線 `#62784c`
- 道: レーンごとに、各マスの中心を結ぶ折れ線（レーンの最後に砦のマスを足す）を2回描く（縁 `roadEdge` 幅 86・道 `road` 幅 76。`stroke-linejoin="round"`）。初期値 `road #a88a5e`・`roadEdge #6f5536`
- 高台: マスに角丸の岩の台（`rock #6f7466`）と山形の線。滞留: 道の上に茶の水たまり（`mud #6b4f33`）。砦: Task 1 にない城の絵を `BoardTerrain` の中に描く（胸壁・門・赤い旗。旗は `COLORS.danger` を使わず茶系か白）
- セル（`Cell`）の背景は `transparent`、枠線は `rgba(0,0,0,0.18)` の 1px。`cellBackgroundOf` は消す
- マス目の線と進行方向の矢印・レーン印は今のまま（上に重なる）

- [ ] **Step 1: 失敗するテストを書く**

`board-colors.test.ts`（今の `path`/`slot` の検査を新しい名前で置き換える）:
```ts
it('道と草原は 3:1 以上', () => expect(contrastRatio(BOARD_COLORS.road, BOARD_COLORS.grass)).toBeGreaterThanOrEqual(3));
it('草原は回復の緑と区別できる（明度の比 1.5:1 以上）', () =>
  expect(contrastRatio(BOARD_COLORS.grass, COLORS.heal)).toBeGreaterThanOrEqual(1.5));
it('HP バーの縁（dominant）は草原と道の両方に 3:1 以上', () => {
  expect(contrastRatio(COLORS.dominant, BOARD_COLORS.grass)).toBeGreaterThanOrEqual(3);
  expect(contrastRatio(COLORS.dominant, BOARD_COLORS.road)).toBeGreaterThanOrEqual(3);
});
// レーン印・矢印の合成色は新しい道に対して 3:1 以上（既存の検査の地を road に替える）
// 網目の点は、覆いを重ねた草原・道に対して 3:1 以上（既存の検査の地を grass・road に替える）
```
（3:1 を満たさなければ初期値の色を動かしてよい。閾値は動かさない）

`BoardTerrain.test.tsx`（`PLAINS_MAP` で）:
- 道の `g` がレーンの数だけ（`data-lane` 0・1）
- `data-terrain="high"` の数が `PLAINS_MAP` の高台の数、`"mud"` が滞留の数、`"fort"` が1
- `React.memo`: 同じ `map` で親を再描画しても、`BoardTerrain` の中身の要素が同じ DOM ノードのまま（`container.querySelector('[data-terrain="fort"]')` が再描画の前後で `toBe` 同一）

`BoardGrid.test.tsx`:
- `board-terrain` が `Frame` の最初の子
- 経路のセル・経路外のセルとも `background` が `transparent`（`appliedValueOf`）。今の「経路外の色で描かれる」「斜線を描かない」の検査はこれに書き換える
- `data-path`・`data-lane`・`aria-label` の「経路」「経路外」「高台」「滞留」は今のまま

- [ ] **Step 2: 赤を確かめる** — `npx jest src/features/ashen-rampart/presentation/BoardTerrain.test.tsx src/features/ashen-rampart/presentation/board-colors.test.ts src/features/ashen-rampart/presentation/BoardGrid.test.tsx`
- [ ] **Step 3: 実装する**。`board-colors.ts` 冒頭のコメントを地面の説明に直す。`grep -rn "BOARD_COLORS.path\|BOARD_COLORS.slot\|cellBackgroundOf" src/features/ashen-rampart` で残りを消す
- [ ] **Step 4: 緑を確かめる**（同じ3ファイル＋`npx jest src/features/ashen-rampart/presentation/StageView.test.tsx`）。`npm run typecheck` 0
- [ ] **Step 5: コミット** — `feat(ashen-rampart): 盤面の地面を草原・土の道・高台・ぬかるみ・城の SVG にする`

---

### Task 3: 置いた札を絵にする

**Files:**
- Modify: `UnitPlate.tsx`・`UnitPlate.test.tsx`・`unit-visual.ts`・`unit-visual.test.ts`・`BoardGrid.test.tsx`（`MAX_CELL_MARKS` の数え方）

**Interfaces:**
- Consumes: `ArtIcon`・`cardArtOf`（Task 1）
- Produces: `UnitPlate` の Props は変えない。中は `<ArtIcon art={cardArtOf(plate.cardId)} artId={plate.cardId} data-mark="art" />`。`data-role`・`aria-label`・`data-testid="unit-plate-x-y"` は残す

決めたこと:
- `Shape`（形の背景と clip-path）と `Glyph`（漢字1字）を消し、絵を `Plate` いっぱいに描く。大きさは今の `sizePct`（コスト）のまま。石壁の横長（`isWide`）も今のまま
- 台座の影: `filter: drop-shadow(0 0.4cqw 0.3cqw rgba(0,0,0,0.5))`
- 燠火の「操作を待っている」（`isReady`）: 今は文字を `opportunity` 色にしていた。代わりに `filter` に `drop-shadow(0 0 0.8cqw ${COLORS.opportunity})` を足す（`data-ready="true"`）
- `popIn` と撃ったときの脈動（`firePulse`）はそのまま
- `unit-visual.ts` の `glyph`・`GLYPHS`・`MISSING_GLYPH_IDS`・`getRoleClipPath`・`CLIP_PATHS` を消す（Task 5 で `CardGlyph` も消えるので使う所が無くなる。`CardGlyph` がまだ使っているなら、この Task では `CardGlyph` が使う分だけ残し Task 5 で消す）

- [ ] **Step 1: 失敗するテストを書く**（`UnitPlate.test.tsx`）: 14種それぞれで `unit-plate-x-y` の中に `svg[data-art="{cardId}"]` が1つ／漢字（`getUnitVisual` の旧 `glyph`）の文字が無い／`isReady` で `data-ready="true"` と `filter` に `opportunity` の色。`BoardGrid.test.tsx:118` の `MAX_CELL_MARKS`: 設置済みセルの印（台座・絵・状態バー）が3以下のまま（数える `data-mark` の名前を `glyph` → `art` に替える）
- [ ] **Step 2: 赤を確かめる** — `npx jest src/features/ashen-rampart/presentation/UnitPlate.test.tsx src/features/ashen-rampart/presentation/BoardGrid.test.tsx`
- [ ] **Step 3: 実装する**
- [ ] **Step 4: 緑を確かめる**（同じ＋`unit-visual.test.ts`）。`npm run typecheck` 0
- [ ] **Step 5: コミット** — `feat(ashen-rampart): 置いた札を漢字の台座から札の絵にする`

---

### Task 4: 敵を絵にし、HP バーに縁を付ける

**Files:**
- Modify: `EnemyMarker.tsx`・`enemy-visual.ts`・`enemy-visual.test.ts`・`PlacedStatusBar.tsx`・`PlacedStatusBar.test.tsx`・（`EnemyMarker` の既存テストがあれば）

**Interfaces:**
- Consumes: `ArtIcon`・`enemyArtOf`（Task 1）
- Produces: `EnemyMarker` の Props・`role="img"`・`aria-label`（「雑兵」「雑兵 3体」）・`×N` のバッジは変えない

決めたこと:
- `Body`（色の形と clip-path・`ringColor` の輪）を `<ArtIcon art={enemyArtOf(stack.enemyId)} artId={stack.enemyId} />` に替える。大きさは今の `sizePct` を 1.6 倍（絵は余白を含むので）。`getShapeClipPath`・`shape`・`ringColor` は使う所が無くなれば消す（凡例 `EnemyLegend` が使っていればそこも絵にする）
- 飛ぶ敵（`getEnemySpec(id).flying`）は絵を `translateY(-0.8cqw)` で浮かせ、下に楕円の影を置く（`data-flying="true"`）
- 今の外周の `drop-shadow`（暗い縁取り）は残す
- HP バー（敵の `BarTrack`・守り手の `PlacedStatusBar`）に `outline: 1px solid ${COLORS.dominant}`（または `border`。高さが変わらない方）

- [ ] **Step 1: 失敗するテストを書く**: 7種それぞれで `role="img"` の中に `svg[data-art="{enemyId}"]`／鴉だけ `data-flying="true"`／敵と守り手の HP バーの外枠に `COLORS.dominant` の 1px（`appliedValueOf(bar, 'outline')` か `border`）。`EnemyLegend` が形の部品を使っているなら、凡例の各行に同じ `data-art` の絵があること
- [ ] **Step 2: 赤を確かめる**
- [ ] **Step 3: 実装する**
- [ ] **Step 4: 緑を確かめる**（`EnemyLegend.test.tsx`・`StageView.test.tsx`・`BoardGrid.test.tsx` も）。`npm run typecheck` 0
- [ ] **Step 5: コミット** — `feat(ashen-rampart): 敵を絵にし、HP バーに暗い縁を付ける`

---

### Task 5: 手札・デッキ構成・獲得の札の絵（36px）

**Files:**
- Create: `CardArt.tsx`・`CardArt.test.tsx`
- Delete: `CardGlyph.tsx`・`CardGlyph.test.tsx`
- Modify: `HandArea.tsx`・`DeckCardRow.tsx`・`OfferChoice.tsx`・それぞれのテスト・`unit-visual.ts`（Task 3 で残した分）

**Interfaces:**
- Consumes: `ArtIcon`・`cardArtOf`
- Produces: `CardArt: React.FC<{ cardId: string; sizePx?: number }>`（既定 `CARD_ART_SIZE_PX = 36`）。`data-testid="card-art-{cardId}"`・`data-role`（`getUnitVisual(cardId).role`）・`aria-hidden="true"`

決めたこと:
- **手札の札では、絵を名前の上ではなく左に置き、2行（名前の行と数値の行）にまたがらせる**。札の行の高さ 50px（`HAND_CARD_ROW_PX`）に、36px の絵と名前と数値の2行を縦に積むと収まらないため（36＋名前＋数値 > 50）。設計の「名前の上」からの変更なので、Task 7 の画像で本人に見せ、報告で明記する
- 手札の `CardHead`・`StatRow` を、絵（左・`flex: none`）と文字の列（右）の横並びで包む。札の幅が足りない 360px では絵を 28px に縮める（`HAND_NARROW_MAX_WIDTH` のメディアクエリ）
- デッキ構成の行・獲得の3択では、今の `CardGlyph` の位置に 36px で置く
- 「盤面の絵と手札の絵が同じ」は、同じ `cardArtOf(id)` を使うことで保つ（今の `CardGlyph.test` の「台座と同じ形」の検査を、両方の `data-art` が同じ id であることに置き換える）

- [ ] **Step 1: 失敗するテストを書く**: `CardArt` が `svg[data-art=id]` を持ち、幅と高さが 36px（`appliedValueOf`）／14種すべてで `UnitPlate` と `CardArt` の `data-art` が一致／`HandArea`・`DeckCardRow`・`OfferChoice` の各札に `card-art-{id}` がある／手札の札の中で絵が文字の列より前（DOM 順）／`card-glyph-` の testid がどこにも無い
- [ ] **Step 2: 赤を確かめる** — `npx jest src/features/ashen-rampart/presentation/CardArt.test.tsx src/features/ashen-rampart/presentation/HandArea.test.tsx src/features/ashen-rampart/presentation/DeckCardRow.test.tsx src/features/ashen-rampart/presentation/OfferChoice.test.tsx`
- [ ] **Step 3: 実装する**。`grep -rn "CardGlyph\|card-glyph\|getRoleClipPath\|\.glyph" src/features/ashen-rampart e2e/ashen-rampart` を0件にする（e2e が `card-glyph` を見ていれば `card-art` に替える）
- [ ] **Step 4: 緑を確かめる**（同じ＋`UnitPlate.test.tsx`・`ExpeditionView.test.tsx`・`DeckBuilder.test.tsx`）。`npm run typecheck` 0
- [ ] **Step 5: コミット** — `feat(ashen-rampart): 手札・デッキ構成・獲得の札を 36px の絵にする`

---

### Task 6: 乗せたときの表示と開始説明

**Files:**
- Modify: `BoardGrid.tsx`・`BoardGrid.test.tsx`・`StageView.test.tsx`・`StartOverlay.tsx`・`StartOverlay.test.tsx`

**Interfaces:**
- Consumes: `UnitPlate`（Task 3）・Task 4c の `placingCardId`・`reachHintCells`・`ReachHintAt`
- Produces: `data-testid="placement-ghost"`・`data-x`・`data-y` は残す。中に `data-testid="placement-frame"`（白い点線の枠）と絵

決めたこと:
- `GhostLayer` の `opacity: 0.5` をやめ、枠と絵を分ける: 枠はマスに `inset 4%`・`border: 3px dashed rgba(255,255,255,0.9)`・`border-radius: 10%`・背景 `rgba(255,255,255,0.15)`。絵（`UnitPlate`）は不透明度 0.75。`popIn` を止める（Task 4c の `&& * { animation: none; }` は残す）
- 出す条件（置けるマスに乗せたとき・`placingCardId` があるとき）と射程の知らせは Task 4c のまま
- 開始説明（`StartOverlay.tsx:53`）: 「カードを選んで盤面に置きます。道に置くと敵を足止めできます。置けない場所は点の網目で暗くなります」

- [ ] **Step 1: 失敗するテストを書く**: 置けるマスに乗せると `placement-frame` があり、その `border-style` が `dashed`／絵の層の `opacity` が 0.75／**道のマス**（`data-path="true"` で `placeableCells` に入るもの）に乗せても枠と絵が出る（`StageView` の描画で、弩砲を選んで経路のセルに `pointerEnter`）／開始説明に「道に置くと敵を足止めできます」
- [ ] **Step 2: 赤を確かめる**
- [ ] **Step 3: 実装する**
- [ ] **Step 4: 緑を確かめる**（`BoardGrid`・`StageView`・`StartOverlay`）。`npm run typecheck` 0・`npx eslint src/features/ashen-rampart/presentation --max-warnings 0` 0
- [ ] **Step 5: コミット** — `feat(ashen-rampart): 乗せたマスに白い点線の枠と札の絵を出し、道に置けることを開始説明に足す`

---

### Task 7: 全体の検査・撮影・本人確認（コントローラ）

- [ ] **Step 1: 全体の単体テスト** — `npm test`（約4分）。赤は直す（閾値を緩めない）
- [ ] **Step 2: ビルドと E2E** — `npm run build` → `CI=1 PLAYWRIGHT_BROWSERS_PATH=$PW npx playwright test e2e/ashen-rampart/layout-stability.spec.ts e2e/ashen-rampart/expedition-flow.spec.ts e2e/ashen-rampart/layout-helpers.selftest.spec.ts --retries=0`。`layout-stability` の 0px が崩れたら**止めて報告**。`stripe-photos`・`ghost-photos`・`mesh-photos` は保全済みの記録で、走らせない（`ASHEN_LAYOUT_OUT` を付けない）
- [ ] **Step 3: 撮影** — `e2e/ashen-rampart/redesign-photos.spec.ts`（`ghost-photos.spec.ts` の撮り方とマウスの位置の印を流用。シード '1'）で設計書 §8・§9 の5枚: `2026-12-04-ashen-rampart-visual-redesign-{none,grass,road,trap}.png`（1280×720。none＝札を選んでいない・grass＝弩砲で `cell-0-6`・road＝弩砲で `cell-1-2`・trap＝棘罠を選んだ）と `…-360.png`（360×740・札を選んでいない）。**目で1枚ずつ確かめる**（絵が見分けられる・枠が見える・360px で潰れていない）。`git ls-files` で5枚を確かめてコミット
- [ ] **Step 4: 本人に見せる（止まる分岐）** — 5枚をまとめて見せ、問いは1つ「この画面で、困るところ・分からないところはありますか」。手札の絵を名前の左に置いた変更（Task 5）を添える。答えを設計書 §8 の後に原文で記録。設計書 §8 の「通らなかったとき」に従う。通れば画面の寸法の計画の Task 5 へ
