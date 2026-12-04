# 灰燼の城壁 反復7 画面の寸法 実装計画

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 1280×720 の PC で、戦闘の手札・予告・操作が開始時点から画面の中にあり、置けないセルとデッキの残り枚数が読める画面にする。

**Architecture:** 戦闘画面を `100dvh` のグリッド（上の帯・中央の行・手札の帯）に組み直し、中央を「盤面｜情報の列」の横並びにする。幅と高さの切り替えは CSS のメディアクエリだけで行い、条件と寸法は `layout-constants.ts` に1か所で持つ。置けないセルの網目は presentation の純粋関数で求め、domain の `placeableCells` は変えない。

**Tech Stack:** React 19 / styled-components / Jest 30 + Testing Library（jsdom）/ Playwright（ビルド済み dist・`page.clock`）

**Spec:** `docs/superpowers/specs/2026-09-29-ashen-rampart-iteration7-screen-layout-design.md`（第4版＋追補 `fdf13a36`。Task 4b は第5版 §3.5.1 と 2026-12-03 の追補 `6393a929`）。親: `docs/superpowers/specs/2026-09-23-ashen-rampart-iteration7-design.md`

## Global Constraints

- 基準の表示領域は **1280×720**。レスポンシブは横並び／縦1列／低い画面の3つ（設計書 §3.4）
- 横並びの条件: 幅 1024px 以上・横長・高さ 500px 以上。低い画面: 高さ 500px 未満。それ以外は縦1列
- 上の帯 64px・手札の帯 145px（横並び・仮の予算）・情報の列の幅 `clamp(320px, 30vw, 480px)`・1マスの上限 96px（盤面 864px）
- 中央の行は `minmax(0, 1fr)`、中の列に `min-height: 0`。敵の欄は `flex: 1 1 0`
- 手札は最大6枚（`HAND_LIMIT + 1`）。横並びは6枠
- 色・形・アニメーションは変えない（例外: 見た目の作り直し（`2026-12-04-ashen-rampart-visual-redesign` の設計・計画。本人承認）・デッキの残り枚数の表示・射程の知らせ。置けないマスは灰色の斜線、乗せたマスは白い点線の枠と札の絵）
- domain の `placeableCells` は変えない（較正のシミュレーションが使うため）
- 製品のコードにテスト用の入口を足さない
- ログのスキーマは v7 のまま
- `any` 禁止・`dangerouslySetInnerHTML` 禁止・コメントと文言は日本語
- コミットのトレーラーは実際に作業したモデルの名義（`Co-Authored-By: <実際のモデル名> <noreply@anthropic.com>`）

## Review Focus

- **手札が6枚になった瞬間**（魔力炉が上限を超えて入る）: 6枚目が2行目に回り、手札の帯が伸びて画面の外へ押し出される → Task 7（6枠）と Task 12（6枚の時点の E2E）
- **敵の種類が多いステージ**（城下の6種）: 情報の列が押し広げられ、手札の帯が画面の下へ出る → Task 2（`minmax(0,1fr)`）・Task 8（`flex: 1 1 0`）と Task 12（城下の E2E）
- **魔力炉の配置待ちの間に魔力炉を選ぶ**: 「置ける」と表示されたまま押すと拒否される → Task 3（網目・読み上げ・タッチ拡張）。斜線は Task 4b で守り手の選択中だけになった
- **斜線が「置ける印」に読まれる**（Task 4 の本人確認）→ Task 4b（守り手の選択中だけ・薄く・説明の行）→ 1b で「置けない印」と読まれ説明の行は気付かれず → Task 4c（選択中は斜線なし・乗せたマスに影と知らせ）
- **デッキ構成を下までスクロールしてから開始**（縦1列）: 戦闘が途中から見え、手札か盤面を見失う → Task 6（開始時に先頭へ戻す）と Task 13（360×740・1000×700 の E2E）
- **能力表示を開くたびに情報の列の中の欄が上下する**: 欄の高さの予約漏れ → Task 6（欄の高さの予約）と Task 11（4つの欄の 0px）

---

## この計画で下した判断（設計書に無い具体化。実行前にユーザーに見せる対象ではないが、レビューで争点になりうるもの）

1. **簡略化は1段階（2026-09-29 本人承認「良いです」）**: 設計書 §3.2 は「手順1〜3を同じ順で当てる」だが、いまの `HandArea` は `HAND_NARROW_MAX_WIDTH` 以下で「バッジを隠す」と「2つ目以降の数値を隠す」を同時に行う。段階を分けると CSS のメディアクエリが3段になり検査も3倍になるので、**いまの1段階の簡略化を「狭い」と判定する幅を広げる**形にする。狭いと判定する条件は Task 7 で実測して決める。設計書 §9 は「1280×720 でも手札が簡略化される」を本人に見せる項目にしているので、**この判断は計画を渡すときに本人に確かめる**（承認の範囲を広げて書かない）
2. **盤面の読み上げの「設置可」を「経路外」に変える**: 設計書 §3.5 は「置けない」を足すとしているが、「設置可」を残すと網目のセルで「設置可 置けない」と矛盾する
3. **能力表示の最長の測定（設計書 §7.4 の `inspect-width.json`）は変更後のビルドで、折り返した後の高さを測る**: 設計書は「変更前のビルドで折り返さない幅」としているが、情報の列の予算に効くのは折り返した後の高さで、変更前の幅からは予算を直接決められない。支援と高台つきの塔を置く台本は Task 12 に置く（魔力炉を先に置いてマナを作る）。**設計書 §7.4 の表の行を、Task 14 でこの内容に書き換える**
4. **スクロールを先頭へ戻すのは `StageView` のマウント時**: ステージごとに key で作り直されるので、層が変わるたびにも先頭へ戻る
5. **敵の欄の中の並びは DOM では横並びの順**（予告 → 敵 → 続き → 理由 → 拒否理由）。縦1列の並べ替え（設計書 §3.4）は CSS の `order` で行う。読み上げ順は横並びの順になる
6. **既存の testid `ashen-rampart-layout` と `data-header-clearance` は戦闘画面の外枠に残す**（`AshenRampartGame.test.tsx:189` が見ている）。上の帯の左の逃げ 64px も同じ `HEADER_CLEARANCE` から取る
7. **網目は `::before` でなく子の `span`（`data-mark="blocked"`）に描く**: テスト補助の `appliedCssOf` は疑似要素の宣言を読めない（`applied-css.ts` の `blocksOf` は `.cls{` しか拾わない）。子要素なら既存の補助で実際の CSS を測れる。レーンの印・矢印と同じ作り

## 止まる分岐（ユーザーに報告して待つ）

- Task 1: 変更前の実測が設計書 §1 の値から 2px を超えてずれた
- Task 4: 網目の画像を見たユーザーが、灰色の敵と見分けられないと言った（網目の色か形を変える案を持って行く。私の判断で変えない）
- Task 4c: 影の画像を見た本人が、影のある画像で黒い経路外を置けると読まない・影を別のものと読む・知らせが伝わらない（設計書 §7.3 の 1c）
- Task 4b: 斜線を直した画像を見た本人が、斜線をまだ「置ける印」と読む・説明の行に気付かない（設計書 §7.3 の 1b）。(b) を選んだら定数を差し替えて検査を走らせ直してから進む
- Task 11: 画面の外枠（`GamePageWrapper` など）が `100dvh` の外に余白を足していて、1280×720 で手札の帯が画面に入らない
- Task 12: 城下に到達する台本がブラウザで勝てない／6枚になるシードが 10,000 までに見つからない／最も幅の広い5枚＋魔力炉のデッキが `validateDeck` を通らない
- Task 13: 横並びで高さ 500px 以上のどこでも層1 の敵の欄があふれない

## 重いテストの扱い

`npm test` の全体は約229秒、`useAshenRampartGame.test.ts` は単独で約69秒かかる。サブエージェントは**対象のテストファイルだけ**を `npx jest <path>` で走らせ、`useAshenRampartGame.test.ts` は必ず `-t` で絞る。**「（コントローラ）」と書いた Step は、サブエージェントが走らせずにコントローラへ返す**: 全体（`npm test`・`npm run ci`）、presentation 全体、`npm ci`、`npm run build`、すべての E2E。

E2E の走らせ方（セッションごとにブラウザを入れ直す。シェルの変数は Bash の呼び出しをまたいで残らないので、**毎回コマンドの中に `PLAYWRIGHT_BROWSERS_PATH=` を書く**）:

```bash
cd /workspaces/claym/local/cline-playground-for-frontend
PLAYWRIGHT_BROWSERS_PATH=<スクラッチパッド>/pw npx playwright install --only-shell chromium
npm run build
CI=1 PLAYWRIGHT_BROWSERS_PATH=<スクラッチパッド>/pw npx playwright test e2e/ashen-rampart/<spec>.ts --retries=0
```

`CI=1` は `retries: 2` になり、時刻に依存する不安定さが再試行で隠れる。**検証のときは必ず `--retries=0` を付ける**。以下の Step では `$PW` を `<スクラッチパッド>/pw` の略として書く。

計測（`計測: …` で始まる test）は、**名前を丸ごと `-g` に渡して1本ずつ**走らせる。`-g "計測"` のように広く当てると、保全済みの JSON を後の値で上書きする。

---

## ファイルの地図

| ファイル | 役割 | 状態 |
|---|---|---|
| `presentation/layout-constants.ts` | 寸法・メディアクエリ・手札の帯の高さの計算 | 変更 |
| `presentation/placement-mask.ts` | 置けないセルと見せる置けるセルの計算（純粋関数） | 新規 |
| `presentation/board-colors.ts` | 網目の色・覆いの不透明度 | 変更 |
| `presentation/enemy-reach-chip.ts` | 置いた札が「敵の射程内」か（純粋関数。Task 4b） | 新規 |
| `presentation/BoardGrid.tsx` | 網目の描画・読み上げ | 変更 |
| `presentation/useAshenRampartGame.ts` | `blockedCells`・`visiblePlaceableCells`・斜線の条件 | 変更 |
| `presentation/enemy-text.ts` | `abilityTextsOf` の移設先 | 新規 |
| `presentation/StageEnemyList.tsx` | このステージの敵の一覧（ボタンでない） | 新規 |
| `presentation/EnemyLegend.tsx` | 削除（`StageEnemyList` に置き換え） | 削除 |
| `presentation/MoreBelowScroll.tsx` | 欄の中のスクロールと「続きがあります」 | 新規 |
| `presentation/BattleTopBand.tsx` | 上の帯（遠征の帯・ライフ・危険・シード・一時停止） | 新規 |
| `presentation/RunStatusBar.tsx` | 予告の行とライフが減った理由の行に分割 | 変更 |
| `presentation/StageView.tsx` | 戦闘画面のグリッド | 変更 |
| `presentation/LowScreenHint.tsx` | 低い画面の案内 | 新規 |
| `presentation/HandArea.tsx` | 6枠・簡略化の条件・帯の高さ | 変更 |
| `presentation/deck-count-text.ts` | 「あと N 枚」の文言（純粋関数） | 新規 |
| `presentation/DeckCardRow.tsx` / `DeckBuilder.tsx` | 残り枚数・予告の欄・低い画面 | 変更 |
| `presentation/ExpeditionView.tsx` / `ExpeditionSummary.tsx` / `StartOverlay.tsx` | 枠・重ね表示・`inert`（獲得3択の枠は `ExpeditionView` の `OfferLayout`） | 変更 |
| `presentation/BoardInfoSlot.tsx` | `INSPECT_HINT_TEXT` から凡例を外す・能力表示の折り返し | 変更 |
| `presentation/InspectPanel.tsx` | 情報の列で折り返す | 変更 |
| `e2e/ashen-rampart/layout-helpers.ts` | 「画面の中にある」の3条件・開始の手順・計測 | 新規 |
| `e2e/ashen-rampart/layout-before.spec.ts` | 変更前の計測と撮影 | 新規 |
| `e2e/ashen-rampart/screen-layout.spec.ts` | 1280×720 の全時点・補助の寸法 | 新規 |
| `e2e/ashen-rampart/stripe-legend.spec.ts` / `stripe-photos.spec.ts` | 斜線の説明の行の収まり／(a)(b) と能力表示の撮影（Task 4b） | 新規 |
| `e2e/ashen-rampart/layout-stability.spec.ts` | 1280×720 へ移し、敵の能力表示を盤面のセルから開く | 変更 |
| `application/simulation/e2e-fixtures.manual.test.ts` | 6枚のシード・城下の台本を探す（手動で走らせる） | 新規 |
| `e2e/ashen-rampart/fixtures/*.json` | 見つけたシードと台本 | 新規 |

（`presentation/` と `application/` は `src/features/ashen-rampart/` の下）

---

### Task 1: 計測の補助と、変更前の計測・撮影の保全

**Files:**
- Create: `e2e/ashen-rampart/layout-helpers.ts`
- Create: `e2e/ashen-rampart/layout-before.spec.ts`
- Create: `e2e/ashen-rampart/layout-helpers.selftest.spec.ts`（補助の自己検査。Step 1 の末尾）
- Create（生成物）: `docs/superpowers/specs/2026-09-29-ashen-rampart-iteration7-screen-layout-before.json`
- Create（生成物）: `docs/superpowers/specs/2026-09-29-ashen-rampart-iteration7-screen-layout-before-board-{guard,reactor,trap,reactor-waiting}.png`

**Interfaces:**
- Produces:
  - `startExpedition(page: Page, options?: { seed?: string; preset?: string; deck?: Record<string, number>; scrollDeckToBottom?: boolean; installClock?: boolean }): Promise<void>`
  - `expectFullyVisible(page: Page, locator: Locator): Promise<void>`（設計書 §7.1 の3条件）
  - `expectEachFullyVisible(page: Page, locator: Locator): Promise<void>`（1つ以上あることも表明）
  - `boxOf(page: Page, selector: string): Promise<{ top: number; left: number; width: number; height: number; bottom: number }>`（画面座標）
  - `writeArtifact(name: string, data: unknown): void`（`ASHEN_LAYOUT_OUT` が指すディレクトリへ JSON を書く。未設定なら何もしない）
  - 定数 `NOTICE_STORAGE_KEY`・`WIDEST_HAND_SEED`

- [ ] **Step 1: 補助を書く**

```ts
// e2e/ashen-rampart/layout-helpers.ts
/**
 * E2E: 画面の寸法の検査の補助（反復7 画面の寸法・設計書 §7.1）
 *
 * 「画面の中にある」は3つの条件をすべて満たすこと:
 * 1. toBeInViewport({ ratio: 1 })（祖先のクリップも見る）
 * 2. 中身が切れていない（ブロックの箱は scroll ≤ client、文字は Range が
 *    いちばん近いクリップする祖先の箱に収まる。インライン要素は client が 0 なので箱では測らない）
 * 3. 覆われていない（中心の点の elementFromPoint が自身か子孫）
 */
import { expect, type Locator, type Page } from '@playwright/test';
import * as fs from 'fs';
import * as path from 'path';

export const NOTICE_STORAGE_KEY = 'game-notice-accepted:/ashen-rampart';
export const WIDEST_HAND_SEED = '748559145';
const CLOCK_START = new Date('2026-01-01T00:00:00Z');
/** 止める時刻はページの今の時刻からの差にする（固定の時刻だと goto が長引いたとき「過去へは進めない」で落ちる） */
const CLOCK_PAUSE_AFTER_MS = 1_000;
/** 1 tick（useAshenRampartGame の TICK_INTERVAL_MS） */
export const TICK_MS = 100;

/**
 * React の描画が追い付くのを待つ。page.clock は requestAnimationFrame も止めるので rAF では待てない
 * （計画の検証2回目で実測: 永久に解決しない）。React の scheduler と同じ MessageChannel で1巡待つ
 */
const settle = async (page: Page): Promise<void> => {
  await page.evaluate(
    () =>
      new Promise((resolve) => {
        const channel = new MessageChannel();
        channel.port1.onmessage = () => resolve(null);
        channel.port2.postMessage(null);
      })
  );
};

/** 時計を n tick 進め、描画が追い付くのを待つ（installClock のときだけ使う） */
export const advanceTicks = async (page: Page, ticks: number): Promise<void> => {
  await page.clock.runFor(ticks * TICK_MS);
  await settle(page);
  await settle(page);
};

/** 手札にその名前の札が来るまで、1秒ずつ時計を進める（最大 maxSeconds 秒） */
export const waitForCardInHand = async (page: Page, cardName: string, maxSeconds: number): Promise<boolean> => {
  const card = page.getByRole('group', { name: '手札' }).getByRole('button', { name: new RegExp(`${cardName} コスト`) });
  for (let second = 0; second <= maxSeconds; second += 1) {
    if ((await card.count()) > 0) return true;
    await advanceTicks(page, 10);
  }
  return false;
};

/**
 * 盤面の敵の種類をその位置で押す（敵のマーカーは role="img"・pointer-events: none で、
 * セルの子ではなく盤面の直下にある。中心を押すと下のセルに当たる）
 */
export const clickEnemyOnBoard = async (page: Page, enemyName: string): Promise<void> => {
  const marker = page.getByTestId('board-wrapper').getByRole('img', { name: new RegExp(enemyName) }).first();
  const box = await marker.boundingBox();
  if (!box) throw new Error(`盤面に${enemyName}がいない`);
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
};

export interface Box {
  top: number;
  left: number;
  width: number;
  height: number;
  bottom: number;
}

export interface StartOptions {
  seed?: string;
  /** プリセットの名前（例: '速攻型'）。deck と同時に指定しない */
  preset?: string;
  /** 札の名前 → 枚数。空のデッキから ＋ で組む */
  deck?: Record<string, number>;
  /** 開始の前にデッキ構成を一番下までスクロールする（設計書 §4.3・§7.1） */
  scrollDeckToBottom?: boolean;
  /** page.clock を入れる（時間を runFor で進める） */
  installClock?: boolean;
}

export const startExpedition = async (page: Page, options: StartOptions = {}): Promise<void> => {
  await page.addInitScript((noticeKey) => {
    localStorage.setItem(noticeKey, 'true');
    localStorage.removeItem('ashen-rampart:play-log-v7');
    localStorage.removeItem('ashen-rampart:briefing-seen-v1');
  }, NOTICE_STORAGE_KEY);
  // install だけでは時計は実時間で流れ続ける（計画の検証で実測）。描画を待ってから止め、runFor で進める。
  // goto の前に止めると画面が描画されない（検証2回目で実測）
  if (options.installClock) await page.clock.install({ time: CLOCK_START });
  await page.goto('/ashen-rampart', { waitUntil: 'domcontentloaded', timeout: 90_000 });
  if (options.installClock) {
    const now = await page.evaluate(() => Date.now());
    await page.clock.pauseAt(now + CLOCK_PAUSE_AFTER_MS);
  }
  const presetName = options.deck ? undefined : (options.preset ?? '速攻型');
  if (presetName) {
    const presetButton = page.getByRole('button', { name: new RegExp(`${presetName} を読み込む`) });
    await expect(presetButton).toBeVisible({ timeout: 30_000 });
    await presetButton.click();
  }
  for (const [name, count] of Object.entries(options.deck ?? {})) {
    for (let i = 0; i < count; i += 1) {
      await page.getByRole('button', { name: `${name} を1枚増やす` }).click();
    }
  }
  if (options.seed !== undefined) {
    await page.getByLabel('シード（空欄なら毎回ランダム）').fill(options.seed);
  }
  if (options.scrollDeckToBottom) {
    await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
  }
  await page.getByRole('button', { name: 'この構成で始める' }).click();
  await page.getByRole('button', { name: '開始' }).click();
  await expect(page.getByTestId('board-wrapper')).toBeVisible();
};

export const boxOf = async (page: Page, selector: string): Promise<Box> =>
  page.evaluate((sel) => {
    const el = document.querySelector(sel);
    if (!el) return { top: Number.NaN, left: Number.NaN, width: Number.NaN, height: Number.NaN, bottom: Number.NaN };
    const r = el.getBoundingClientRect();
    return { top: r.top, left: r.left, width: r.width, height: r.height, bottom: r.bottom };
  }, selector);

/** 条件2・3 を1要素について測る。問題があれば理由の文字列を返す（無ければ空配列） */
const problemsOf = async (locator: Locator): Promise<string[]> =>
  locator.evaluate((root) => {
    const problems: string[] = [];
    const TOLERANCE = 1;
    const isInline = (el: Element): boolean => {
      const display = getComputedStyle(el).display;
      return display === 'inline' || display === 'contents';
    };
    const clipsOf = (el: Element): Element | null => {
      let current = el.parentElement;
      while (current) {
        const style = getComputedStyle(current);
        if (style.overflowX !== 'visible' || style.overflowY !== 'visible') return current;
        current = current.parentElement;
      }
      return null;
    };
    // 実際に中身を切り取る箱（overflow が visible 以外）だけを測る。visible の箱で
    // scroll > client になるのは、はみ出しを許した飾り（魔力炉の CooldownBar の bottom:-3px など）で、
    // 切れていない（計画の検証で実測: 43/40）
    const elements = [root, ...Array.from(root.querySelectorAll('*'))];
    for (const el of elements) {
      if (isInline(el) || !(el instanceof HTMLElement)) continue;
      if (el.dataset.scrollAllowed === 'true') continue;
      // はみ出しを許した飾り（魔力炉の CooldownBar の bottom:-3px など）は data-overflow-decoration で外す。
      // 箱の検査を overflow で絞ると、button（overflow: visible）の中身のはみ出しを見逃す（検証2回目で実測）
      if (el.dataset.overflowDecoration === 'true') continue;
      if (el.closest('[data-overflow-decoration="true"]')) continue;
      if (el.scrollWidth > el.clientWidth + TOLERANCE) problems.push(`横に切れている: ${el.outerHTML.slice(0, 80)}`);
      if (el.scrollHeight > el.clientHeight + TOLERANCE) problems.push(`縦に切れている: ${el.outerHTML.slice(0, 80)}`);
    }
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      if (!node.textContent || node.textContent.trim() === '') continue;
      const parent = node.parentElement;
      if (!parent || getComputedStyle(parent).visibility === 'hidden') continue;
      const range = document.createRange();
      range.selectNodeContents(node);
      const text = range.getBoundingClientRect();
      if (text.width === 0) continue;
      // 文字は、いちばん近いクリップする祖先に加え、いちばん近いボタン（札など）の箱とも比べる。
      // 横並びではどの祖先もクリップしないので、祖先だけでは札の外へ折れた名前を見逃す
      const ownerBox = parent.closest('button, [role="group"] > *');
      if (ownerBox && ownerBox !== parent && root.contains(ownerBox)) {
        const o = ownerBox.getBoundingClientRect();
        const insideOwner =
          text.left >= o.left - TOLERANCE && text.right <= o.right + TOLERANCE &&
          text.top >= o.top - TOLERANCE && text.bottom <= o.bottom + TOLERANCE;
        if (!insideOwner) problems.push(`文字がボタン・枠の外にはみ出している: ${node.textContent.slice(0, 30)}`);
      }
      const clip = clipsOf(parent);
      if (!clip) continue;
      const c = clip.getBoundingClientRect();
      const inside =
        text.left >= c.left - TOLERANCE &&
        text.right <= c.right + TOLERANCE &&
        text.top >= c.top - TOLERANCE &&
        text.bottom <= c.bottom + TOLERANCE;
      if (!inside && !(clip instanceof HTMLElement && clip.dataset.scrollAllowed === 'true')) {
        problems.push(`文字が切れている: ${node.textContent.slice(0, 30)}`);
      }
    }
    const r = root.getBoundingClientRect();
    const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
    if (!hit || !(hit === root || root.contains(hit))) problems.push('中心の点が他の要素に覆われている');
    return problems;
  });

export const expectFullyVisible = async (page: Page, locator: Locator): Promise<void> => {
  await expect(locator).toBeInViewport({ ratio: 1 });
  expect(await problemsOf(locator)).toEqual([]);
};

export const expectEachFullyVisible = async (page: Page, locator: Locator): Promise<void> => {
  const count = await locator.count();
  expect(count).toBeGreaterThan(0);
  for (let i = 0; i < count; i += 1) {
    await expectFullyVisible(page, locator.nth(i));
  }
};

/** 押せるボタンを trial でクリックする。位置と 0px の測定をすべて終えた後に呼ぶ（設計書 §7.1 の3） */
export const expectClickable = async (locator: Locator): Promise<void> => {
  await locator.click({ trial: true, timeout: 2_000 });
};

export const writeArtifact = (name: string, data: unknown): void => {
  const dir = process.env.ASHEN_LAYOUT_OUT;
  if (!dir) return;
  fs.writeFileSync(path.join(dir, name), JSON.stringify(data, null, 2) + '\n');
};

export const screenshotPath = (name: string): string | undefined => {
  const dir = process.env.ASHEN_LAYOUT_OUT;
  return dir ? path.join(dir, name) : undefined;
};
```

`data-overflow-decoration="true"` は、わざとはみ出す飾り（魔力炉の `CooldownBar`）に製品のコードで付ける印。Task 7 で `HandArea.tsx` の `CooldownBar` に付ける。

**この補助そのものの検査（Step 1b）**: 補助が空虚でないことを先に確かめる。`e2e/ashen-rampart/layout-helpers.selftest.spec.ts` を作り、`page.setContent` で次の3つの小さな HTML を組んで `expectFullyVisible` を当てる:
1. 50px の格子の行に、縦に折れて 330px になる名前の入った `button`（`min-width: 0`）→ **赤になる**ことを `expect(...).rejects` で表明
2. 同じ `button` に `position:absolute; bottom:-3px` の子（`data-overflow-decoration="true"`）だけがはみ出す → **通る**
3. `overflow: hidden` の箱の中で右に切れた文字 → **赤になる**

`data-scroll-allowed="true"` は、枠の中のスクロールを許す要素（敵の欄・結果画面の本文）に製品のコードで付ける印。設計書 §7.1 の「例外」を表す（Task 8・Task 10 で付ける）。

（コントローラ）自己検査を走らせる: `CI=1 PLAYWRIGHT_BROWSERS_PATH=$PW npx playwright test e2e/ashen-rampart/layout-helpers.selftest.spec.ts --retries=0`。Expected: 3 passed（1 と 3 は「赤になる」ことの表明が通る）

- [ ] **Step 2: 変更前の計測の spec を書く**

```ts
// e2e/ashen-rampart/layout-before.spec.ts
/**
 * E2E: 変更前の画面の計測と撮影（画面の寸法の設計書 §1・§7.4）
 *
 * **変更前のビルド（05dca9f4 の main）でだけ走らせる。** 変更後は測る要素が無くなるので
 * ASHEN_LAYOUT_BEFORE=1 のときだけ動く。出力は ASHEN_LAYOUT_OUT のディレクトリへ書く。
 */
import { test, expect, type Page } from '@playwright/test';
import { advanceTicks, boxOf, screenshotPath, startExpedition, waitForCardInHand, WIDEST_HAND_SEED, writeArtifact } from './layout-helpers';

test.skip(!process.env.ASHEN_LAYOUT_BEFORE, '変更前のビルドでだけ走らせる');

const SELECTORS = {
  expeditionBar: '[role="status"][aria-label="遠征の進み具合"]',
  statusBar: '[data-testid="run-status-bar"]',
  board: '[data-testid="board-wrapper"]',
  boardInfo: '[data-testid="board-info-slot"]',
  legend: '[aria-label="敵の凡例"]',
  handCards: '[role="group"][aria-label="手札"]',
} as const;

const measureAll = async (page: Page) => {
  const entries = await Promise.all(
    Object.entries(SELECTORS).map(async ([key, selector]) => [key, await boxOf(page, selector)] as const)
  );
  const handBand = await page.evaluate(() => {
    const cards = document.querySelector('[role="group"][aria-label="手札"]');
    const band = cards?.parentElement;
    const r = band?.getBoundingClientRect();
    return r ? { top: r.top, height: r.height } : null;
  });
  const documentHeight = await page.evaluate(() => document.documentElement.scrollHeight);
  return { ...Object.fromEntries(entries), handBand, documentHeight };
};

test('変更前の戦闘画面を 1280×720・1024×720・1280×800 で測る', async ({ page }) => {
  const results: Record<string, unknown> = {};
  for (const viewport of [
    { width: 1280, height: 720 },
    { width: 1024, height: 720 },
    { width: 1280, height: 800 },
  ]) {
    await page.setViewportSize(viewport);
    await startExpedition(page, { seed: WIDEST_HAND_SEED });
    results[`${viewport.width}x${viewport.height}`] = await measureAll(page);
  }
  writeArtifact('2026-09-29-ashen-rampart-iteration7-screen-layout-before.json', {
    build: 'before（05dca9f4）',
    measuredAt: new Date().toISOString(),
    results,
  });
  expect(Object.keys(results)).toHaveLength(3);
});

test('変更前の盤面を札3種と魔力炉の配置待ちで撮る', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await startExpedition(page, {
    deck: { 弩砲: 3, 魔力炉: 3, 棘罠: 3, 石壁: 3 },
    seed: WIDEST_HAND_SEED,
    installClock: true,
  });
  const shoot = async (name: string): Promise<void> => {
    const file = screenshotPath(name);
    if (file) await page.getByTestId('board-wrapper').screenshot({ path: file });
  };
  const hand = page.getByRole('group', { name: '手札' });
  // 開始手札は3枚（INITIAL_HAND_SIZE）なので、目的の札が来るまで時計を進める
  const select = async (cardName: string): Promise<boolean> => {
    if (!(await waitForCardInHand(page, cardName, 60))) return false;
    await hand.getByRole('button', { name: new RegExp(`${cardName} コスト`) }).first().click();
    return true;
  };
  for (const [cardName, file] of [
    ['弩砲', 'guard'],
    ['魔力炉', 'reactor'],
    ['棘罠', 'trap'],
  ] as const) {
    if (await select(cardName)) {
      await shoot(`2026-09-29-ashen-rampart-iteration7-screen-layout-before-board-${file}.png`);
      await select(cardName); // 選択を外す
    }
  }
  // 魔力炉を1つ置いた直後にもう1枚の魔力炉を選ぶと、配置待ちの間の表示になる。
  // 2枚目は引くまで待つと配置待ちが明けうるので、手札に2枚そろってから置く
  const reactors = hand.getByRole('button', { name: /魔力炉 コスト/ });
  for (let second = 0; second < 90 && (await reactors.count()) < 2; second += 1) await advanceTicks(page, 10);
  if ((await reactors.count()) >= 2) {
    await reactors.first().click();
    await page.locator('[aria-label*="ここに置ける"]').first().click();
    await advanceTicks(page, 1);
    if (await select('魔力炉')) {
      await shoot('2026-09-29-ashen-rampart-iteration7-screen-layout-before-board-reactor-waiting.png');
    }
  }
});
```

注: 変更前のビルドにも `page.clock` は効く（ループは `setInterval` だけ）。60秒以内に目的の札が来ないシードなら、`1`〜`20` を順に試して4枚とも撮れるシードに書き直す。

- [ ] **Step 3: 変更前のビルドで走らせる**

```bash
cd /workspaces/claym/local/cline-playground-for-frontend
git worktree add ../ar-before 05dca9f4
cp e2e/ashen-rampart/layout-helpers.ts e2e/ashen-rampart/layout-before.spec.ts ../ar-before/e2e/ashen-rampart/
cd ../ar-before && npm ci && npm run build   # （コントローラ）
ASHEN_LAYOUT_BEFORE=1 ASHEN_LAYOUT_OUT=/workspaces/claym/local/cline-playground-for-frontend/docs/superpowers/specs \
  CI=1 PLAYWRIGHT_BROWSERS_PATH=$PW npx playwright test e2e/ashen-rampart/layout-before.spec.ts --retries=0
```

Expected: 2 passed。`docs/superpowers/specs/` に JSON 1つと PNG 4つができる。

（新規ファイルは worktree へコピーするだけで足りる。作業ツリーを退避しない）

- [ ] **Step 4: 設計書 §1 の値と比べる**

JSON の `1280x720` で、`statusBar.height` ≈ 133、`boardInfo.height` ≈ 60、`handBand.height` ≈ 145、`handBand.top` ≈ 990、`handCards.top` ≈ 1077 を確かめる。**どれかが 2px を超えてずれたら止めて報告する**（止まる分岐）。

- [ ] **Step 5: worktree を片付けてコミット**

```bash
cd /workspaces/claym/local/cline-playground-for-frontend
git worktree remove ../ar-before
git add e2e/ashen-rampart/layout-helpers.ts e2e/ashen-rampart/layout-helpers.selftest.spec.ts e2e/ashen-rampart/layout-before.spec.ts docs/superpowers/specs/2026-09-29-ashen-rampart-iteration7-screen-layout-before*
git ls-files docs/superpowers/specs | grep screen-layout-before
git commit -m "test(ashen-rampart): 画面の寸法の検査の補助と、変更前の計測・撮影を保全する"
```

Expected: `git ls-files` に JSON 1つと PNG 4つが出る。

---

### Task 2: 寸法とメディアクエリの定数

**Files:**
- Modify: `src/features/ashen-rampart/presentation/layout-constants.ts`
- Test: `src/features/ashen-rampart/presentation/layout-constants.test.ts`（新規）

**Interfaces:**
- Produces（すべて `layout-constants.ts` から export）:
  - `TOP_BAND_PX = 64`・`TOP_BAND_STACKED_PX = 88`
  - `HAND_CARD_ROW_PX = 50`・`HAND_BAND_FIXED_PX = 95`・`HAND_ROW_GAP_PX = 8`
  - `handBandPx(rows: number): number`（`HAND_BAND_FIXED_PX + rows * HAND_CARD_ROW_PX + (rows - 1) * HAND_ROW_GAP_PX`）
  - `HAND_BAND_PX = handBandPx(1)`（= 145）
  - `HAND_SLOT_COUNT = HAND_LIMIT + 1`
  - `STACKED_HAND_LAYOUT`: `{ narrow: { maxWidth: 480, columns: 2, rows: 3 }, wide: { columns: 3, rows: 2 } }`
  - `INFO_COLUMN_WIDTH = 'clamp(320px, 30vw, 480px)'`
  - `BOARD_COLUMNS = 9`・`BOARD_ROWS = 7`・`CELL_MAX_PX = 96`・`BOARD_MAX_PX = 864`・`BOARD_PADDING_PX = 12`
  - `MORE_BELOW_LINE_PX = 20`
  - `SIDE_BY_SIDE_MIN_WIDTH_PX = 1024`・`LOW_SCREEN_MIN_SIDE_BY_SIDE_HEIGHT_PX = 500`
  - `MEDIA_SIDE_BY_SIDE = '(min-width: 1024px) and (min-height: 500px) and (orientation: landscape)'`
  - `MEDIA_LOW = '(max-height: 499.98px)'`
  - `MEDIA_STACKED_NARROW_HAND = '(max-width: 480px)'`

- [ ] **Step 1: 失敗するテストを書く**

```ts
// layout-constants.test.ts
import {
  HAND_BAND_PX,
  HAND_SLOT_COUNT,
  MEDIA_LOW,
  MEDIA_SIDE_BY_SIDE,
  STACKED_HAND_LAYOUT,
  handBandPx,
} from './layout-constants';
import { HAND_LIMIT } from '../domain/cards/deck';

describe('画面の寸法の定数（画面の寸法の設計書 §3.2・§3.4）', () => {
  it('横並びの手札の帯は 145px（1行）', () => {
    expect(HAND_BAND_PX).toBe(145);
    expect(handBandPx(1)).toBe(145);
  });

  it('縦1列の手札の帯は段の数で決まり、枚数では変わらない', () => {
    expect(handBandPx(2)).toBe(145 + 50 + 8);
    expect(handBandPx(3)).toBe(145 + 2 * (50 + 8));
  });

  it('手札の枠は魔力炉が上限を超えて入る分まで数える（deck.ts の drawOne）', () => {
    expect(HAND_SLOT_COUNT).toBe(HAND_LIMIT + 1);
  });

  it('縦1列の手札の格子は6枚ぶんの枠を持つ', () => {
    const { narrow, wide } = STACKED_HAND_LAYOUT;
    expect(narrow.columns * narrow.rows).toBeGreaterThanOrEqual(HAND_SLOT_COUNT);
    expect(wide.columns * wide.rows).toBeGreaterThanOrEqual(HAND_SLOT_COUNT);
  });

  it('横並びと低い画面の条件は重ならず、隙間も無い（高さ 500 を境にする）', () => {
    expect(MEDIA_SIDE_BY_SIDE).toContain('min-height: 500px');
    expect(MEDIA_LOW).toContain('max-height: 499.98px');
  });
});
```

- [ ] **Step 2: 走らせて失敗を確かめる**

Run: `npx jest src/features/ashen-rampart/presentation/layout-constants.test.ts`
Expected: FAIL（`handBandPx` などが export されていない）

- [ ] **Step 3: 定数を足す**

`layout-constants.ts` の末尾に足す（既存の定数は消さない。`BOARD_INFO_*`・`HAND_NOTICE_*` は後の Task でも使う）:

```ts
import { HAND_LIMIT } from '../domain/cards/deck';

/**
 * 画面の寸法（反復7 画面の寸法・設計書 §3.2・§3.4）
 *
 * 段階2 の試遊で、手札が開始時点で画面の下の外（札の行の上端 1077px）にあった。
 * どの画面も表示領域の大きさを前提に組まれていなかった。基準は 1280×720。
 */
/** 横並びの上の帯（1行） */
export const TOP_BAND_PX = 64;
/** 縦1列の上の帯（2行 × 44px） */
export const TOP_BAND_STACKED_PX = 88;

/** 手札の札1段の高さ（1280・1024 の実測。Task 7 で縦1列の簡略化した札でも測り直す） */
export const HAND_CARD_ROW_PX = 50;
/** 手札の帯のうち札の段以外（余白16＋行間16＋資源の行22＋通知2行40＋線1） */
export const HAND_BAND_FIXED_PX = 95;
/** 札の段の間 */
export const HAND_ROW_GAP_PX = 8;
/** 札の段の数から手札の帯の高さを出す。帯の高さは枚数で変わらない（設計書 §3.4） */
export const handBandPx = (rows: number): number =>
  HAND_BAND_FIXED_PX + rows * HAND_CARD_ROW_PX + (rows - 1) * HAND_ROW_GAP_PX;
/** 横並びの手札の帯（札1段） */
export const HAND_BAND_PX = handBandPx(1);
/** 手札の枠の数。魔力炉は手札に魔力炉が無いとき上限を1枚超えて入る（deck.ts の drawOne） */
export const HAND_SLOT_COUNT = HAND_LIMIT + 1;
/** 縦1列の手札の格子（6枚ぶん。段の数を固定して帯の高さを決定的にする） */
export const STACKED_HAND_LAYOUT = {
  narrow: { maxWidth: 480, columns: 2, rows: 3 },
  wide: { columns: 3, rows: 2 },
} as const;

/** 情報の列の幅。固定幅にし、盤面側が残りを取る */
export const INFO_COLUMN_WIDTH = 'clamp(320px, 30vw, 480px)';
export const BOARD_COLUMNS = 9;
export const BOARD_ROWS = 7;
export const CELL_MAX_PX = 96;
export const BOARD_MAX_PX = CELL_MAX_PX * BOARD_COLUMNS;
/** 盤面の枠の上下左右の余白 */
export const BOARD_PADDING_PX = 12;
/** 敵の欄の下の「続きがあります」の1行（出し入れで高さが揺れないよう常に予約する） */
export const MORE_BELOW_LINE_PX = 20;

export const SIDE_BY_SIDE_MIN_WIDTH_PX = 1024;
export const LOW_SCREEN_MIN_SIDE_BY_SIDE_HEIGHT_PX = 500;
/** 横並び: 幅 1024px 以上・横長・高さ 500px 以上 */
export const MEDIA_SIDE_BY_SIDE = `(min-width: ${SIDE_BY_SIDE_MIN_WIDTH_PX}px) and (min-height: ${LOW_SCREEN_MIN_SIDE_BY_SIDE_HEIGHT_PX}px) and (orientation: landscape)`;
/**
 * 低い画面: 手札の帯を固定しない。上限を 499.98px にするのは、表示倍率で高さが
 * 499.5px のような端数になったとき、横並びにも低い画面にも入らない隙間を作らないため
 */
export const MEDIA_LOW = `(max-height: ${LOW_SCREEN_MIN_SIDE_BY_SIDE_HEIGHT_PX - 0.02}px)`;
/** 縦1列で手札を2列にする幅 */
export const MEDIA_STACKED_NARROW_HAND = `(max-width: ${STACKED_HAND_LAYOUT.narrow.maxWidth}px)`;
```

- [ ] **Step 4: 走らせて通ることを確かめる**

Run: `npx jest src/features/ashen-rampart/presentation/layout-constants.test.ts`
Expected: PASS（5件）。注: この Task の検査は定数の関係を守るだけで、画面の寸法そのものは Task 11〜13 の E2E で測る

- [ ] **Step 5: コミット**

```bash
git add src/features/ashen-rampart/presentation/layout-constants.ts src/features/ashen-rampart/presentation/layout-constants.test.ts
git commit -m "feat(ashen-rampart): 画面の寸法とメディアクエリの定数を1か所に置く"
```

---

### Task 3: 置けないセルに網目を重ねる

**Files:**
- Create: `src/features/ashen-rampart/presentation/placement-mask.ts`
- Test: `src/features/ashen-rampart/presentation/placement-mask.test.ts`
- Modify: `src/features/ashen-rampart/presentation/board-colors.ts`・`board-colors.test.ts`
- Modify: `src/features/ashen-rampart/presentation/BoardGrid.tsx`・`BoardGrid.test.tsx`
- Modify: `src/features/ashen-rampart/presentation/useAshenRampartGame.ts`・`useAshenRampartGame.test.ts`
- Modify: `src/features/ashen-rampart/presentation/StageView.tsx`（BoardGrid へ渡す値だけ）
- Modify: `src/features/ashen-rampart/presentation/StartOverlay.tsx`（1行目の文言）

**Interfaces:**
- Consumes: なし
- Produces:
  - `placementMaskOf(input: { map: StageMap; placeable: readonly CellPos[]; occupied: readonly CellPos[]; isPlacing: boolean; isWaiting: boolean }): { visiblePlaceable: readonly CellPos[]; blocked: readonly CellPos[] }`
  - `BOARD_COLORS.meshDot`・`MESH_DOT_OPACITY`・`BLOCKED_SHADE_OPACITY = 0.6`・`alphaHexOf(alpha: number): string`・`BLOCKED_SHADE_COLOR`（8桁の16進色）・`blockedShadeOver(background: string): string`（覆いを合成した地の色）
  - `BoardGrid` の新しい prop `blockedCells?: readonly CellPos[]`
  - フックの戻り値に `blockedCells: readonly CellPos[]` と `visiblePlaceableCells: readonly CellPos[]`（`placeableCells` は domain の値のまま残す）

- [ ] **Step 1: 純粋関数の失敗するテストを書く**

```ts
// placement-mask.test.ts
import { placementMaskOf } from './placement-mask';
import { PLAINS_MAP } from '../domain/board/stage-map';

const ALL = PLAINS_MAP.width * PLAINS_MAP.height;
const cell = (x: number, y: number) => ({ x, y });

describe('placementMaskOf（画面の寸法の設計書 §3.5）', () => {
  it('配置の要る札を選んでいないときは何も出さない', () => {
    const mask = placementMaskOf({ map: PLAINS_MAP, placeable: [cell(0, 0)], occupied: [], isPlacing: false, isWaiting: false });
    expect(mask).toEqual({ visiblePlaceable: [], blocked: [] });
  });

  it('置けないセル = 置けるセルの補集合から設置物のあるセルを除いたもの', () => {
    const placeable = [cell(0, 0), cell(1, 0)];
    const occupied = [cell(2, 0)];
    const mask = placementMaskOf({ map: PLAINS_MAP, placeable, occupied, isPlacing: true, isWaiting: false });
    expect(mask.visiblePlaceable).toEqual(placeable);
    expect(mask.blocked).toHaveLength(ALL - placeable.length - occupied.length);
    expect(mask.blocked).not.toContainEqual(cell(0, 0));
    expect(mask.blocked).not.toContainEqual(cell(2, 0));
    expect(mask.blocked).toContainEqual(cell(3, 0));
  });

  it('魔力炉の配置待ちの間は置けるセルを見せず、設置物の無いすべてのセルを置けないとする', () => {
    const mask = placementMaskOf({
      map: PLAINS_MAP,
      placeable: [cell(0, 0), cell(1, 0)],
      occupied: [cell(2, 0)],
      isPlacing: true,
      isWaiting: true,
    });
    expect(mask.visiblePlaceable).toEqual([]);
    expect(mask.blocked).toHaveLength(ALL - 1);
    expect(mask.blocked).not.toContainEqual(cell(2, 0));
  });
});
```

- [ ] **Step 2: 走らせて失敗を確かめる**

Run: `npx jest src/features/ashen-rampart/presentation/placement-mask.test.ts`
Expected: FAIL（モジュールが無い）

- [ ] **Step 3: 純粋関数を書く**

```ts
// placement-mask.ts
/**
 * 灰燼の城壁 - 置けないセルの計算（反復7 画面の寸法・設計書 §3.5）
 *
 * 段階2 の試遊で「置けないっぽい黒い表示のみなのに普通に置けたりする」と言われた。
 * 守り手は砦以外のどこにでも置けるので、置けるセルに印を付けると盤面のほぼ全部に付き、
 * 何も区別しない。**置けないセルに印を付けて沈める**（ユーザー承認）。
 *
 * 魔力炉の配置待ち（placeCooldown）は domain の placeableCells が見ない（step-tick.ts の
 * canPlaceAt）。placeableCells は較正のシミュレーションも使うので、ここで扱う。
 */
import type { CellPos, StageMap } from '../domain/board/stage-map';

export interface PlacementMaskInput {
  map: StageMap;
  /** domain の placeableCells の値 */
  placeable: readonly CellPos[];
  /** 設置物のあるセル（台座が「埋まっている」を示すので印を付けない） */
  occupied: readonly CellPos[];
  /** 配置の要る札を選んでいる間（一時停止中は false） */
  isPlacing: boolean;
  /** 選んでいる札が魔力炉で、配置待ちの間 */
  isWaiting: boolean;
}

export interface PlacementMask {
  /** 「ここに置ける」として見せるセル（読み上げとタッチの拡張の対象） */
  visiblePlaceable: readonly CellPos[];
  /** 網目を重ねるセル */
  blocked: readonly CellPos[];
}

const keyOf = (pos: CellPos): string => `${pos.x},${pos.y}`;

export const placementMaskOf = ({ map, placeable, occupied, isPlacing, isWaiting }: PlacementMaskInput): PlacementMask => {
  if (!isPlacing) return { visiblePlaceable: [], blocked: [] };
  const visiblePlaceable = isWaiting ? [] : placeable;
  const open = new Set(visiblePlaceable.map(keyOf));
  const taken = new Set(occupied.map(keyOf));
  const blocked: CellPos[] = [];
  for (let y = 0; y < map.height; y++) {
    for (let x = 0; x < map.width; x++) {
      const key = keyOf({ x, y });
      if (!open.has(key) && !taken.has(key)) blocked.push({ x, y });
    }
  }
  return { visiblePlaceable, blocked };
};
```

- [ ] **Step 4: 走らせて通ることを確かめる**

Run: `npx jest src/features/ashen-rampart/presentation/placement-mask.test.ts`
Expected: PASS（3件）

- [ ] **Step 5: 色の失敗するテストを書く**

`board-colors.test.ts` の `describe('盤面の色')` の中に足し、琥珀と暗い縁のテスト（`置けるセルの琥珀の縁取りは、内側の暗い縁に対して 3:1 以上`）を消す。import に `BLOCKED_SHADE_OPACITY, blockedShadeOver` を足す:

```ts
  describe('置けないセルの網目（画面の寸法の設計書 §3.5）', () => {
    const shadedGrounds = {
      道: blockedShadeOver(BOARD_COLORS.path),
      経路外: blockedShadeOver(BOARD_COLORS.slot),
      斜線の明るい部分: blockedShadeOver(BOARD_COLORS.rangeStripe),
    };

    it.each(Object.entries(shadedGrounds))('網目の点は、覆いを重ねた%sに対して 3:1 以上', (_name, ground) => {
      expect(contrastRatio(BOARD_COLORS.meshDot, ground)).toBeGreaterThanOrEqual(WCAG_NON_TEXT_CONTRAST_MIN);
    });

    it('覆いは暗い地の色を不透明度 0.6 で重ねたもの', () => {
      expect(BLOCKED_SHADE_OPACITY).toBe(0.6);
      expect(blockedShadeOver(BOARD_COLORS.path)).toBe(compositeOver(COLORS.dominant, BOARD_COLORS.path, 0.6));
    });

  });
```

- [ ] **Step 6: 走らせて失敗を確かめる**

Run: `npx jest src/features/ashen-rampart/presentation/board-colors.test.ts`
Expected: FAIL（`blockedShadeOver` が無い）

- [ ] **Step 7: 色を足し、琥珀の縁の定数を外す**

`board-colors.ts`:
- `BOARD_COLORS` から `placeableHalo` を消し、`meshDot: compositeOver(COLORS.secondary, COLORS.dominant, MESH_DOT_OPACITY)` を足す（`MESH_DOT_OPACITY = 0.75` を先に定義。コメント: 「置けないセルの網目の点。secondary を基にした灰色（承認）。覆いの上で 3:1 を保つ」）。`BOARD_COLORS` の `as const` はこの値で外れるので、型は `Record<…, string>` の形にしてよい
- `PLACEABLE_HALO_PX` を消す
- 次を足す:

```ts
import { compositeOver } from './contrast';

/** 置けないセルに重ねる暗い覆いの不透明度（補助の手がかり。主は網目の形） */
export const BLOCKED_SHADE_OPACITY = 0.6;

/** 覆いを重ねた後の地の色（コントラストの検査に使う） */
export const blockedShadeOver = (background: string): string =>
  compositeOver(COLORS.dominant, background, BLOCKED_SHADE_OPACITY);
```

ファイル冒頭のコメントの「『置ける』は琥珀の outline が担っているので」を「『置けない』は網目が担うので」に直す。

Run: `npx jest src/features/ashen-rampart/presentation/board-colors.test.ts`
Expected: PASS。**網目の点のどれかが 3:1 を下回ったら、`MESH_DOT_OPACITY` を上げる方向にだけ直す**（secondary を基にした灰色のまま。色相を変えない）。

- [ ] **Step 8: 盤面の失敗するテストを書く**

`BoardGrid.test.tsx` で:
- `PLACEABLE_HALO_PX` の import と、琥珀の `outline`・黒い縁を検査しているテストを探して（`grep -n "PLACEABLE_HALO_PX\|placeableHalo\|outline" BoardGrid.test.tsx`）、次の新しいテストに置き換える
- 読み上げの `設置可` を `経路外` に置き換える（`grep -n "設置可" -r src/features/ashen-rampart` で全部）

```tsx
describe('置けないセルの網目（画面の寸法の設計書 §3.5）', () => {
  const blocked = [{ x: 8, y: 3 }, { x: 0, y: 0 }];

  it('網目は blockedCells のセルにだけ付く', () => {
    render(<BoardGrid {...defaultProps} placeableCells={[{ x: 1, y: 1 }]} blockedCells={blocked} />);
    const marked = document.querySelectorAll('[data-blocked="true"]');
    expect(Array.from(marked).map((el) => el.getAttribute('data-testid')).sort()).toEqual(['cell-0-0', 'cell-8-3']);
  });

  it('網目のセルは「置けない」と読み上げられ、経路外のセルは「設置可」と読まれない', () => {
    render(<BoardGrid {...defaultProps} blockedCells={blocked} />);
    expect(screen.getByTestId('cell-8-3')).toHaveAccessibleName(/置けない/);
    expect(screen.getByTestId('cell-1-1')).toHaveAccessibleName(/経路外/);
    expect(screen.getByTestId('cell-1-1')).not.toHaveAccessibleName(/設置可/);
  });

  it('置けるセルに琥珀の縁取りと黒い縁が無い', () => {
    render(<BoardGrid {...defaultProps} placeableCells={[{ x: 1, y: 1 }]} blockedCells={blocked} />);
    const placeable = screen.getByTestId('cell-1-1');
    expect(appliedValueOf(placeable, 'outline') ?? 'none').toBe('none');
    expect(appliedValueOf(placeable, 'box-shadow') ?? 'none').toBe('none');
  });

  it('網目のセルは実際に網目の点の色と覆いを描く（子の印の実際の CSS）', () => {
    render(<BoardGrid {...defaultProps} blockedCells={blocked} />);
    const mesh = screen.getByTestId('cell-8-3').querySelector('[data-mark="blocked"]');
    expect(mesh).not.toBeNull();
    const css = appliedCssOf(mesh!);
    expect(css).toContain(BOARD_COLORS.meshDot);
    expect(css).toContain('radial-gradient');
    expect(css).toContain(BLOCKED_SHADE_COLOR);
  });

  it('置けるセルには網目の印が無い', () => {
    render(<BoardGrid {...defaultProps} placeableCells={[{ x: 1, y: 1 }]} blockedCells={blocked} />);
    expect(screen.getByTestId('cell-1-1').querySelector('[data-mark="blocked"]')).toBeNull();
  });

  it('blockedCells を渡さなければ網目は0個', () => {
    render(<BoardGrid {...defaultProps} />);
    expect(document.querySelectorAll('[data-blocked="true"]')).toHaveLength(0);
  });
});
```

（テストの import に `appliedCssOf` と `BLOCKED_SHADE_COLOR` を足す）

- [ ] **Step 9: 走らせて失敗を確かめる**

Run: `npx jest src/features/ashen-rampart/presentation/BoardGrid.test.tsx`
Expected: FAIL（`data-blocked` が無い・`経路外` が無い）

- [ ] **Step 10: 盤面を直す**

`BoardGrid.tsx`:
- import から `PLACEABLE_HALO_PX` を消し、`BLOCKED_SHADE_COLOR` を足す
- `Cell` の `outline`・`outline-offset`・`box-shadow` の3つを消す。`cursor` と `::after`（タッチの拡張）は残す
- 網目は子の `span` に描く（この計画の判断7）:

```ts
/**
 * 置けないセルの印（反復7 画面の寸法・設計書 §3.5）
 *
 * 暗い覆い（補助）と灰色の点の網目（主）を重ねる。点の大きさと間隔はセルの幅に比例させる
 * （25% ごとに1点）。覆いは背景色、点は背景画像にする（opacity で覆いを薄くすると点も薄くなる）
 */
const BlockedMesh = styled.span`
  position: absolute;
  inset: 0;
  pointer-events: none;
  background-color: ${BLOCKED_SHADE_COLOR};
  background-image: radial-gradient(circle, ${BOARD_COLORS.meshDot} 18%, transparent 20%);
  background-size: 25% 25%;
`;
```

`board-colors.ts` に `alphaHexOf = (alpha: number): string => Math.round(alpha * 255).toString(16).padStart(2, '0')` と `export const BLOCKED_SHADE_COLOR = COLORS.dominant + alphaHexOf(BLOCKED_SHADE_OPACITY)` を足す（8桁の16進色。styled-components はそのまま出す）
- `Props` に `blockedCells?: readonly CellPos[]` を足し、既定値 `[]`
- ラベルの `isPath ? '経路' : '設置可'` を `isPath ? '経路' : '経路外'` にし、`blocked ? '置けない' : ''` を `highlighted` の後に足す
- `<Cell … data-blocked={blocked ? 'true' : 'false'}>` の子の先頭に `{blocked && <BlockedMesh data-mark="blocked" aria-hidden="true" />}`（レーンの印・矢印より前に置き、印が網目の上に出るようにする。網目のセルに設置物は無いので `MAX_CELL_MARKS` の数に影響しない）
- ファイル冒頭のコメント「カード選択中は『置けるマスだけ』を琥珀でハイライトし」を「カード選択中は置けないマスに網目を重ねる（反復7 画面の寸法 §3.5）」に直す

Run: `npx jest src/features/ashen-rampart/presentation/BoardGrid.test.tsx`
Expected: PASS

- [ ] **Step 11: フックの失敗するテストを書く**

`useAshenRampartGame.test.ts` の「カードを選ぶと置けるマスだけが返る」の後に足す:

```ts
  describe('置けないセル（画面の寸法の設計書 §3.5）', () => {
    it('配置の要る札を選ぶと、置けないセルが返り、置けるセルとは重ならない', () => {
      const { result } = renderHook(() => useAshenRampartGame({ cards: swiftCards(), seed: 1 }));
      const index = result.current.state.deck.hand.findIndex((id) => placementKindOf(getCardDefinition(id)) !== 'none');
      act(() => result.current.selectCard(index));
      const open = new Set(result.current.visiblePlaceableCells.map((c) => `${c.x},${c.y}`));
      expect(result.current.blockedCells.length).toBeGreaterThan(0);
      expect(result.current.blockedCells.some((c) => open.has(`${c.x},${c.y}`))).toBe(false);
    });

    it('札を選んでいないときは置けないセルが0個', () => {
      const { result } = renderHook(() => useAshenRampartGame({ cards: swiftCards(), seed: 1 }));
      expect(result.current.blockedCells).toEqual([]);
    });

    it('魔力炉の配置待ちの間は、置けるセルを見せず、斜線は配置待ちの前と同じ', () => {
      // 手札に魔力炉2枚を直接入れた状態から始める（魔力炉は同名3枚までなので、
      // 12枚の魔力炉のデッキは validateDeck で落ちる。計画の検証 C4）。
      // 城下（prov-t3-a）の台本には射程持ちの敵がいるので、斜線は空にならない
      const castleTown = PROVISIONAL_STAGES.find((stage) => stage.id === 'prov-t3-a')!;
      const initialState = createCombatState(
        { drawPile: ['ballista', 'ballista'], hand: ['reactor', 'reactor', 'ballista'], graveyard: [] },
        castleTown.waves
      );
      const { result } = renderHook(() =>
        useAshenRampartGame({ cards: swiftCards(), seed: 1, map: PLAINS_MAP, initialState })
      );
      const reactorIndex = () => result.current.state.deck.hand.findIndex((id) => id === 'reactor');
      act(() => result.current.selectCard(reactorIndex()));
      const threatBefore = result.current.threatenedCells;
      expect(threatBefore.length).toBeGreaterThan(0);
      const first = result.current.visiblePlaceableCells[0];
      expect(first).toBeDefined();
      act(() => result.current.clickCell(first!));
      act(() => {
        jest.advanceTimersByTime(TICK_INTERVAL_MS);
      });
      expect(result.current.state.placeCooldown).toBeGreaterThan(0);
      act(() => result.current.selectCard(reactorIndex()));
      expect(result.current.visiblePlaceableCells).toEqual([]);
      expect(result.current.blockedCells).toHaveLength(PLAINS_MAP.width * PLAINS_MAP.height - 1);
      expect(result.current.threatenedCells).toEqual(threatBefore);
    });
  });
```

注:
- import に `PROVISIONAL_STAGES`（`../domain/expedition/stage-pool`）と `createCombatState`（`../domain/combat/combat-state`）を足す
- `initialState` から始めたとき、カウントダウン（`COUNTDOWN_TICKS`）の間に配置が反映されるかを先に確かめる（`grep -n "COUNTDOWN_TICKS" src/features/ashen-rampart/domain/combat/step-tick.ts`）。反映されなければ `clickCell` の前に `jest.advanceTimersByTime(TICK_INTERVAL_MS * COUNTDOWN_TICKS)` を入れる
- 一時停止中に0個になることは、`togglePause` が選択を消す（`useAshenRampartGame.ts:629`）ので、フックのテストでは実装の分岐を測れない。純粋関数のテスト（`isPlacing: false`）で測る

- [ ] **Step 12: 走らせて失敗を確かめる**

Run: `npx jest src/features/ashen-rampart/presentation/useAshenRampartGame.test.ts -t "置けないセル"`
Expected: FAIL（`blockedCells` が undefined）

- [ ] **Step 13: フックを直す**

`useAshenRampartGame.ts` の `placeableCells` の計算（421〜430行）の後、`threatenedCells` の計算を次に置き換える:

```ts
  // 配置の要る札を選んでいる間（反復7 画面の寸法 §3.5）。斜線と網目の条件をここに揃える
  // getCardDefinition は未知の id で例外を投げる（card-pool.ts）ので、手札に無い添字は先に外す
  const selectedCardId = selectedIndex === null || isPaused ? undefined : state.deck.hand[selectedIndex];
  const selectedCard = selectedCardId === undefined ? undefined : getCardDefinition(selectedCardId);
  const isPlacing = selectedCard !== undefined && placementKindOf(selectedCard) !== 'none';
  // 魔力炉の配置待ちは domain の placeableCells が見ない（step-tick.ts の canPlaceAt）。
  // placeableCells は較正のシミュレーションも使うので、見せ方だけをここで変える
  const isWaiting = isPlacing && selectedCard.type === 'reactor' && state.placeCooldown > 0;
  const mask = placementMaskOf({
    map,
    placeable: placeableCells,
    occupied: buildPlates(state, map).map((plate) => plate.pos),
    isPlacing,
    isWaiting,
  });

  const reachCells = useMemo(() => enemyReachCells(map, state.waves), [map, state.waves]);
  // 斜線は「配置の要る札を選んでいる間」に出す。置けるセルの有無に結び付けると、
  // 魔力炉の配置待ちの間に斜線が消える（第4版の検証 I5）
  const threatenedCells: readonly CellPos[] = isPlacing ? reachCells : [];
```

戻り値に `visiblePlaceableCells: mask.visiblePlaceable` と `blockedCells: mask.blocked` を足す。import に `placementMaskOf` を足す。

`StageView.tsx` の `BoardGrid` に `placeableCells={game.visiblePlaceableCells}` と `blockedCells={game.blockedCells}` を渡す。

- [ ] **Step 14: 走らせて通ることを確かめる**

Run: `npx jest src/features/ashen-rampart/presentation/useAshenRampartGame.test.ts -t "置けないセル|置けるマス|一時停止中は配置できない"` と `npx jest src/features/ashen-rampart/presentation/BoardGrid.test.tsx src/features/ashen-rampart/presentation/StageView.test.tsx`
Expected: PASS（`useAshenRampartGame.test.ts` の全体はコントローラが Task 10 Step 5 でまとめて走らせる）

- [ ] **Step 15: 開始説明の文言**

`StartOverlay.test.tsx`（無ければ `AshenRampartGame.test.tsx` の開始説明のテスト）に足す:

```tsx
it('開始説明は置けない場所の網目を説明し、琥珀色に触れない', () => {
  render(<StartOverlay preview="北 雑兵2" onStart={jest.fn()} />);
  expect(screen.getByText(/置けない場所は点の網目で暗くなります/)).toBeInTheDocument();
  expect(screen.queryByText(/琥珀色/)).toBeNull();
});
```

Run して FAIL を確かめ、`StartOverlay.tsx` の1つ目の `<li>` を「カードを選んで盤面に置きます。置けない場所は点の網目で暗くなります」に直し、PASS を確かめる。

- [ ] **Step 16: コミット**

```bash
git add src/features/ashen-rampart/presentation/
git commit -m "feat(ashen-rampart): 置けないセルに網目を重ね、魔力炉の配置待ちも置けないと示す"
```

---

### Task 4: 網目の撮影と本人の確認（止まる分岐）

**Files:**
- Create: `e2e/ashen-rampart/mesh-photos.spec.ts`
- Create（生成物）: `docs/superpowers/specs/2026-09-29-ashen-rampart-iteration7-screen-layout-mesh-{guard,trap,reactor-with-grunt,reactor-with-swarm}.png`

- [ ] **Step 1: 撮影の spec を書く**

```ts
// e2e/ashen-rampart/mesh-photos.spec.ts
/**
 * E2E: 置けないセルの網目の撮影（画面の寸法の設計書 §3.5・§7.3 の1）
 *
 * 本人に見せる画像を作るだけで、表明は撮れたことだけ。ASHEN_LAYOUT_OUT が要る。
 * 灰色の敵と網目の見分けを見るため、魔力炉を選択中で経路に雑兵がいる盤面と、
 * 群れがいる盤面を別々に撮る（無配置では雑兵は tick 約200 で砦に届き、群れは tick 350 から。同時にはいない）。
 */
import { test, expect } from '@playwright/test';
import { advanceTicks, screenshotPath, startExpedition, waitForCardInHand } from './layout-helpers';

test.skip(!process.env.ASHEN_LAYOUT_OUT, '撮影の出力先が要る');

/** 層1 で涸れ沢（prov-t1-b。1波目 雑兵・2波目 群れ）を引くシード。下の注の手順で探して書く */
const DRY_CREEK_SEED = 'ここに探したシードを書く';

test('網目を札3種と、灰色の敵（雑兵・群れ）が経路にいる魔力炉で撮る', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await startExpedition(page, { deck: { 弩砲: 3, 魔力炉: 3, 棘罠: 3, 石壁: 3 }, seed: DRY_CREEK_SEED, installClock: true });
  await expect(page.getByRole('status', { name: '遠征の進み具合' })).toContainText('涸れ沢');
  const hand = page.getByRole('group', { name: '手札' });
  const board = page.getByTestId('board-wrapper');
  const shots: string[] = [];
  const shoot = async (file: string): Promise<void> => {
    const target = screenshotPath(`2026-09-29-ashen-rampart-iteration7-screen-layout-mesh-${file}.png`);
    if (!target) return;
    await board.screenshot({ path: target });
    shots.push(file);
  };
  const toggle = async (cardName: string): Promise<boolean> => {
    if (!(await waitForCardInHand(page, cardName, 30))) return false;
    await hand.getByRole('button', { name: new RegExp(`${cardName} コスト`) }).first().click();
    return true;
  };
  for (const [cardName, file] of [['弩砲', 'guard'], ['棘罠', 'trap']] as const) {
    if (await toggle(cardName)) {
      await shoot(file);
      await toggle(cardName);
    }
  }
  // 雑兵が経路にいる時点（北レーン・tick 60〜180）
  await advanceTicks(page, 100);
  await expect(board.getByRole('img', { name: /雑兵/ }).first()).toBeVisible();
  if (await toggle('魔力炉')) {
    await shoot('reactor-with-grunt');
    await toggle('魔力炉');
  }
  // 群れが経路にいる時点（2波目 tick 350〜）
  await advanceTicks(page, 280);
  await expect(board.getByRole('img', { name: /群れ/ }).first()).toBeVisible();
  if (await toggle('魔力炉')) await shoot('reactor-with-swarm');
  expect(shots).toEqual(expect.arrayContaining(['reactor-with-grunt', 'reactor-with-swarm']));
});
```

注:
- `DRY_CREEK_SEED` は、構築画面でシードを入れて開始し、遠征の帯のステージ名が「涸れ沢（暫定）」になるものを `1`〜`50` から探して定数に書く（`stage-draw.ts` の抽選は層ごとに1回なので、層1 のステージはシードで決まる。`drawStages` を node で回して探してもよい）。定数を書き換えずに走らせると、上の `toContainText('涸れ沢')` で赤になる
- 敵のマーカーは `role="img"`・`aria-label` が敵の名前（`EnemyMarker.tsx`）。`data-testid` は無い
- `waitForCardInHand` も時計を進めるので、雑兵と群れの時点が合わなければ、各 `advanceTicks` の前に `toggle` で待った tick を差し引く（手札が来るまでの待ちは最大30秒＝300 tick なので、その場合は先に魔力炉を手札にそろえてから時点を合わせる）
- ファイル名は `mesh-reactor-on-path` を `mesh-reactor-with-grunt` と `mesh-reactor-with-swarm` の2枚に分けた。設計書 §7.4 の表は Task 14 で書き換える

- [ ] **Step 2: 撮る**

（コントローラ）

```bash
npm run build
ASHEN_LAYOUT_OUT=$(pwd)/docs/superpowers/specs CI=1 PLAYWRIGHT_BROWSERS_PATH=$PW npx playwright test e2e/ashen-rampart/mesh-photos.spec.ts --retries=0
git add e2e/ashen-rampart/mesh-photos.spec.ts docs/superpowers/specs/*screen-layout-mesh-*
git ls-files docs/superpowers/specs | grep screen-layout-mesh
git commit -m "test(ashen-rampart): 置けないセルの網目を撮って保全する"
```

- [ ] **Step 3: 本人に見せる（コントローラが行う。止まる分岐）**

順番を守る（設計書 §7.3 の1。先に新しい画像を見せると記憶が上書きされる）:
1. Task 1 の `before-board-guard.png` と `before-board-reactor-waiting.png` を見せ、「以前『置けないっぽい黒い表示』と言っていたのは、この画像のどこですか」と開いた形で聞く。答えを本人の言葉のまま設計書 §3.5 に追記する
2. `mesh-guard.png`・`mesh-trap.png`・`mesh-reactor-with-grunt.png`・`mesh-reactor-with-swarm.png` を見せ、「置けない場所と置ける場所は見分けられますか。灰色の敵と網目は区別できますか」と聞く
3. **見分けられない・区別できないと言われたら止める。** 網目の色か形を変える案（例: 点を明るい灰に・点を斜めの格子に）を2〜3個持って行き、選んでもらう。私の判断で変えない

Expected: 本人が「見分けられる」と答えたことを設計書に記録してコミット（`docs(ashen-rampart): 網目の見え方を本人に確かめた記録を残す`）してから Task 5 に進む。

---

### Task 4b: 赤い斜線を守り手の選択中だけにし、薄くして説明の行を出す（設計書 §3.5.1）

> 2026-12-03 追加。設計書 §3.5.1 の「決まったこと」（本人「お勧めで」）と「私の具体化（未確認）」を実装する。私の具体化は Step 8 で撮った画像を Step 9 で本人に見てもらう（§7.3 の 1b）。
>
> 2026-12-03 に2人の検証者（技術・数値／整合・手続き）で検証した（Critical 1・Important 12・Minor 11。重複を含む）。下はそれを反映した版。

**Files:**
- Modify: `src/features/ashen-rampart/presentation/board-colors.ts`（斜線の不透明度・寸法の定数、見本の幅）
- Modify: `src/features/ashen-rampart/presentation/useAshenRampartGame.ts`（斜線を守り手の選択中だけに・`inspectedPlateInReach`）
- Create: `src/features/ashen-rampart/presentation/enemy-reach-chip.ts`（置いた札が「敵の射程内」か。純粋関数）
- Modify: `src/features/ashen-rampart/presentation/BoardInfoSlot.tsx`（説明の行）
- Modify: `src/features/ashen-rampart/presentation/InspectPanel.tsx`（「敵の射程内」のチップ）
- Modify: `src/features/ashen-rampart/presentation/StageView.tsx`（配線）
- Modify: `src/features/ashen-rampart/presentation/EnemyLegend.tsx`（射程の注記の文言。下の判断）
- Test: `board-colors.test.ts`・`enemy-reach-chip.test.ts`（新規）・`BoardInfoSlot.test.tsx`・`InspectPanel.test.tsx`・`useAshenRampartGame.threat.test.ts`・**`useAshenRampartGame.test.ts`（魔力炉の配置待ちの既存テスト。重いので `-t` で絞る）**・`StageView.test.tsx`・`BoardGrid.test.tsx`・`EnemyLegend.test.tsx`
- Create: `e2e/ashen-rampart/stripe-legend.spec.ts`・`e2e/ashen-rampart/stripe-photos.spec.ts`
- Create（生成物）: `docs/superpowers/specs/2026-09-29-ashen-rampart-iteration7-screen-layout-stripe-{guard-a,guard-b,inspect}.png`

**この Task で下した判断**（設計書に無い具体化）:
- 「守り手」は `placementKindOf(card) === 'unit'`（`type: 'tower'`。石壁・支援塔も含む。射程攻撃の的 `units` と同じ集合）
- 「薄く」(a) は `BOARD_COLORS.rangeStripe` を **`compositeOver(COLORS.dangerText, BOARD_COLORS.slot, 0.7)` の不透明な色**にする（`opacity` は見本も地も暗くするので使わない。合成した色なら既存の 3:1 の検査がそのまま「見えている色」を測る）。地は経路外の `slot` のみ（斜線は経路外にしか出ない）
- (b) は製品に入れない。撮影のときだけ定数を一時的に書き換えてビルドし、撮ったら `git checkout` で戻す（製品のコードにテスト用の入口を足さない）
- 長い文と短い文の切り替えは **CSS のコンテナクエリ**（説明の行を包む要素に `container-type: inline-size`）。両方の `span` を描き、幅で片方を `display: none` にする。jsdom はコンテナクエリを評価しないので、切り替えの正しさは E2E で測る
- 「敵の射程内」は**選択と無関係**の `reachCells` から判定し、フックが `inspectedPlateInReach: boolean` を返す（設計書 §3.5.1）
- **決まったこと1 の帰結として変わるもの**（設計書 §3.5.1 の具体化は「変えない」としていたが、そのままでは事実と違う／動作が変わる）:
  - 凡例の注記「札を選ぶと、射程の届く場所に斜線が出ます」（`EnemyLegend.tsx:125`）を**「守り手の札を選ぶと、射程の届く場所に斜線が出ます」**に直す（魔力炉・罠・燠火では出なくなるので事実に合わせる最小の変更）。**私の具体化（未確認）**として Step 9 で本人に見せる。Task 5 の `RANGE_NOTE` も同じ文言にする
  - 盤面のセルの読み上げ「敵の射程内」（`BoardGrid.tsx` は `threatenedCells` から作る）は、守り手以外の札の選択中は読まれなくなる。文言は変えない。斜線と読み上げを揃えた結果で、検査は足さない
  - 魔力炉の配置待ちの間に斜線が出たまま、という設計書 §3.5 の具体化と検査（「射程の斜線は配置待ちの前と同じセルに出ている」）は、決まったこと1 で置き換わる。設計書 §3.5 に注記する（Step 6 のコミットに含める）
- 説明の行の見本は**幅 `STRIPE_SWATCH_WIDTH_PX` × 行の高さ `INSPECT_ROW_HEIGHT_PX`**（設計書 §3.5.1 のとおり）
- `data-testid="stripe-legend"` は**内側の `StripeLegendLine`（`overflow: hidden` を持つ要素）**に付ける。外側に付けると、内側が切り取るので外側の `scrollWidth <= clientWidth` が常に真になる。外側の `StripeLegendBox` は `data-testid="stripe-legend-box"`（コンテナクエリが見る幅）

- [ ] **Step 1: 失敗するテストを書く（board-colors）**

`board-colors.test.ts` に足す:

```ts
import { RANGE_STRIPE_OPACITY, RANGE_STRIPE_WIDTH_PX, RANGE_STRIPE_PERIOD_PX, RANGE_STRIPE_ANGLE_DEG, STRIPE_SWATCH_WIDTH_PX } from './board-colors';

describe('斜線を薄くする（画面の寸法の設計書 §3.5.1 未決2 (a)）', () => {
  it('斜線の色は dangerText を経路外の地に不透明度 0.7 で重ねた色', () => {
    expect(RANGE_STRIPE_OPACITY).toBe(0.7);
    expect(BOARD_COLORS.rangeStripe).toBe(compositeOver(COLORS.dangerText, BOARD_COLORS.slot, 0.7));
  });

  it('cellBackgroundOf の斜線は定数から組んだ文字列と完全一致する', () => {
    expect(cellBackgroundOf({ isPath: false, isThreatened: true })).toBe(
      `repeating-linear-gradient(${RANGE_STRIPE_ANGLE_DEG}deg, ` +
        `${BOARD_COLORS.rangeStripe} 0 ${RANGE_STRIPE_WIDTH_PX}px, ` +
        `transparent ${RANGE_STRIPE_WIDTH_PX}px ${RANGE_STRIPE_PERIOD_PX}px), ${BOARD_COLORS.slot}`
    );
  });

  it('説明の行の見本は周期の2倍以上の幅（線が2本以上見える）', () => {
    expect(STRIPE_SWATCH_WIDTH_PX).toBeGreaterThanOrEqual(RANGE_STRIPE_PERIOD_PX * 2);
  });
});
```

既存の「射程の斜線は経路外に対して 3:1 以上」と網目の `斜線の明るい部分` は、`rangeStripe` が合成後の色になるので**そのまま「見えている色」の検査になる**（直さない）。比は 3.50:1 の見込み（設計書 §3.5.1 I1）。

Run（サブエージェント）: `npx jest src/features/ashen-rampart/presentation/board-colors.test.ts` → 新しい3件が赤（import の未定義・色の不一致）

- [ ] **Step 2: board-colors を実装する**

```ts
/**
 * 射程の斜線の不透明度（画面の寸法の設計書 §3.5.1 の (a)。2026-12-03「お勧めで」で (a) を既定にした。
 * (b) 線 1px・周期 12px と並べて §7.3 の 1b で本人が選ぶ）
 *
 * 選択中に一番目立つ斜線が「置ける印」に読まれていた（§3.5）ので、脇役に下げる。
 * opacity ではなく経路外の地に合成した不透明な色にする（見本と盤面で同じ値を使い、3:1 の検査が見えている色を測る）。
 * 0.7 で経路外に対して約 3.50:1。約 0.62 未満で 3:1 を割る。
 */
export const RANGE_STRIPE_OPACITY = 0.7;
export const RANGE_STRIPE_ANGLE_DEG = 135;
export const RANGE_STRIPE_WIDTH_PX = 2;
export const RANGE_STRIPE_PERIOD_PX = 8;
/** 説明の行の先頭の見本の幅。周期の3倍（線が3本見える。12px 四方では1本しか見えない） */
export const STRIPE_SWATCH_WIDTH_PX = RANGE_STRIPE_PERIOD_PX * 3;
```

`BOARD_COLORS` の `slot` を先に定数 `SLOT_COLOR` に出し、`rangeStripe: compositeOver(COLORS.dangerText, SLOT_COLOR, RANGE_STRIPE_OPACITY)` にする（コメントに合成した理由）。既存の `const RANGE_STRIPE_*` 3つは上の export に置き換える。`cellBackgroundOf` の本体は変えない。

Run: 同上 → 緑。`npx jest src/features/ashen-rampart/presentation/BoardGrid.test.tsx` も緑（`toContain(BOARD_COLORS.rangeStripe)` は新しい値を見る）

- [ ] **Step 3: 失敗するテストを書く（フック・純粋関数）**

`useAshenRampartGame.threat.test.ts` の1件目と2件目（一時停止）は「置ける札」を `!== 'none'` で探しており、魔力炉・罠・燠火に当たりうる（当たると2件目は一時停止の前から `[]` で空虚になる）。**両方とも守り手（`=== 'unit'`）を探すように直し**、2件目は一時停止の前に `length > 0` を表明する。ファイル冒頭のコメント「カード選択中（置けるセルがある間）」を「守り手の札を選んでいる間」に直す。

**既存のテストの書き換え（検証 C1）**: `useAshenRampartGame.test.ts:213-240`「魔力炉の配置待ちの間は、置けるセルを見せず、斜線は配置待ちの前と同じ」は魔力炉の選択中に `threatenedCells.length > 0` を表明しているので、この変更で赤になる。名前を「魔力炉の配置待ちの間は置けるセルを見せない。斜線は魔力炉の選択中は配置待ちの前も後も出ない」にし、`threatBefore.length > 0` と `toEqual(threatBefore)` を `toEqual([])` に置き換える。空虚にしないため、**同じテストの最後で、配置待ちのまま弩砲を選ぶと `threatenedCells.length > 0`**（配置待ちでも守り手なら斜線が出る）を表明する。走らせるときは `-t "魔力炉の配置待ち"` で絞る。

状態の作り方は `useAshenRampartGame.test.ts:216-224` と `StageView.test.tsx:182-188` に倣う: `createCombatState({ drawPile: [...], hand: [...], graveyard: [] }, waves)` を `initialState` で渡す。札の id は `ballista`・`stone-wall`・`reactor`・`spike-trap`・`snare-net`・`ember-blast`（`card-pool.ts`）。

次を足す:

```ts
it('魔力炉・罠・燠火を選んでいる間は斜線を出さない（射程攻撃を受けるのは守り手だけ。§3.5.1 未決1）', () => {
  // 涸れ沢（prov-t1-b）の台本で手札 ['reactor', 'spike-trap', 'ember-blast', 'ballista'] の状態を作る
  // （ember-blast が手札上限で入らなければ別のテストに分ける）。
  // reactor・spike-trap・ember-blast をそれぞれ selectCard → threatenedCells が [] → もう一度押して外す。
  // 空虚にしないため、同じ状態で ballista を選ぶと threatenedCells.length > 0 も同じテストで表明する
});

it('inspectedPlateInReach: 射程内の経路外に置いた守り手を、札を選ばずに開くと true', () => {
  // enemyReachCells(PLAINS_MAP, waves) の先頭（全暫定ステージで (0,1)）に弩砲を置いた状態
  // （units に足す。UnitPlate の作り方は buildPlates が読む CombatState の形に倣う）を initialState で作り、
  // 札を選ばずに interactCell(その座標) → true。
  // 札を選んで外すと selectCard が能力表示を閉じる（setInspectedKey(null)）ので、その後は
  // **同じセルをもう一度 interactCell してから** true を表明する（選択の有無で値が変わらないこと）
});

it('inspectedPlateInReach: 射程外の経路外に置いた守り手を開くと false', () => { /* reachCells に入らない経路外セル */ });
it('inspectedPlateInReach: 射程内のセルに置いた魔力炉を開くと false', () => { /* reactors に足す */ });
it('inspectedPlateInReach: 能力表示を開いていなければ false', () => { /* … */ });
```

`enemy-reach-chip.test.ts`（新規）:

```ts
import { isPlateInEnemyReach } from './enemy-reach-chip';
// 座標を作って確かめる（罠・燠火は経路にしか置けないので、統合の検査では空虚になる）
it('守り手のセルが reachCells に入れば true', …);
it('守り手のセルが reachCells に入らなければ false', …);
it('魔力炉は同じ座標でも false（射程攻撃を受けない）', …);
it('罠・燠火は同じ座標でも false', …);
```

`PlateModel` は `board-plates.ts` の生成関数（`buildPlates` か内部の組み立て）に倣って作る。cardId は `card-pool.ts` の守り手・魔力炉・罠・燠火の実在の id を使う。

Run: `npx jest src/features/ashen-rampart/presentation/useAshenRampartGame.threat.test.ts src/features/ashen-rampart/presentation/enemy-reach-chip.test.ts` と `npx jest src/features/ashen-rampart/presentation/useAshenRampartGame.test.ts -t "魔力炉の配置待ち"` → 赤

- [ ] **Step 4: フックと純粋関数を実装する**

```ts
// enemy-reach-chip.ts
/**
 * 置いた札が「敵の射程内」か（画面の寸法の設計書 §3.5.1 の A の一部）
 *
 * 射程攻撃を受けるのは守り手（units）だけ（step-tick.ts・blocking.ts）。魔力炉・罠・燠火は HP を持たないので付けない。
 * reachCells は経路外だけ（enemy-reach.ts）なので、経路の上の守り手には付かない（斜線と範囲を揃えた割り切り）。
 * reachCells は台本全体から求めた集合なので、射程持ちが倒れた後も出続ける（「このステージで届く場所」の意味）。
 */
export const isPlateInEnemyReach = (plate: PlateModel, reachCells: readonly CellPos[]): boolean =>
  placementKindOf(getCardDefinition(plate.cardId)) === 'unit' &&
  reachCells.some((cell) => cell.x === plate.pos.x && cell.y === plate.pos.y);
```

`useAshenRampartGame.ts`:
- `const isGuardPlacing = isPlacing && placementKindOf(selectedCard) === 'unit';` を足し、`threatenedCells` を `isGuardPlacing ? reachCells : []` にする。コメントの「斜線は配置の要る札を選んでいる間…魔力炉の配置待ちの間に斜線が消える（第4版の検証 I5）」を「守り手を選んでいる間（§3.5.1 決まったこと1。射程攻撃を受けるのは守り手だけ）。置けるセルの有無には結び付けない（配置待ちの間に守り手を選んでも出る）」に直す。**網目の `isPlacing` は変えない**
- 返り値に `inspectedPlateInReach: inspectedPlate !== undefined && isPlateInEnemyReach(inspectedPlate, reachCells)` を足す（`reachCells` を使う。`threatenedCells` に配線すると選択を外したときに消える）

`EnemyLegend.tsx:125` の注記を「射程を持つ敵は、経路の脇に置いた守り手も削ります。守り手の札を選ぶと、射程の届く場所に斜線が出ます。」に直し、`EnemyLegend.test.tsx:104` の正規表現を `/守り手の札を選ぶと、射程の届く場所に斜線/` にする。

Run: Step 3 と同じ＋`npx jest src/features/ashen-rampart/presentation/EnemyLegend.test.tsx` → 緑

- [ ] **Step 5: 失敗するテストを書く（説明の行・チップ・配線）**

`BoardInfoSlot.test.tsx` に足す:
- `showStripeLegend` を渡すと `data-testid="stripe-legend"` が出て、`STRIPE_LEGEND_TEXT`（29字）と `STRIPE_LEGEND_SHORT_TEXT`（23字）の両方の `span`（`data-variant="long" / "short"`）を含む。導線 `inspect-hint` は出ない
- 渡さなければ導線が出て説明の行は出ない
- `inspectedPlate` と `showStripeLegend` を両方渡すと能力表示が出る（能力表示が優先・行は1つ）
- 見本 `data-testid="stripe-swatch"` の `background` が `cellBackgroundOf({ isPath: false, isThreatened: true })` と一致し、幅が `STRIPE_SWATCH_WIDTH_PX`・高さが `INSPECT_ROW_HEIGHT_PX`（`appliedValueOf` で測る。BoardGrid.test.tsx の使い方に倣う）。**背景は両方を `.replace(/\s+/g, '')` で正規化してから `toBe` で比べる**（stylis が最上位のカンマの後の空白を消すので、そのまま比べると正しい実装でも赤になる。検証で実測）
- 両方の文の `span` は `querySelector('[data-variant="long"]')`・`'[data-variant="short"]'` の存在と `textContent` で表明する（jsdom は `@container` を評価しないので、短い文は常に `display: none` に見える。`toBeVisible`・`getByRole` で書かない）
- 説明の行の要素と文の `span` に `text-overflow` が無く、`opacity` が無い（`appliedCssOf` で宣言を読む）
- 文言の表明: `STRIPE_LEGEND_TEXT === '赤い斜線：射程を持つ敵の攻撃が届く場所（置けるが削られる）'`・`STRIPE_LEGEND_SHORT_TEXT === '斜線：射程の敵の攻撃が届く（置けるが削られる）'`（本人に示した文言。変えない）

`InspectPanel.test.tsx` に足す:
- `isInEnemyReach` を渡すと「敵の射程内」のチップが出て、**名前の `strong` の直後の兄弟**である
- 渡さなければ出ない

`StageView.test.tsx` に `describe('斜線の説明の行の結線（§3.5.1）')`:
- 涸れ沢（`PROVISIONAL_STAGES` の `prov-t1-b`）の台本で、手札 `['ballista', 'reactor', …]` の状態を `createCombatState` で作る（`enemyReachCells(PLAINS_MAP, waves).length > 0` を先に表明して空虚にしない。0 なら射程持ちのいる別の暫定ステージに替える）
- 弩砲を選ぶ → `stripe-legend` が出る／もう一度押して外す → 導線に戻る／選び直して一時停止 → 導線に戻る（一時停止のボタンの名前は StageView.test の既存の書き方に倣う）
- 魔力炉を選ぶ → 出ない。**魔力炉を1つ置いて配置待ちにしてから選んでも出ない**（上の「魔力炉の配置待ち」のテストの手順に倣う）
- 射程内の経路外セル（`enemyReachCells` の先頭）に弩砲を置き（`units` に入れた状態を作ってよい）、札を選ばずにそのセルをタップ → 能力表示に「敵の射程内」が出る。**弩砲を選んで外すと能力表示は閉じるので、そのセルをもう一度タップして**「敵の射程内」が出ることを確かめる
- 射程外の経路外セルに置いた弩砲・射程内のセルに置いた魔力炉をタップ → 能力表示は開くが「敵の射程内」は出ない（配線の偽の場合。検証 I2）

Run: `npx jest src/features/ashen-rampart/presentation/BoardInfoSlot.test.tsx src/features/ashen-rampart/presentation/InspectPanel.test.tsx src/features/ashen-rampart/presentation/StageView.test.tsx` → 新しい分が赤

- [ ] **Step 6: 説明の行・チップ・配線を実装する**

`BoardInfoSlot.tsx`:
- `STRIPE_LEGEND_TEXT`・`STRIPE_LEGEND_SHORT_TEXT` を export する
- `STRIPE_LEGEND_LONG_MIN_PX`（長い文が収まる説明の行の最小幅）を export する。初期値は 11px の文字 29字＋見本 24px＋隙間 6px＋左右の余白 16px から見積もった **370px** とし、**Step 7 の E2E で実測して直す**
- 説明の行は `Hint` を流用しない別の要素。外側 `StripeLegendBox`（`container-type: inline-size; height: INSPECT_ROW_HEIGHT_PX`）、内側 `StripeLegendLine`（`display: flex; align-items: center; gap: 6px; padding: 0 8px; white-space: nowrap; font-size: 11px; color: COLORS.secondary; overflow: hidden`。**`text-overflow` と `opacity` を付けない**）
- 見本 `StripeSwatch`（`flex: none; width: STRIPE_SWATCH_WIDTH_PX; height: INSPECT_ROW_HEIGHT_PX; background: cellBackgroundOf({ isPath: false, isThreatened: true })`、`aria-hidden`）
- 長短の切り替え: **`StripeLegendLine`（親）に入れ子のセレクタで書く**。既定は `& [data-variant="short"] { display: none; }`、`@container (width < ${STRIPE_LEGEND_LONG_MIN_PX}px) { & [data-variant="long"] { display: none; } & [data-variant="short"] { display: inline; } }`。`span` 自身を styled にして `@container` の中に `display: none` を直接書かない（テスト補助の `appliedCssOf` が `.cls{display:none}` を無条件の宣言として読む）。`max-width: N-1px` は端数の幅で漏れるので範囲の書き方を使う
- testid: 外側 `stripe-legend-box`・内側 `stripe-legend`（上の判断）
- `Props` に `showStripeLegend?: boolean`・`inspectedPlateInReach?: boolean` を足し、`inspectRowOf` の順を「設置物 → 敵 → 説明の行 → 導線」にする。`InspectPanel` に `isInEnemyReach={inspectedPlateInReach}` を渡す
- ファイル冒頭のコメントに §3.5.1 の説明を足す（導線の「置いた札は選択中も可」は説明を出している間は見えないが、動作は変えない）

`InspectPanel.tsx`: `Props` に `isInEnemyReach?: boolean`。`<strong>` の直後に `{isInEnemyReach && <Chip data-testid="enemy-reach-chip">敵の射程内</Chip>}`。コメントに「名前の直後に置く（Panel は横にスクロールするので最後だと狭い画面で見えない）」

`StageView.tsx`: `BoardInfoSlot` に `showStripeLegend={game.threatenedCells.length > 0}` と `inspectedPlateInReach={game.inspectedPlateInReach}` を渡す

設計書 §3.5 の 277行付近（配置待ちの間も斜線は出たまま）と 308行付近の検査（射程の斜線は配置待ちの前と同じセル）に「→ §3.5.1 の決まったこと1（2026-12-03）で置き換え。魔力炉の選択中は斜線を出さない」と注記する。

Run: Step 5 と同じ → 緑。続けて `npx jest src/features/ashen-rampart/presentation/BoardGrid.test.tsx src/features/ashen-rampart/presentation/board-colors.test.ts src/features/ashen-rampart/presentation/useAshenRampartGame.threat.test.ts src/features/ashen-rampart/presentation/enemy-reach-chip.test.ts src/features/ashen-rampart/presentation/EnemyLegend.test.tsx` と `npx jest src/features/ashen-rampart/presentation/useAshenRampartGame.test.ts -t "魔力炉の配置待ち"` → 緑。`npm run typecheck`・`npx eslint src/features/ashen-rampart/presentation --max-warnings 0` → 0

**変異で確かめる**（レビューで「テストが空虚」を毎回指摘されている。計画の Review Focus）: 次を1つずつ入れて、該当のテストが赤になることを確かめてから戻す。結果を報告に書く
1. `threatenedCells` を `isPlacing ? reachCells : []` に戻す
2. `inspectedPlateInReach` を `threatenedCells` から判定する
3. `StageView` の `showStripeLegend` を渡さない
4. `RANGE_STRIPE_OPACITY` を 1 にする
5. チップを `chipsOf` の後ろに移す
6. `inspectedPlateInReach` を `inspectedPlate !== undefined` にする（開いていれば常に true）
7. `isPlateInEnemyReach` の種別の確かめを外す

コミット: `feat(ashen-rampart): 赤い斜線を守り手の選択中だけにし、薄くして説明の行を出す`（設計書 §3.5 の注記も含める）

- [ ] **Step 7: E2E — 説明の行が収まる（コントローラ）**

`e2e/ashen-rampart/stripe-legend.spec.ts`: 1280×720・1024×720・360×740 のそれぞれで、`startExpedition(page, { deck: { 弩砲: 3, 魔力炉: 3, 棘罠: 3, 石壁: 3 }, seed: '1', installClock: true })`（mesh-photos.spec.ts と同じ。層1 が涸れ沢で斜線が出る）→ 弩砲を選ぶ（`waitForCardInHand`）→
- `stripe-legend`（内側の行）が見え、`scrollWidth <= clientWidth`（`page.evaluate` で直接測る。`expectFullyVisible` の省略記号の免除に頼らない）。`getComputedStyle(...).textOverflow !== 'ellipsis'` も表明する（設計書 §3.5.1 の「免除に入らないことも表明する」）
- 長い文と短い文の**どちらか片方だけ**が表示されている（`getComputedStyle(...).display`）
- 長い文が表示されている寸法では `stripe-legend-box` の幅（`getBoundingClientRect().width`）`>= STRIPE_LEGEND_LONG_MIN_PX`、短い文の寸法では `<`（定数は e2e から import できないので、値を spec に写し、コメントで出どころを書く。Task 7 の数値の写し方に倣う）
- 短い文が表示されている寸法では、長い文の `span` を一時的に `display: inline` にして行の `scrollWidth > clientWidth` を表明してから戻す（閾値が大きすぎても E2E が緑になるのを防ぐ。Task 4b の時点では 360×740 だけが短い文の見込み）
- 1つの寸法で長い文が表示されているとき、長い文の `span` の幅＋見本＋隙間＋余白が `STRIPE_LEGEND_LONG_MIN_PX` 以下（閾値が実測より小さいと、閾値ちょうどの幅で長い文がはみ出す）。満たさなければ定数を実測に合わせて直し、Step 6 のテストを走らせ直す
- `layout-stability.spec.ts` を走らせ、弩砲を選んだ時点の 0px が保たれる

```bash
npm run build
CI=1 PLAYWRIGHT_BROWSERS_PATH=$PW npx playwright test e2e/ashen-rampart/stripe-legend.spec.ts e2e/ashen-rampart/layout-stability.spec.ts --retries=0
```

コミット: `test(ashen-rampart): 斜線の説明の行が3つの寸法で収まることを E2E で確かめる`

- [ ] **Step 8: 撮影（コントローラ）**

`e2e/ashen-rampart/stripe-photos.spec.ts`（mesh-photos.spec.ts と同じ作り・`ASHEN_LAYOUT_OUT` が要る・1280×800）:
1. 弩砲を選んだ盤面と、その下の説明の行が入る範囲（`board-wrapper` と `board-info-slot` を含む矩形。`page.screenshot({ clip })`）を `stripe-guard-${ASHEN_STRIPE_VARIANT ?? 'a'}.png` に撮る
2. 射程内の経路外に弩砲を置き、選択を外してからそのセルをタップし、能力表示（「敵の射程内」）が入る範囲を `stripe-inspect.png` に撮る（(a) のときだけ）

```bash
npm run build
ASHEN_LAYOUT_OUT=$(pwd)/docs/superpowers/specs CI=1 PLAYWRIGHT_BROWSERS_PATH=$PW npx playwright test e2e/ashen-rampart/stripe-photos.spec.ts --retries=0
# (b) 線 1px・周期 12px・不透明度 1 を一時的に入れて撮る（製品には入れない）
sed -i 's/RANGE_STRIPE_OPACITY = 0.7/RANGE_STRIPE_OPACITY = 1/; s/RANGE_STRIPE_WIDTH_PX = 2/RANGE_STRIPE_WIDTH_PX = 1/; s/RANGE_STRIPE_PERIOD_PX = 8/RANGE_STRIPE_PERIOD_PX = 12/' src/features/ashen-rampart/presentation/board-colors.ts
git diff -U0 src/features/ashen-rampart/presentation/board-colors.ts | grep -c '^+export const RANGE_STRIPE_'   # 3 でなければ止める（当たらないと (a) と同じ画像になる）
npm run build
ASHEN_STRIPE_VARIANT=b ASHEN_LAYOUT_OUT=$(pwd)/docs/superpowers/specs CI=1 PLAYWRIGHT_BROWSERS_PATH=$PW npx playwright test e2e/ashen-rampart/stripe-photos.spec.ts --retries=0
git checkout src/features/ashen-rampart/presentation/board-colors.ts
git diff --stat   # board-colors.ts が戻っていること
npm run build     # (a) に戻したビルドで後の E2E を走らせる
```

**撮った画像を目で1枚ずつ確かめる**（[[e2e-photos-verify-by-eye]]: (a) と (b) で斜線の見た目が違う・説明の行が見える・能力表示に「敵の射程内」がある）。保全済みの網目の画像は上書きしない。`git add e2e/ashen-rampart/stripe-photos.spec.ts docs/superpowers/specs/*screen-layout-stripe-*` → `git ls-files docs/superpowers/specs | grep screen-layout-stripe` で3枚を確かめる。設計書 §7.4 の `stripe-{guard,inspect}` の行を `stripe-{guard-a,guard-b,inspect}` に直して同じコミットに入れる: `test(ashen-rampart): 斜線を直した盤面を (a)(b) と能力表示で撮って保全する`

- [ ] **Step 9: 本人に見せる（コントローラ。止まる分岐・設計書 §7.3 の 1b）**

先に `stripe-guard-a.png` だけを見せて**「この画面で、どこに置けると思いますか。赤い斜線は何だと思いますか」**と開いた形で聞き、答えを本人の言葉のまま設計書 §3.5.1 に記録する。その後で:
- `stripe-guard-a.png` と `stripe-guard-b.png` を並べて「薄く」の (a)・(b) を選んでもらう
- 網目（置けないセルの灰色の点）を残すか
- `stripe-inspect.png` と、§3.5.1 の「私の具体化（未確認）」（説明の行の位置・見本・チップの位置）と、この Task の判断の凡例の注記「守り手の札を選ぶと…」に違うものがあるか
- 添えること: この画像は Task 6 の前の配置で、説明の行は盤面の下の全幅にある。Task 6 で情報の列に移ると、1024×720 では短い文（23字）になる見込み

答えは本人の言葉のまま設計書 §3.5.1 に記録し、決まったものを §9 の「決まったこと」に足してコミットする。

**(b) が選ばれたとき**に直すもの: 定数3つ（不透明度 1・線 1px・周期 12px）／Step 1 のテストの `toBe(0.7)` と合成色の表明（`RANGE_STRIPE_OPACITY` を 1 にする変異は (b) では正しい値になるので、変異の表明は「線の幅を 2px に戻す」に替える）／Step 2 のコメント（(b) を選んだ日と、比）／`STRIPE_SWATCH_WIDTH_PX`（周期 12 → 36px）が変わるので `STRIPE_LEGEND_LONG_MIN_PX` を見積もり直し Step 7 の E2E を走らせ直す。走らせ直して緑を確かめてから Task 5 へ

**通らなかったとき**（斜線をまだ「置ける印」と読む・説明の行に気付かない）: Task 5 に進まず、その場面を聞き直して設計書を直す。**網目を外す、または具体化（説明の行の位置・見本・チップの位置・注記）に違うものが挙がったときも止める**: 設計書 §3.5.1 と §9 を直してから、影響する Task（網目なら Task 3 の実装・開始説明の文言・Task 14 の親 §7 の表）を計画で直す。

**Step 9 の結果（2026-12-04）**: 通らなかった（斜線と黒い経路外を「置けない」と読み、説明の行に気付かなかった。設計書 §3.5.1）。本人の選択で Task 4c に進む。下の申し送りのうち説明の行に関するものは Task 4c で失効。

**後のタスクへの申し送り**（各 Task の本文にも書いた）: Task 5 の `RANGE_NOTE` は「守り手の札を選ぶと…」。Task 6 は説明の行の `nowrap` とコンテナクエリを残す。Task 11 で `stripe-legend.spec.ts` を走らせ直す。Task 12 の能力表示の最長に「敵の射程内」のチップを含める。Task 14 の保全の確認に `stripe-*` を含める。

---

### Task 4c: 選択中は斜線を出さず、乗せたマスに札の影と射程の知らせを出す（設計書 §3.5.2）

> 2026-12-04 追加。Task 4b の 1b で、斜線と黒い経路外が「置けない」と読まれ、説明の行に気付かれなかった（設計書 §3.5.1 の答え）。本人が §3.5.2 の推奨2つを選んだ。§3.5.2 の「私の具体化（未確認）」を実装し、Step 7 の画像で本人に見てもらう（設計書 §7.3 の 1c）。
>
> 2026-12-04 に2人の検証者で検証した（Critical 1・Important 6・Minor 11。重複を含む）。下はそれを反映した版。

**Files:**
- Modify: `presentation/board-colors.ts`（斜線の色・寸法・見本の定数と `cellBackgroundOf` の斜線を消す）
- Modify: `presentation/BoardGrid.tsx`（斜線の背景をやめる・乗せたマスの状態・影・射程の知らせ）
- Modify: `presentation/board-plates.ts`（影の台座 `ghostPlateOf`）
- Modify: `presentation/useAshenRampartGame.ts`（`placingCardId` を返す）
- Modify: `presentation/BoardInfoSlot.tsx`（説明の行 `StripeLegend` と `showStripeLegend` を消す）
- Modify: `presentation/StageView.tsx`（配線）
- Modify: `presentation/EnemyLegend.tsx`（注記）
- Test: `board-colors.test.ts`・`BoardGrid.test.tsx`・`board-plates.test.ts`・`useAshenRampartGame.threat.test.ts`・`BoardInfoSlot.test.tsx`・`StageView.test.tsx`・`EnemyLegend.test.tsx`
- Delete: `e2e/ashen-rampart/stripe-legend.spec.ts`（説明の行が無くなる）。`stripe-photos.spec.ts` は Task 4b の画像の作り方の記録として残すが、`test.skip` の条件に「Task 4c で説明の行を消した」を足して走らないようにする
- Create: `e2e/ashen-rampart/ghost-photos.spec.ts`
- Create（生成物）: `docs/superpowers/specs/2026-09-29-ashen-rampart-iteration7-screen-layout-ghost-{slot,reach,fort}.png`

**この Task で下した判断**（設計書 §3.5.2 の具体化の実装の仕方）:
- 乗せたマスの状態は `BoardGrid` の中の `useState<CellPos | undefined>` で持つ（盤面の見た目だけの状態。フックに上げない）。`onPointerEnter`／`onPointerLeave`／`onFocus`／`onBlur` で更新する
- 影を出す条件は `placingCardId !== undefined` かつ乗せたマスが `placeableCells`（`BoardGrid` に渡る値＝`visiblePlaceableCells`）に入ること。置けないマス・設置物のあるマス・魔力炉の配置待ちは、この集合に入らないので自然に除かれる
- 影は `ghostPlateOf(cardId, pos)`（`plateOf` の状態バーなし版。`statusMax: 0`）を `UnitPlate` で描き、`Frame` と同じ大きさの `GhostLayer`（`position: absolute; inset: 0; opacity: 0.5; pointer-events: none`、`aria-hidden="true"`、`& * { animation: none; }`＝`popIn` を止める）で包む。`data-testid="placement-ghost"`・`data-x`・`data-y`。**JSX の順は台座（`plates.map(UnitPlate)`）の直後・`BoardEffectLayer` の前**（敵やエフェクトを影が覆わない）。`GhostLayer` の中の `UnitPlate` も `data-testid="unit-plate-x-y"` を持つが、影は設置物の無いマスにだけ出るので実物と重複しない（`getAllByTestId(/^unit-plate-/)` を使う既存のテストは `placingCardId` を渡さないので影を数えない）
- 射程の知らせは、影を出す条件に加えて `reachHintCells`（＝フックの `threatenedCells`。守り手の選択中だけ非空）に乗せたマスが入るとき。`data-testid="placement-reach-hint"`・文言の定数 `REACH_HINT_TEXT = '射程内：置けるが削られる'`。乗せたマスの上に出し、`y === 0` のときは下（`data-side="above" | "below"`）。横は `x === 0` で左端をマスの左端に、`x === width - 1` で右端をマスの右端に、それ以外はマスの中央に揃える（`data-align="start" | "end" | "center"`。12字は約160px でマスより広く、中央揃えだと端の列で盤面の外にはみ出す）。位置は `UnitPlate` と同じ百分率の計算で決める。文字 12px・背景 `COLORS.dominant`・縁 `COLORS.dangerText`・文字色 `COLORS.dangerText`・`white-space: nowrap`・`pointer-events: none`・`aria-hidden="true"`（読み上げはセルの「敵の射程内」が担う）。**`GhostLayer` の外・`Frame` の直下・敵マーカーより後に置き `z-index: 4`**（`GhostLayer` の中だと `opacity` で半透明になり、z も層の中に閉じる。敵マーカーは z 3）
- `BoardGrid` の `threatenedCells` prop は `reachHintCells` に名前を変える（背景を塗らない。読み上げの「敵の射程内」と `data-threatened` には今までどおり使う）
- 斜線を描く場面が無くなるので、斜線の定数・`BOARD_COLORS.rangeStripe`・`cellBackgroundOf` の `isThreatened`・`STRIPE_SWATCH_WIDTH_PX`・説明の行を**消す**（死んだコードを残さない）。網目のコントラストの検査の「斜線の明るい部分」も消す
- フックは `placingCardId`（配置の要る札を選んでいる間の札の id。一時停止中は undefined。魔力炉の配置待ちでも id は返す。影は `visiblePlaceableCells` が空なので出ない）を返す

- [ ] **Step 1: 失敗するテストを書く（BoardGrid・board-plates）**

`BoardGrid.test.tsx` に `describe('乗せたマスの影と射程の知らせ（§3.5.2）')` を足す。描画は既存のテストの `render(<BoardGrid … />)` に倣い、`placeableCells` に (0,0)・(0,1)、`reachHintCells` に (0,1)、`blockedCells` に砦を渡す:
- `placingCardId="ballista"` で `fireEvent.pointerEnter(cell-0-0)` → `placement-ghost` が1つで `data-x="0" data-y="0"`。`pointerLeave` → 0個
- `focus(cell-0-0)` → 影が出る。`blur` → 0個
- 網目のマス（砦）・`placeableCells` に無いマスに乗せる → 影 0個・知らせ 0個
- `placingCardId` が undefined → どのマスでも影 0個
- (0,1)（`reachHintCells` に入る）に乗せる → 影と `placement-reach-hint`（文言 `REACH_HINT_TEXT`）。(0,0) では知らせ 0個
- `reachHintCells` に入っていて置けないマス（例: (1,1) を `blockedCells` と `reachHintCells` に入れ、`placeableCells` には入れない）に乗せる → 影も知らせも 0個（知らせの条件が影の条件を含むこと）
- `data-side`: 別の描画（`placeableCells` と `reachHintCells` に (3,0) を入れる）で (3,0) に乗せる → `"below"`。(0,1) は `"above"`
- `data-align`: (0,1) は `"start"`、(8,1)（`placeableCells`・`reachHintCells` に入れる）は `"end"`、(4,1) は `"center"`
- 影の層の `opacity` が 0.5・`pointer-events: none`（`appliedValueOf`）。知らせの `pointer-events: none`
- 影の台座が `placingCardId` の札の見た目（`getUnitVisual(cardId).name` を読み上げや文字で確かめる。`UnitPlate` の既存テストに倣う）
- **斜線を描かない**: `reachHintCells` に入る経路外セルの `background` が `BOARD_COLORS.slot` と一致し（正規化して比べる）、`repeating-linear-gradient` を含まない。読み上げに「敵の射程内」が残る。既存の `BoardGrid.test.tsx:269-278` の斜線のテストはこの内容に書き換える。隣の `BoardGrid.test.tsx:280-289` は prop の名前を `reachHintCells` に直すだけ（jest は型を見ないので、直さないと prop が無視されたまま空虚に緑になる）

`board-plates.test.ts`: `ghostPlateOf('ballista', {x:2,y:3})` が `statusMax: 0`・`key: '2,3'`・`visual` が `getUnitVisual('ballista')`。

Run: `npx jest src/features/ashen-rampart/presentation/BoardGrid.test.tsx src/features/ashen-rampart/presentation/board-plates.test.ts` → 赤

- [ ] **Step 2: BoardGrid・board-plates・board-colors を実装する**

上の判断どおり。`board-colors.ts` から `RANGE_STRIPE_*`・`STRIPE_SWATCH_WIDTH_PX`・`rangeStripe`・`cellBackgroundOf` の `isThreatened` を消し、`cellBackgroundOf({ isPath })` にする（`SLOT_COLOR` は残す）。`board-colors.test.ts` の斜線の検査（3:1・`toBe(0.7)`・完全一致・見本の幅・`斜線の明るい部分`・琥珀と別の色）を消し、`board-colors.test.ts:81-93` の `cellBackgroundOf({ isPath, isThreatened })` の呼び出しを `{ isPath }` に直す。ファイル冒頭のコメントの「射程の警告は…斜線の模様で出す」を「射程は乗せたマスの知らせで出す（§3.5.2）」に直す。

Run: Step 1 と同じ＋`npx jest src/features/ashen-rampart/presentation/board-colors.test.ts` → 緑。`npm run typecheck` で `rangeStripe`・`STRIPE_*`・`isThreatened` の残りを見つけて消す（`BoardInfoSlot.tsx` は Step 4）

- [ ] **Step 3: 失敗するテストを書く（フック・配線・説明の行の削除）**

`useAshenRampartGame.threat.test.ts`: `placingCardId` が、札を選ぶ前 undefined／弩砲を選ぶと `'ballista'`／一時停止で undefined／魔力炉を選ぶと `'reactor'`。

`BoardInfoSlot.test.tsx`: 説明の行のテストを消す（足すテストは無い）。

`StageView.test.tsx`: Task 4b の「斜線の説明の行の結線」の `describe` を「乗せたマスの影と射程の知らせの結線（§3.5.2）」に書き換える。涸れ沢の状態・手札 `['ballista', 'reactor', …]` はそのまま使う:
- 弩砲を選んで射程内の経路外セル（`enemyReachCells` の先頭）に `pointerEnter` → 影と知らせ。射程外の経路外セル → 影だけ。砦 → どちらも無し
- 魔力炉を選んで射程内の経路外セルに乗せる → 影はあり知らせは無し（守り手だけ）
- 選択を外す → 乗せても影は無い。一時停止 → 影は無い
- 盤面に斜線が無い（弩砲を選んだ後、どのセルの `background` にも `repeating-linear-gradient` が無い）
- 弩砲を選んでいる間も、盤面の下の枠は導線 `inspect-hint` のまま（Task 4b の説明の行に戻らない）
- 「敵の射程内」のチップのテスト（Task 4b）はそのまま残す

`EnemyLegend.test.tsx`: 注記の正規表現を `/守り手の札を選んでマスにマウスを乗せると、射程の届くマスでは知らせが出ます/` にする。

Run: `npx jest src/features/ashen-rampart/presentation/useAshenRampartGame.threat.test.ts src/features/ashen-rampart/presentation/BoardInfoSlot.test.tsx src/features/ashen-rampart/presentation/StageView.test.tsx src/features/ashen-rampart/presentation/EnemyLegend.test.tsx` → 赤

- [ ] **Step 4: フック・配線・注記を実装し、説明の行を消す**

- フック: `placingCardId: isPlacing ? selectedCardId : undefined` を返す
- `StageView.tsx`: `BoardGrid` に `placingCardId={game.placingCardId}`・`reachHintCells={game.threatenedCells}`。`BoardInfoSlot` の `showStripeLegend` を外す
- `BoardInfoSlot.tsx`: `StripeLegend`・`StripeLegendBox`・`StripeLegendLine`・`StripeSwatch`・`STRIPE_LEGEND_*`・`showStripeLegend` を消し、冒頭のコメントを Task 4b の前に戻す（「敵の射程内」の `inspectedPlateInReach` は残す）
- `EnemyLegend.tsx:125`: 「射程を持つ敵は、経路の脇に置いた守り手も削ります。守り手の札を選んでマスにマウスを乗せると、射程の届くマスでは知らせが出ます。」（Task 5 の `RANGE_NOTE` は計画の上で直し済み）
- `grep -rn "斜線" src/features/ashen-rampart e2e/ashen-rampart` で残ったコメント・テストの説明を直す（`InspectPanel.tsx`・`enemy-reach-chip.ts`・`useAshenRampartGame.ts`・`useAshenRampartGame.test.ts:213-243`・`layout-stability.spec.ts:100` など。製品の動作は変えない）
- `e2e/ashen-rampart/stripe-legend.spec.ts` を消す。`stripe-photos.spec.ts` の冒頭に `test.skip(true, 'Task 4c で説明の行（参照する testid stripe-legend）を消した。Task 4b の画像の作り方の記録として残す')` を足す

Run: Step 3 と同じ＋Step 1 のファイル＋`npx jest src/features/ashen-rampart/presentation/InspectPanel.test.tsx src/features/ashen-rampart/presentation/enemy-reach-chip.test.ts` → 緑。`npx jest src/features/ashen-rampart/presentation/useAshenRampartGame.test.ts -t "魔力炉の配置待ち"` → 緑。`npm run typecheck`・`npx eslint src/features/ashen-rampart/presentation e2e/ashen-rampart --max-warnings 0` → 0

**変異で確かめる**（1つずつ入れて赤を確かめて戻す。結果を報告に書く）:
1. 影の条件から `placeableCells` の確かめを外す（網目のマスにも影）
2. 知らせの条件から `reachHintCells` を外す（どの置けるマスでも知らせ）
3. `StageView` が `reachHintCells` に `threatenedCells` ではなく選択と無関係の射程のセルを渡す（魔力炉でも知らせ）※フックに `reachCells` を返す口が無ければ、`threatenedCells` を `isPlacing ? reachCells : []` に戻す変異で代える
4. `onPointerLeave` で乗せたマスを戻さない
5. `cellBackgroundOf` を斜線つきに戻す（射程のセルに斜線）
6. `StageView` が `placingCardId` を渡さない

コミット: `feat(ashen-rampart): 選択中は斜線を出さず、乗せたマスに札の影と射程の知らせを出す`

- [ ] **Step 5: E2E — 既存の E2E が緑のまま（コントローラ）**

```bash
npm run build
CI=1 PLAYWRIGHT_BROWSERS_PATH=$PW npx playwright test e2e/ashen-rampart/layout-stability.spec.ts e2e/ashen-rampart/mesh-photos.spec.ts --retries=0
```

（`mesh-photos.spec.ts` は `ASHEN_LAYOUT_OUT` が無いと skip になる。保全済みの網目の画像は上書きしない）

- [ ] **Step 6: 撮影（コントローラ）**

`e2e/ashen-rampart/ghost-photos.spec.ts`（stripe-photos.spec.ts と同じ作り・1280×800・シード '1'・`ASHEN_LAYOUT_OUT` が要る）。涸れ沢の射程は y=1 と y=3 の経路外、砦は `cell-8-3`、射程外の経路外は y=0・y=6（検証で計算済み）:
- (0) 弩砲を選び、マウスを盤面の外（`page.mouse.move(5, 5)`）→ 影 0個・知らせ 0個・斜線 0個を表明 → `ghost-none.png`
- (1) `page.hover('cell-0-6')` → 影あり・知らせ無し → `ghost-slot.png`
- (2) `page.hover('cell-0-1')` → 影あり・知らせあり・知らせの矩形が盤面の外枠（`board-wrapper` の中の盤面）とビューポートの中 → `ghost-reach.png`
- (3) `page.hover('cell-8-3')` → どちらも無し → `ghost-fort.png`
- (4) 弩砲の選択を外して魔力炉を選び、`page.hover('cell-0-6')` → 影あり・知らせ無し → `ghost-reactor.png`
- 乗せた画像には、撮る直前に**マウスの位置の印**をページに足す（`page.evaluate` で `position: fixed`・`pointer-events: none`・`z-index` 最大の矢印の要素をマウスの座標に置き、撮ったら消す。E2E だけのもので製品には入れない）
- 撮る範囲は盤面と下の枠と知らせの矩形を含む（ページ全体の座標）。`page.screenshot({ animations: 'disabled', … })`
- **撮った画像を目で1枚ずつ確かめる**（影が半透明で写っている・矢印の印がマスの上にある・知らせが切れていない）。`git add` → `git ls-files` で5枚を確かめてからコミット: `test(ashen-rampart): 乗せたマスの影と射程の知らせを撮って保全する`（設計書 §7.4 の行は設計の段階で足し済み）

- [ ] **Step 7: 本人に見せる（コントローラ。止まる分岐）**

設計書 §7.3 の 1c の手順どおり: (0) `ghost-none` だけを見せて「どこに置けると思いますか」→ 記録 → 「矢印の先のマスにマウスを乗せた状態です」とだけ添えて (1)〜(4) を「何が見えますか。どう読みますか」→ 記録 → 画像に現れない具体化を文で示して違うものを聞く。答えは本人の言葉のまま設計書 §3.5.2 に記録してコミットする。

**通らなかったとき**（§7.3 の 1c の 4）: Task 5 に進まず、場面を聞き直して設計を直す（私の判断で直さない）。影に気付くか・黒い場所に置いてみるかは静止画では測れないので、§7.3 の2（遊んでもらう確認。Task 14 の後）で聞く。

**後のタスクへの申し送り**: Task 5 の `RANGE_NOTE` は上の注記の文言。Task 6 は説明の行の扱いが不要になる（Task 4b の申し送りのうち説明の行に関するものは失効）。Task 11 で `stripe-legend.spec.ts` を走らせ直す手順は失効（ファイルを消した）。Task 12 の「敵の射程内」のチップの申し送りは有効。Task 14 の保全の確認に `ghost-*` を含める。

---

### Task 5: このステージの敵の一覧（凡例を置き換える）

**Files:**
- Create: `src/features/ashen-rampart/presentation/enemy-text.ts`
- Create: `src/features/ashen-rampart/presentation/StageEnemyList.tsx`・`StageEnemyList.test.tsx`
- Delete: `src/features/ashen-rampart/presentation/EnemyLegend.tsx`・`EnemyLegend.test.tsx`
- Modify: `src/features/ashen-rampart/presentation/InspectPanel.tsx`（import 先）
- Modify: `src/features/ashen-rampart/presentation/BoardInfoSlot.tsx`（`INSPECT_HINT_TEXT`）
- Modify: `src/features/ashen-rampart/presentation/StartOverlay.tsx`（凡例のボタンの文）
- Modify: `src/features/ashen-rampart/presentation/StageView.tsx`（`EnemyLegend` を `StageEnemyList` に）

**Interfaces:**
- Consumes: `WaveDefinition`（`../domain/combat/waves`）・`ENEMY_IDS`・`getEnemySpec`・`getEnemyVisual`・`ArtIcon`（`./art/ArtIcon`）・`enemyArtOf`（`./art/enemy-art`）
- Produces:
  - `abilityTextsOf(spec: EnemySpec): string[]`（`enemy-text.ts`。中身は `EnemyLegend.tsx` のまま）
  - `stageEnemyIdsOf(waves: readonly WaveDefinition[]): string[]`（`ENEMY_IDS` の順・重複なし）
  - `StageEnemyList: React.FC<{ waves: readonly WaveDefinition[] }>`（`<ul aria-label="このステージの敵">`、注記は `<p>`）
  - 注記の文言の定数 `RANGE_NOTE`・`ARMOR_NOTE`・`HEAL_NOTE`

- [ ] **Step 1: 失敗するテストを書く**

**（2026-12-04 追記）`EnemyLegend.test.tsx` のうちボタン以外の表明を、`prov-t3-a` を描画した `StageEnemyList.test.tsx` へ移す**: 行ごとの `svg[data-art=id]` があり `clip-path` の色見本が無い／「鴉（飛行・弩砲のみ有効）」／「射程 」の数が出る種類の射程持ちの数と一致し「射程 0」を出さない／「装甲4」「回復3（4秒ごと・周囲1.5）」／射程の注記の文言。`InspectPanel.tsx` の `enemyChipsOf` のコメントの `EnemyLegend.test.tsx` の参照を `StageEnemyList.test.tsx` に直す。

```tsx
// StageEnemyList.test.tsx
import React from 'react';
import { render, screen, within } from '@testing-library/react';
import { StageEnemyList, stageEnemyIdsOf, RANGE_NOTE, ARMOR_NOTE, HEAL_NOTE } from './StageEnemyList';
import { PROVISIONAL_STAGES } from '../domain/expedition/stage-pool';
import { ENEMY_IDS, getEnemySpec } from '../domain/combat/enemies';

const stage = (id: string) => {
  const found = PROVISIONAL_STAGES.find((s) => s.id === id);
  if (!found) throw new Error(`ステージ ${id} が無い`);
  return found;
};

describe('このステージの敵（画面の寸法の設計書 §3.3）', () => {
  it('台本に出る種類だけを ENEMY_IDS の順で重複なく返す', () => {
    const ids = stageEnemyIdsOf(stage('prov-t3-a').waves);
    expect(ids).toHaveLength(6);
    expect(ids).toEqual(ENEMY_IDS.filter((id) => ids.includes(id)));
  });

  it('出ない種類は一覧に出ない', () => {
    const waves = stage('prov-t1-a').waves;
    render(<StageEnemyList waves={waves} />);
    const list = screen.getByRole('list', { name: 'このステージの敵' });
    const shown = stageEnemyIdsOf(waves).map((id) => getEnemySpec(id).name);
    expect(within(list).getAllByRole('listitem')).toHaveLength(shown.length);
    ENEMY_IDS.filter((id) => !stageEnemyIdsOf(waves).includes(id)).forEach((id) => {
      expect(within(list).queryByText(new RegExp(getEnemySpec(id).name))).toBeNull();
    });
  });

  it('項目はボタンでない（押さなくても全部読める）', () => {
    render(<StageEnemyList waves={stage('prov-t3-a').waves} />);
    expect(screen.queryAllByRole('button')).toHaveLength(0);
  });

  it('注記は該当する能力の敵がいるときだけ出る', () => {
    const { rerender } = render(<StageEnemyList waves={stage('prov-t3-a').waves} />);
    expect(screen.getByText(ARMOR_NOTE)).toBeInTheDocument();
    expect(screen.getByText(HEAL_NOTE)).toBeInTheDocument();
    rerender(<StageEnemyList waves={stage('prov-t1-a').waves} />);
    const t1 = stageEnemyIdsOf(stage('prov-t1-a').waves).map(getEnemySpec);
    expect(screen.queryByText(ARMOR_NOTE) !== null).toBe(t1.some((s) => Boolean(s.armor)));
    expect(screen.queryByText(HEAL_NOTE) !== null).toBe(t1.some((s) => Boolean(s.heal)));
    expect(screen.queryByText(RANGE_NOTE) !== null).toBe(t1.some((s) => s.attackRange > 0));
  });
});
```

注: 最後のテストの `!== null` の比較は、層1 の台本の中身に依存させないための書き方。`prov-t1-a` に装甲・回復の敵がいなければ「出ない」ことを測る。**`prov-t1-a` の注記が3つとも「出る」か3つとも「出ない」なら、この表明は片側しか測らない**ので、Step 2 の後に `stageEnemyIdsOf(stage('prov-t1-a').waves)` の中身を確かめ、少なくとも1つの注記が出ないことを `expect(...).toBe(false)` で明示する1行を足す。

- [ ] **Step 2: 走らせて失敗を確かめる**

Run: `npx jest src/features/ashen-rampart/presentation/StageEnemyList.test.tsx`
Expected: FAIL（モジュールが無い）

- [ ] **Step 3: 能力の表記を移し、一覧を書く**

`enemy-text.ts` を作り、`EnemyLegend.tsx` の `abilityTextsOf` をコメントごと移す（import は `EnemySpec` と `toSeconds`）。`InspectPanel.tsx` の import を `./enemy-text` に変える。

```tsx
// StageEnemyList.tsx
/**
 * 灰燼の城壁 - このステージの敵（反復7 画面の寸法・設計書 §3.3）
 *
 * 凡例（全7種・押すと能力表示が開くボタン）を置き換える。2回の試遊で能力表示は
 * 一度も開かれず、凡例は 1280×800 で開始時点に画面の外（861px 以降）にあった。
 * このステージに出る種類だけを、押さずに読める形で情報の列の上位に出す。
 * 装甲・回復・射程の注記は、その能力を持つ敵がこのステージにいるときだけ出す。
 */
import React from 'react';
import styled from 'styled-components';
import type { WaveDefinition } from '../domain/combat/waves';
import { ENEMY_IDS, getEnemySpec } from '../domain/combat/enemies';
import { getEnemyVisual } from './enemy-visual';
import { ArtIcon } from './art/ArtIcon';
import { enemyArtOf } from './art/enemy-art';
import { abilityTextsOf } from './enemy-text';
import { COLORS } from './theme';

export const RANGE_NOTE = '射程を持つ敵は、経路の脇に置いた守り手も削ります。守り手の札を選んでマスにマウスを乗せると、射程の届くマスでは知らせが出ます。'; // Task 4c で直した文言
export const ARMOR_NOTE = '装甲: 1撃ごとにその値だけダメージを減らす（0 まで）。';
export const HEAL_NOTE = '回復: 一定の間隔で、周りの敵の HP を戻す。';

const List = styled.ul`
  display: flex;
  flex-direction: column;
  gap: 4px;
  list-style: none;
  margin: 0;
  padding: 0;
  color: ${COLORS.secondary};
`;

const Row = styled.li`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
  min-height: 28px;
  font-size: 12px;
`;

/** 敵の絵の見本（見た目の作り直しで凡例を絵にした。EnemyLegend の Swatch と同じ 12px・色は持たない） */
const Swatch = styled.span`
  flex-shrink: 0;
  display: inline-block;
  width: 12px;
  height: 12px;
`;

const Stat = styled.span`
  opacity: 0.85;
`;

const Note = styled.p`
  margin: 4px 0 0;
  font-size: 11px;
  opacity: 0.8;
`;

export const stageEnemyIdsOf = (waves: readonly WaveDefinition[]): string[] => {
  const present = new Set(waves.flatMap((wave) => wave.entries.map((entry) => entry.enemyId)));
  return ENEMY_IDS.filter((id) => present.has(id));
};

export const StageEnemyList: React.FC<{ waves: readonly WaveDefinition[] }> = ({ waves }) => {
  const specs = stageEnemyIdsOf(waves).map((id) => ({ id, spec: getEnemySpec(id), visual: getEnemyVisual(id) }));
  return (
    <>
      <List aria-label="このステージの敵">
        {specs.map(({ id, spec, visual }) => (
          <Row key={id}>
            <Swatch>
              <ArtIcon art={enemyArtOf(id)} artId={id} />
            </Swatch>
            <span>
              {visual.name}
              {spec.flying ? '（飛行・弩砲のみ有効）' : ''}
            </span>
            {spec.attackRange > 0 && <Stat>射程 {spec.attackRange}</Stat>}
            {abilityTextsOf(spec).map((text) => (
              <Stat key={text}>{text}</Stat>
            ))}
          </Row>
        ))}
      </List>
      {specs.some(({ spec }) => spec.attackRange > 0) && <Note>{RANGE_NOTE}</Note>}
      {specs.some(({ spec }) => Boolean(spec.armor)) && <Note>{ARMOR_NOTE}</Note>}
      {specs.some(({ spec }) => Boolean(spec.heal)) && <Note>{HEAL_NOTE}</Note>}
    </>
  );
};
```

注: `WaveDefinition` の型名と場所は `grep -n "export interface WaveDefinition\|export type WaveDefinition" -r src/features/ashen-rampart/domain` で確かめる。

- [ ] **Step 4: 走らせて通ることを確かめる**

Run: `npx jest src/features/ashen-rampart/presentation/StageEnemyList.test.tsx`
Expected: PASS

- [ ] **Step 5: 凡例を外し、文言を直す**

- `StageView.tsx`: `<EnemyLegend …/>` を `<StageEnemyList waves={game.state.waves} />` に（置き場所は Task 6 で情報の列へ移す。ここでは同じ位置でよい）
- `EnemyLegend.tsx` と `EnemyLegend.test.tsx` を `git rm`
- `BoardInfoSlot.tsx`: `INSPECT_HINT_TEXT = '札・敵をタップで能力表示（置いた札は選択中も可）'`（コメントの「27字」を字数に合わせて直す）
- `StartOverlay.tsx`: 3つ目の `<li>` から「敵の能力は凡例のボタンからも見られます」を消し、「盤面の設置物や敵をタップすると範囲と能力が表示されます（札を選んでいても可）」にする
- テスト: `grep -rn "凡例\|の能力を見る\|EnemyLegend" src/features/ashen-rampart`（`ExpeditionBar.tsx` のコメントも含む） で残りを探し、凡例のボタンを押している単体テストは盤面の敵セルから開く形に直すか、凡例の入口のテストなら消す（`source: 'legend'` のログのテストは型の互換として残す。設計書 §6.1）
- 文言のテストを足す（`BoardInfoSlot.test.tsx` と開始説明のテスト）: `expect(INSPECT_HINT_TEXT).not.toContain('凡例')`・開始説明に「凡例」が無い

Run（サブエージェント）: `npx jest src/features/ashen-rampart/presentation/StageEnemyList.test.tsx src/features/ashen-rampart/presentation/BoardInfoSlot.test.tsx src/features/ashen-rampart/presentation/StartOverlay.test.tsx src/features/ashen-rampart/presentation/InspectPanel.test.tsx src/features/ashen-rampart/presentation/StageView.test.tsx`
Run（コントローラ）: `npx jest src/features/ashen-rampart/presentation`
Expected: PASS

- [ ] **Step 6: コミット**

```bash
git add -A src/features/ashen-rampart/presentation/
git commit -m "feat(ashen-rampart): 凡例をこのステージの敵の一覧に置き換え、押さずに読めるようにする"
```

---

### Task 6: 戦闘画面をグリッドに組み直す

**Files:**
- Create: `src/features/ashen-rampart/presentation/BattleTopBand.tsx`・`BattleTopBand.test.tsx`
- Create: `src/features/ashen-rampart/presentation/LowScreenHint.tsx`
- Modify: `src/features/ashen-rampart/presentation/RunStatusBar.tsx`・`RunStatusBar.test.tsx`
- Modify: `src/features/ashen-rampart/presentation/StageView.tsx`・`StageView.test.tsx`
- Modify: `src/features/ashen-rampart/presentation/ExpeditionView.tsx`（`banner` の渡し方）
- Modify: `src/features/ashen-rampart/presentation/InspectPanel.tsx`・`BoardInfoSlot.tsx`（折り返しと高さ）
- Modify: `src/features/ashen-rampart/presentation/layout-constants.ts`（能力表示の枠の高さ）

**Interfaces:**
- Consumes: Task 2 の定数、Task 5 の `StageEnemyList`
- Produces:
  - `BattleTopBand: React.FC<{ banner?: React.ReactNode; life: number; isDanger: boolean; isLeaking: boolean; isPaused: boolean; onTogglePause: () => void; runSeed: number }>`（`data-testid="battle-top-band"`、`danger-slot` を中に持つ）
  - `WavePreviewLine: React.FC<{ state: Pick<CombatState, 'waves' | 'tick'> }>`（`data-testid="info-preview"`）
  - `LifeLossReasonLine: React.FC<{ reason?: string }>`（`data-testid="life-loss-reason-slot"`）
  - `DANGER_LIFE`（`RunStatusBar.tsx` から export。`BattleTopBand` が使う）
  - `StageView` の DOM の testid: `ashen-rampart-layout`（外枠。`data-header-clearance` も残す）・`battle-top-band`・`board-side`・`board-wrapper`・`info-column`・`info-preview`・`info-enemies`（Task 8 で中身をスクロールにする）・`info-more-below`（Task 8）・`life-loss-reason-slot`・`board-info-slot`・`low-screen-hint`
  - `INSPECT_WRAP_SLOT_PX = 104`（情報の列の拒否理由／能力表示の枠。`layout-constants.ts`）

- [ ] **Step 1: 状態帯を分けるテストを書く**

`RunStatusBar.test.tsx` の既存テストを読み、「ライフ・危険・一時停止・シード」を測るテストを `BattleTopBand.test.tsx` へ、「予告」と「ライフが減った理由」を測るテストを `WavePreviewLine`・`LifeLossReasonLine` の describe へ移す（中身の表明は変えない。描画するコンポーネントだけ変える）。加えて:

```tsx
// BattleTopBand.test.tsx に足す
it('遠征の帯・ライフ・危険・シード・一時停止を1つの帯に持つ', () => {
  render(
    <BattleTopBand
      banner={<div role="status" aria-label="遠征の進み具合">層 1 / 3</div>}
      life={2}
      isDanger
      isLeaking={false}
      isPaused={false}
      onTogglePause={jest.fn()}
      runSeed={42}
    />
  );
  const band = screen.getByTestId('battle-top-band');
  expect(within(band).getByRole('status', { name: '遠征の進み具合' })).toBeInTheDocument();
  expect(within(band).getByText(/残り 2/)).toBeInTheDocument();
  expect(within(band).getByTestId('danger-slot')).toHaveTextContent('危険');
  expect(within(band).getByRole('button', { name: '一時停止' })).toBeInTheDocument();
  expect(within(band).getByDisplayValue('42')).toBeInTheDocument();
});
```

- [ ] **Step 2: 画面の構造のテストを書く**

`StageView.test.tsx` に足す（既存の `renderStage` 相当の補助があれば使う。無ければファイル内の既存のテストと同じ props で描画する）:

```tsx
describe('戦闘画面の骨組み（画面の寸法の設計書 §3.2）', () => {
  it('上の帯・盤面の側・情報の列・手札の帯の順に並ぶ', () => {
    renderStage(initial, false);
    const screenEl = screen.getByTestId('ashen-rampart-layout');
    const order = Array.from(screenEl.querySelectorAll('[data-testid]'))
      .map((el) => el.getAttribute('data-testid'))
      .filter((id) => ['battle-top-band', 'board-side', 'info-column', 'hand-band'].includes(id ?? ''));
    expect(order).toEqual(['battle-top-band', 'board-side', 'info-column', 'hand-band']);
  });

  it('情報の列は DOM で 予告 → 敵 → 続き → 理由 → 拒否理由 の順', () => {
    renderStage(initial, false);
    const column = screen.getByTestId('info-column');
    const ids = Array.from(column.children).map((el) => el.getAttribute('data-testid'));
    expect(ids).toEqual(['info-preview', 'info-enemies', 'info-more-below', 'life-loss-reason-slot', 'board-info-slot']);
  });

  it('決着の表示は盤面の枠の子として描かれる', () => {
    renderStage(wonState, false);
    const wrapper = screen.getByTestId('board-wrapper');
    expect(within(wrapper).getByRole('button', { name: /獲得へ進む|遠征の結果へ/ })).toBeInTheDocument();
  });

  it('マウント時に文書の先頭へ戻す（デッキ構成のスクロール位置を持ち越さない）', () => {
    const scrollTo = jest.spyOn(window, 'scrollTo').mockImplementation(() => undefined);
    renderStage(initial, false);
    expect(scrollTo).toHaveBeenCalledWith(0, 0);
    scrollTo.mockRestore();
  });

  it('低い画面の案内を2種類とも持つ（出し分けは CSS。E2E で測る）', () => {
    renderStage(initial, false);
    const hint = screen.getByTestId('low-screen-hint');
    expect(hint).toHaveTextContent('画面を縦にすると盤面と手札を同時に見られます');
    expect(hint).toHaveTextContent('ウィンドウの高さを 500px 以上にすると盤面と手札を同時に見られます');
  });
});
```

注: `initial` と `wonState` は `StageView.test.tsx` にある既存の定義（ファイル冒頭の `initial` と、決着のテストの `wonState`）を使う。`wonState` がテストの中のローカル変数なら、ファイルの先頭へ移す。`hand-band` は Task 7 で `HandArea` に付けるので、**この Task では `HandArea` の `Bar` に `data-testid="hand-band"` だけ先に足す**。

- [ ] **Step 3: 走らせて失敗を確かめる**

Run: `npx jest src/features/ashen-rampart/presentation/StageView.test.tsx src/features/ashen-rampart/presentation/BattleTopBand.test.tsx src/features/ashen-rampart/presentation/RunStatusBar.test.tsx`
Expected: FAIL

- [ ] **Step 4: 上の帯と行を書く**

`RunStatusBar.tsx` を次の3つの export に分ける（`RunStatusBar` そのものは消す。呼び出しは `StageView` だけ: `grep -rn "RunStatusBar" src/features/ashen-rampart --include=*.tsx`）:
- `DANGER_LIFE` を export
- `WavePreviewLine`: いまの `PreviewLine` の中身（`次: {preview}`）。高さ `STATUS_PREVIEW_ROW_PX`・`overflow: hidden`・`line-height: 20px`。`data-testid="info-preview"`
- `LifeLossReasonLine`: いまの `SingleLine data-testid="life-loss-reason-slot"`。高さ `STATUS_REASON_ROW_PX`・`display: flex; align-items: center`
- `STATUS_TOP_ROW_PX`・`STATUS_PREVIEW_ROW_PX`・`STATUS_REASON_ROW_PX` は残す

`BattleTopBand.tsx`:

```tsx
/**
 * 灰燼の城壁 - 戦闘の上の帯（反復7 画面の寸法・設計書 §3.2）
 *
 * 遠征の帯（層・ステージ名・獲得枚数）・ライフと危険・シード・一時停止を1つの帯にまとめる。
 * 左 64px は固定表示のホームボタン（FloatingHomeButton）の逃げ。欄ごとに幅を予約し、
 * 危険の出入りやライフの桁で他の欄が動かないようにする。はみ出す文字は省略記号で切る。
 * 横並びは1行（TOP_BAND_PX）、縦1列は2行（TOP_BAND_STACKED_PX）。
 */
import React from 'react';
import styled from 'styled-components';
import { COLORS } from './theme';
import { HEADER_CLEARANCE, MEDIA_SIDE_BY_SIDE, TOP_BAND_PX, TOP_BAND_STACKED_PX } from './layout-constants';

const Band = styled.div`
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  grid-template-rows: 44px 44px;
  align-items: center;
  column-gap: 12px;
  height: ${TOP_BAND_STACKED_PX}px;
  box-sizing: border-box;
  padding: 0 8px 0 ${HEADER_CLEARANCE};
  background: ${COLORS.dominant};
  color: ${COLORS.secondary};
  border-bottom: 1px solid ${COLORS.grid};

  @media ${MEDIA_SIDE_BY_SIDE} {
    grid-template-columns: minmax(0, 1fr) 14em auto auto;
    grid-template-rows: ${TOP_BAND_PX}px;
    height: ${TOP_BAND_PX}px;
  }
`;

const Cell = styled.div`
  min-width: 0;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
`;
```

（危険の表示は `isDanger || isLeaking` のとき。いまの `RunStatusBar` の `danger` と同じ規則で、`Life` の `data-leaking` も保つ。`Life`・`PauseButton`・`SeedField` は `RunStatusBar.tsx` から移す。並びは 遠征の帯 → ライフと危険（幅 14em を予約）→ シード → 一時停止。縦1列では1行目に遠征の帯、2行目にライフ・シード・一時停止。縦1列の2行目の配置は `grid-column` で指定する）

`LowScreenHint.tsx`:

```tsx
/**
 * 灰燼の城壁 - 低い画面の案内（反復7 画面の寸法・設計書 §3.4）
 *
 * 高さ 500px 未満では手札の帯を固定しない（固定すると画面の半分以上を覆う）ので、
 * 盤面と手札が同時に見えない。タッチ端末には画面を縦にする案内、PC の窓には
 * 窓の高さの案内を出す（第2版は前者を PC の窓にも出していた）。
 */
import React from 'react';
import styled from 'styled-components';
import { MEDIA_LOW } from './layout-constants';

const Hint = styled.p`
  display: none;
  margin: 0 0 8px;
  font-size: 12px;

  @media ${MEDIA_LOW} {
    display: block;
  }
`;

const ForTouch = styled.span`
  display: none;
  @media (pointer: coarse) {
    display: inline;
  }
`;

const ForWindow = styled.span`
  @media (pointer: coarse) {
    display: none;
  }
`;

export const LowScreenHint: React.FC = () => (
  <Hint data-testid="low-screen-hint">
    <ForTouch>画面を縦にすると盤面と手札を同時に見られます</ForTouch>
    <ForWindow>ウィンドウの高さを 500px 以上にすると盤面と手札を同時に見られます</ForWindow>
  </Hint>
);
```

- [ ] **Step 5: 能力表示を情報の列で折り返す**

`layout-constants.ts` に足す:

```ts
/**
 * 情報の列の拒否理由／能力表示の枠（反復7 画面の寸法・設計書 §3.2）
 *
 * 能力表示は情報の列（320〜480px）では折り返す。最悪と思われる塔（支援2種と高台）で
 * 320px の文字の枠に約65〜86px（第4版の検証者の模型）。拒否理由の行を足して 104px を予約する。
 * Task 12 の E2E で、支援と高台つきの塔の能力表示がこの枠に収まることを測る。
 */
export const INSPECT_WRAP_SLOT_PX = 104;
```

`InspectPanel.tsx` の `Panel` から `flex-wrap: nowrap`・`height`・`overflow-x: auto`・`overflow-y: hidden`・`white-space: nowrap` を外し、`flex-wrap: wrap; row-gap: 2px; align-content: flex-start;` にする。コメントの「高さを固定し、チップは折り返さず横へ流す」を「情報の列の中で折り返す。高さは外側の枠（BoardInfoSlot）が予約する」に直す。

`BoardInfoSlot.tsx` の `Slot` の `height` を `${INSPECT_WRAP_SLOT_PX}px` に、`Hint` の `white-space: nowrap` を外す。（Task 4b の説明の行は Task 4c で消した。）**`InspectPanel.test.tsx` と `BoardInfoSlot.test.tsx` で `nowrap` や `INSPECT_ROW_HEIGHT_PX` を測っているテストは、新しい高さと折り返しに合わせて直す**（`grep -n "nowrap\|INSPECT_ROW_HEIGHT_PX\|BOARD_INFO_SLOT_HEIGHT_PX" src/features/ashen-rampart/presentation/*.test.tsx`）。

- [ ] **Step 6: 画面のグリッドを書く**

`StageView.tsx` の `Layout`・`Center` を次に置き換える（`Result`・`ActionButton` は残す）:

```tsx
/**
 * 戦闘画面（反復7 画面の寸法・設計書 §3.2・§3.4）
 *
 * 横並び: 100dvh のグリッド。上の帯と手札の帯は高さ固定、中央の行は minmax(0, 1fr)
 * （1fr のままだと最小値が auto になり、情報の列の中身に押し広げられて手札の帯が
 * 画面の外へ出る。第3版の検証者の模型で実測）。中央は「盤面の側｜情報の列（固定幅）」。
 * 縦1列: 文書のスクロールを許し、手札の帯を下端に固定（sticky）。盤面は表示領域の高さで頭打ち。
 * 低い画面: 縦1列だが手札の帯を固定しない。
 */
const Screen = styled.div`
  --top-band-h: ${TOP_BAND_STACKED_PX}px;
  --hand-band-h: ${handBandPx(STACKED_HAND_LAYOUT.wide.rows)}px;
  display: flex;
  flex-direction: column;
  background: ${COLORS.dominant};
  color: ${COLORS.secondary};

  @media ${MEDIA_STACKED_NARROW_HAND} {
    --hand-band-h: ${handBandPx(STACKED_HAND_LAYOUT.narrow.rows)}px;
  }

  @media ${MEDIA_SIDE_BY_SIDE} {
    --top-band-h: ${TOP_BAND_PX}px;
    --hand-band-h: ${HAND_BAND_PX}px;
    display: grid;
    height: 100dvh;
    grid-template-rows: var(--top-band-h) minmax(0, 1fr) var(--hand-band-h);
    grid-template-columns: minmax(0, 1fr) ${INFO_COLUMN_WIDTH};
    grid-template-areas:
      'top top'
      'board info'
      'hand hand';
  }
`;

const TopArea = styled.div`
  grid-area: top;
`;

/** 盤面の側。横並びでは幅も高さもグリッドで決まるので、ここにだけ container-type: size を付ける */
const BoardSide = styled.div`
  grid-area: board;
  position: relative;
  padding: ${BOARD_PADDING_PX}px;

  @media ${MEDIA_SIDE_BY_SIDE} {
    min-height: 0;
    container-type: size;
  }
`;

const BoardWrapper = styled.div`
  position: relative;
  margin: 0 auto;
  /* 縦1列: 幅いっぱい。ただし表示領域の高さから上の帯・手札の帯・余白を引いた高さで頭打ち */
  width: min(
    100%,
    calc((100dvh - var(--top-band-h) - var(--hand-band-h) - ${BOARD_PADDING_PX * 2}px) * ${BOARD_COLUMNS} / ${BOARD_ROWS}),
    ${BOARD_MAX_PX}px
  );

  @media ${MEDIA_LOW} {
    width: min(100%, ${BOARD_MAX_PX}px);
  }

  @media ${MEDIA_SIDE_BY_SIDE} {
    width: min(100cqw, calc(100cqh * ${BOARD_COLUMNS} / ${BOARD_ROWS}), ${BOARD_MAX_PX}px);
  }
`;

/** 決着は盤面の枠の上に重ねる（いまは凡例の下にあり、1280×720 では画面の外になる） */
const SettleOverlay = styled.div`
  position: absolute;
  inset: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  background: rgba(26, 22, 20, 0.72);
  z-index: 5;
`;

const InfoColumn = styled.div`
  grid-area: info;
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 8px 12px;
  box-sizing: border-box;

  /* 縦1列: 拒否理由／能力表示 → 理由 → 予告 → 敵（設計書 §3.4。拒否理由は盤面のすぐ下） */
  & > [data-testid='board-info-slot'] { order: 1; }
  & > [data-testid='life-loss-reason-slot'] { order: 2; }
  & > [data-testid='info-preview'] { order: 3; }
  & > [data-testid='info-enemies'] { order: 4; }
  & > [data-testid='info-more-below'] { order: 5; }

  @media ${MEDIA_SIDE_BY_SIDE} {
    min-height: 0;
    & > * { order: 0 !important; }
  }
`;

const HandAreaSlot = styled.div`
  grid-area: hand;
  position: sticky;
  bottom: 0;
  z-index: 4;

  @media ${MEDIA_LOW} {
    position: static;
  }
`;
```

JSX（`return` の中身）:

```tsx
    <Screen data-testid="ashen-rampart-layout" data-header-clearance={HEADER_CLEARANCE}>
      <TopArea>
        <BattleTopBand
          banner={banner}
          life={game.state.life}
          isDanger={game.state.life <= DANGER_LIFE}
          isLeaking={game.effects.some((e) => e.kind === 'leak')}
          isPaused={game.isPaused}
          onTogglePause={game.togglePause}
          runSeed={game.runSeed}
        />
      </TopArea>
      <BoardSide data-testid="board-side">
        <LowScreenHint />
        <LevyChoice options={game.levyOptions} onChoose={game.chooseLevy} disabled={isLevyBlocked} />
        <BattleAnnouncer message={game.announcement} />
        <BoardWrapper data-testid="board-wrapper">
          <BoardGrid … />
          <CountdownDisplay tick={game.state.tick} />
          {game.state.outcome !== 'playing' && (
            <SettleOverlay>
              <Result>…（いまの決着の中身をそのまま）…</Result>
            </SettleOverlay>
          )}
        </BoardWrapper>
      </BoardSide>
      <InfoColumn data-testid="info-column">
        <WavePreviewLine state={game.state} />
        <div data-testid="info-enemies">
          <StageEnemyList waves={game.state.waves} />
        </div>
        <div data-testid="info-more-below" />
        <LifeLossReasonLine reason={game.lifeLossReason} />
        <BoardInfoSlot … />
      </InfoColumn>
      <HandAreaSlot>
        <HandArea … />
      </HandAreaSlot>
    </Screen>
```

（`info-enemies` と `info-more-below` は Task 8 で `MoreBelowScroll` に置き換える。`info-enemies` の `div` には横並びで `flex: 1 1 0; min-height: 0; overflow-y: auto;` をこの Task で付けておく）

`useEffect(() => { window.scrollTo(0, 0); }, []);` を `StageView` に足す（コメント: 「デッキ構成を下までスクロールしてから始めると、縦1列では戦闘が途中から見える（設計書 §4.3）。ステージごとに key で作り直されるので、層が変わるたびにも先頭へ戻す」）。**既存の `StageView.test.tsx`・`ExpeditionView.test.tsx`・`AshenRampartGame.test.tsx` で jsdom の `window.scrollTo`（未実装のエラーを出す）が問題になったら、`src/setupTests.ts` を触らずに、各テストファイルの `beforeEach` で `jest.spyOn(window, 'scrollTo').mockImplementation(() => undefined)` する**（`setupTests.ts` は全テストに効く地雷。CLAUDE.md）。

`ExpeditionView.tsx` は変えない（`banner` はそのまま `StageView` に渡る）。

`BoardGrid.tsx` の `Frame` から `max-width: 720px;` を外す（盤面の上限は `BoardWrapper` の 864px が代わる。設計書 §3.2）。コメントも直す。

- [ ] **Step 7: 走らせて通ることを確かめる**

Run: `npx jest src/features/ashen-rampart/presentation/StageView.test.tsx src/features/ashen-rampart/presentation/BattleTopBand.test.tsx src/features/ashen-rampart/presentation/RunStatusBar.test.tsx src/features/ashen-rampart/presentation/InspectPanel.test.tsx src/features/ashen-rampart/presentation/BoardInfoSlot.test.tsx src/features/ashen-rampart/presentation/ExpeditionView.test.tsx src/features/ashen-rampart/presentation/AshenRampartGame.test.tsx src/features/ashen-rampart/presentation/BoardGrid.test.tsx`
Expected: PASS。`AshenRampartGame.test.tsx:189`（`ashen-rampart-layout` の `data-header-clearance`）が通ることを確かめる

- [ ] **Step 8: 型と lint**

Run: `npm run typecheck && npx eslint src/features/ashen-rampart/presentation --max-warnings 0`
Expected: エラー0

- [ ] **Step 9: コミット**

```bash
git add -A src/features/ashen-rampart/presentation/
git commit -m "feat(ashen-rampart): 戦闘画面を上の帯・盤面｜情報の列・手札の帯のグリッドに組み直す"
```

---

### Task 7: 手札の帯を6枠にし、簡略化の条件を広げる

> **2026-12-04 改訂（見た目の作り直しの後）**: 札に 36px の絵が入り、札の幅が広がった（2400px 幅の実測で枠 徹甲弩 277・火砲台 245・弩砲 241・業火 238・棘罠 224・魔力炉 209px）。もとの「1段階の簡略化（バッジと2つ目以降の数値を隠す）」では 1024〜約1260px・3列・360px の2列で札が切れる。本人の選択（設計書 §9 の5）で、**簡略化は「数値はコストだけ・バッジを隠す・絵を 28px」**にする。下の Step はこの改訂を反映した。

**Files:**
- Modify: `src/features/ashen-rampart/presentation/HandArea.tsx`・`HandArea.test.tsx`
- Modify: `src/features/ashen-rampart/presentation/layout-constants.ts`（簡略化のメディアクエリ）

**Interfaces:**
- Consumes: `HAND_SLOT_COUNT`・`STACKED_HAND_LAYOUT`・`MEDIA_SIDE_BY_SIDE`・`MEDIA_STACKED_NARROW_HAND`
- Produces:
  - `MEDIA_HAND_COMPACT: string`（簡略化する条件。`layout-constants.ts`）
  - `HAND_COMPACT_SIDE_BY_SIDE_MAX_WIDTH_PX: number`・`HAND_COMPACT_STACKED_MAX_WIDTH_PX: number`
  - `HandArea` の `Bar` に `data-testid="hand-band"`（Task 6 で付けたもの）、`Cards` に `data-slot-count={HAND_SLOT_COUNT}`

- [ ] **Step 1: 失敗するテストを書く**

`HandArea.test.tsx` に足す:

```tsx
describe('手札の帯の枠（画面の寸法の設計書 §3.2・§3.4）', () => {
  it('横並びの手札は HAND_LIMIT + 1 枠の格子（6枚目が2行目に回らない）', () => {
    render(<HandArea {...propsWithHand(6)} />);
    const cards = screen.getByRole('group', { name: '手札' });
    expect(cards).toHaveAttribute('data-slot-count', String(HAND_SLOT_COUNT));
    expect(appliedCssOf(cards)).toContain(`repeat(${HAND_SLOT_COUNT}, minmax(0, 1fr))`);
  });

  it('簡略化のとき、数値はコストだけ（1つ目の数値も隠す）・絵は 28px（本人の選択 2026-12-04）', () => {
    render(<HandArea {...propsWithHand(6)} />);
    const css = Array.from(document.querySelectorAll('style')).map((el) => el.textContent ?? '').join('');
    const mediaBlock = css.slice(css.indexOf(`@media ${MEDIA_HAND_COMPACT}{`));
    // 数値の要素（Stat）は1つ目も含めて隠れる。コスト（data-hand-cost）は残る
    const stat = document.querySelector('[data-hand-stat]');
    const statClass = Array.from(stat!.classList).find((name) => mediaBlock.includes(`.${name}`));
    expect(statClass).toBeDefined();
    expect(document.querySelector('[data-hand-cost]')).toHaveTextContent(/コスト/);
    expect(mediaBlock).toMatch(/width:28px;height:28px;/);
    expect(css).not.toContain('max-width: 480px)');
  });

  it('属性バッジは MEDIA_HAND_COMPACT のメディアクエリの中で隠れ、480px の古い条件は残らない', () => {
    render(<HandArea {...propsWithHand(6)} />);
    const badges = document.querySelector('[data-hand-badges="true"]');
    expect(badges).not.toBeNull();
    const className = Array.from(badges!.classList).find((name) => document.querySelector('style')?.textContent?.includes(`.${name}`));
    const css = Array.from(document.querySelectorAll('style')).map((el) => el.textContent ?? '').join('');
    const mediaBlock = css.slice(css.indexOf(`@media ${MEDIA_HAND_COMPACT}{`));
    expect(css.indexOf(`@media ${MEDIA_HAND_COMPACT}{`)).toBeGreaterThanOrEqual(0);
    expect(mediaBlock).toContain(`.${className}{display:none;}`);
    expect(css).not.toContain('max-width: 480px){.' + className);
  });
});
```

注: `Badges` に `data-hand-badges="true"` を足す（Step 4）。styled-components が出す CSS の空白の入り方（`{display:none;}` か `{display: none;}` か）は、Step 2 で失敗させたときの実際の `<style>` を見て表明を合わせる（期待値を実物に合わせるのはこの書式だけ）。`propsWithHand(n)` は既存の `HandArea.test.tsx` の props の作り方に合わせる（`grep -n "createCombatState\|hand:" HandArea.test.tsx`）。6枚の手札は `['reactor', 'ballista', 'ballista', 'cannon-tower', 'cannon-tower', 'piercer']` を `hand` に直接入れる。`appliedCssOf` はメディアクエリの中の宣言も返すので、`repeat(6, …)` が横並びのメディアクエリの中にあることまでは測れない（寸法は E2E で測る）。

- [ ] **Step 2: 走らせて失敗を確かめる**

Run: `npx jest src/features/ashen-rampart/presentation/HandArea.test.tsx`
Expected: FAIL

- [ ] **Step 3: 簡略化の閾値を仮に置く**

`layout-constants.ts`:

```ts
/**
 * 手札の札を簡略化する（数値はコストだけ・属性バッジを隠す・絵を 28px）条件（反復7 画面の寸法・設計書 §3.2・§3.4・§9 の5）
 *
 * 札に絵が入った後の実測（2400px）で、簡略化しない6枚が収まるのは約1718px（徹甲弩の枠 277px）。
 * 縦1列の3列は約863px まで要る。値は Step 7 の E2E で実測して決める。
 */
export const HAND_COMPACT_SIDE_BY_SIDE_MAX_WIDTH_PX = 1720;
export const HAND_COMPACT_STACKED_MAX_WIDTH_PX = 870;
// カンマの後に空白を入れない。styled-components（stylis）は出力でこの空白を消すので、
// 入れるとテストで CSS の文字列を探せない（検証2回目で実測）
export const MEDIA_HAND_COMPACT = [
  `(max-width: ${HAND_COMPACT_STACKED_MAX_WIDTH_PX}px)`,
  `${MEDIA_SIDE_BY_SIDE} and (max-width: ${HAND_COMPACT_SIDE_BY_SIDE_MAX_WIDTH_PX}px)`,
].join(',');
```

注: 縦1列で幅 701〜1023px のときは3列なので、1枠は約 (幅 − 余白)/3。701px で約220px あり足りる。

- [ ] **Step 4: 手札の帯を直す**

`HandArea.tsx`:
- `HAND_NARROW_MAX_WIDTH` を消す。`Stat` は**1つ目も含めてすべて** `@media ${MEDIA_HAND_COMPACT}` で隠す（`$isSecondary` の区別をやめる。各 `Stat` に `data-hand-stat`、コストの `span` に `data-hand-cost`）。`Badges` も同じメディアクエリで隠す。絵の縮小（`HandArt` の 28px。見た目の作り直しの Task 5 で 480px 以下に入れたもの）も同じ `MEDIA_HAND_COMPACT` に揃える。`HandArea.test.tsx` の `'@media (max-width: 480px){'` を測る既存テスト（232 行付近）は `MEDIA_HAND_COMPACT` に直す。コメントの「HAND_NARROW_MAX_WIDTH 以下でだけ隠す」を「MEDIA_HAND_COMPACT のときだけ隠す」に直す
- `Bar` に `height: var(--hand-band-h, ${HAND_BAND_PX}px); box-sizing: border-box;` を足す（`StageView` の `Screen` が変数を決める）
- `Cards` を格子にする:

```ts
const Cards = styled.div`
  display: grid;
  grid-template-columns: repeat(${STACKED_HAND_LAYOUT.wide.columns}, minmax(0, 1fr));
  grid-auto-rows: ${HAND_CARD_ROW_PX}px;
  gap: ${HAND_ROW_GAP_PX}px 8px;

  @media ${MEDIA_STACKED_NARROW_HAND} {
    grid-template-columns: repeat(${STACKED_HAND_LAYOUT.narrow.columns}, minmax(0, 1fr));
  }

  @media ${MEDIA_SIDE_BY_SIDE} {
    grid-template-columns: repeat(${HAND_SLOT_COUNT}, minmax(0, 1fr));
  }
`;
```

- `Card` の `min-width: 112px` を `min-width: 0` にし、`CardSlot` に `min-width: 0` を足す（格子の枠より広がらないように。中身が切れていないかは E2E の条件2で測る）
- `CardHead` に `min-width: 0; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;` は**付けない**（名前は削らない約束。切れたら E2E で赤になるのが正しい）
- `<Cards role="group" aria-label="手札" data-slot-count={HAND_SLOT_COUNT}>`、`<Badges data-hand-badges="true">`
- `<CooldownBar … data-overflow-decoration="true">`（わざと 3px はみ出す飾り。E2E の「中身が切れていない」から外す印。Task 1 の補助）
- 計測用に `CardHead` と `StatRow` に `data-hand-part="head"`・`data-hand-part="stats"` を付ける（Step 7 で中身の高さを測る）

- [ ] **Step 5: 走らせて通ることを確かめる**

Run: `npx jest src/features/ashen-rampart/presentation/HandArea.test.tsx`
Expected: PASS。既存の「`HAND_NARROW_MAX_WIDTH` 以下で隠す」を測るテストがあれば `MEDIA_HAND_COMPACT` に合わせて直す。

- [ ] **Step 6: 6枚の手札の固定値を探す**

`src/features/ashen-rampart/application/simulation/e2e-fixtures.manual.test.ts` を作る。**環境変数で止める**（`jest.config.js` に manual の除外は無い。既存の `axis-demand-gate.manual.test.ts` と同じ作り）:

```ts
/**
 * E2E の固定値を探す（ASHEN_RAMPART_E2E_FIXTURES=1 のときだけ走る）
 *
 * デッキは札の**名前**をキーにし、その挿入順で配列を組む。E2E はこの順で ＋ を押し
 * （DeckBuilder は押した順に配列へ足す）、山札は配列の順を元にシャッフルするので、
 * 順が違うと同じシードでも手札が変わる。
 */
const describeIfEnabled = process.env.ASHEN_RAMPART_E2E_FIXTURES === '1' ? describe : describe.skip;
```

1つ目の `it`（名前に「6枚」を含める。**簡略化しない側**＝徹甲弩が最も広い）:
1. デッキ = `{ 弩砲: 3, 徹甲弩: 3, 火砲台: 3, 魔力炉: 3 }`（名前 → id は `CARD_IDS` と `getCardDefinition(id).name` で引く）。`validateDeck` が通らなければ**止めて報告**（止まる分岐）
2. シード 1〜10,000 について、`startExpedition(cards, seed, createSeededRandom)` → `startStage(...)` で層1 の戦闘状態を作り（`StageView.test.tsx` 冒頭と同じ）、行動なしで `stepTick` を回す。**開始手札（3枚）に魔力炉が無いシードに限り**、`state.deck.hand.length === 6` になった最初の tick を記録する（6枚目が魔力炉になり、最も幅の広い5枚がそろう）。敗北より先に6枚にならなければ次のシード。見つからなければ**止めて報告**
3. `e2e/ashen-rampart/fixtures/six-card-hand.json` に `{ deck, seed, ticksToSixCards }` を書く

2つ目の `it`（名前に「6枚 簡略化」を含める。**簡略化した側**で最も広いのは名前の長い業火・棘罠）: デッキ `{ 業火: 3, 棘罠: 3, 徹甲弩: 3, 魔力炉: 3 }` で同じ手順。開始手札に魔力炉が無く、6枚の時点で業火と棘罠が両方あるシードを探し、`e2e/ashen-rampart/fixtures/six-card-hand-compact.json` に書く（`-t "6枚"` で両方走る）

`stepTick` の呼び方は `application/simulation/expedition-simulation.ts` を読んで合わせる。

（コントローラ）`ASHEN_RAMPART_E2E_FIXTURES=1 npx jest src/features/ashen-rampart/application/simulation/e2e-fixtures.manual.test.ts -t "6枚"`

- [ ] **Step 7: 閾値と札の段の高さを実測する**

**閾値を仮に置く前の状態で測る**: Step 3 の2つの閾値を一時的に `0` にし（簡略化が効かない）、ビルドして測る。札の段の高さは `grid-auto-rows` で固定されるので、**札のボタンの `scrollHeight`・`scrollWidth` と `clientHeight`・`clientWidth`** を測る。

`e2e/ashen-rampart/screen-layout.spec.ts` を作り、次の計測だけを先に入れる（Task 11 で表明を足していく）:

```ts
import { test, expect } from '@playwright/test';
import * as fs from 'fs';
import * as path from 'path';
import { advanceTicks, startExpedition, writeArtifact } from './layout-helpers';

const sixCardHand = JSON.parse(
  fs.readFileSync(path.join(__dirname, 'fixtures', 'six-card-hand.json'), 'utf8')
) as { deck: Record<string, number>; seed: string; ticksToSixCards: number };

const fixtureOf = (file: string) =>
  JSON.parse(fs.readFileSync(path.join(__dirname, 'fixtures', file), 'utf8')) as typeof sixCardHand;

const measureHand = async (page: import('@playwright/test').Page, widths: readonly number[], file = 'six-card-hand.json') => {
  const hand = fixtureOf(file);
  const rows: unknown[] = [];
  for (const width of widths) {
    const viewport = { width, height: width >= 1024 ? 720 : 900 };
    await page.setViewportSize(viewport);
    await startExpedition(page, { deck: hand.deck, seed: hand.seed, installClock: true });
    await advanceTicks(page, hand.ticksToSixCards + 1);
    rows.push({
      viewport,
      cards: await page.evaluate(() =>
        Array.from(document.querySelectorAll('[role="group"][aria-label="手札"] > *')).map((slot) => {
          const card = slot.querySelector('button');
          const parts = Array.from(card?.querySelectorAll('[data-hand-part]') ?? []);
          return {
            name: card?.getAttribute('aria-label'),
            slotWidth: slot.getBoundingClientRect().width,
            scrollWidth: card?.scrollWidth, clientWidth: card?.clientWidth,
            scrollHeight: card?.scrollHeight, clientHeight: card?.clientHeight,
            // 札は「絵｜文字の列（名前の行・数値の行）」の横並び。文字の列の高さと絵の高さの大きい方
            contentHeight: Math.max(
              parts.reduce((sum, part) => sum + part.getBoundingClientRect().height, 0),
              card?.querySelector('[data-testid^="card-art-"]')?.getBoundingClientRect().height ?? 0
            ),
          };
        })
      ),
    });
  }
  return rows;
};

const HAND_WIDTHS = [1720, 1600, 1440, 1280, 1262, 1100, 1024, 870, 800, 700, 600, 481, 400, 360] as const;

test('計測: 手札の札の中身（簡略化なし）', async ({ page }) => {
  const rows = await measureHand(page, HAND_WIDTHS);
  writeArtifact('2026-09-29-ashen-rampart-iteration7-screen-layout-hand-measure.json', rows);
  expect(rows).toHaveLength(HAND_WIDTHS.length);
});

test('計測: 手札の札の中身（簡略化あり）', async ({ page }) => {
  // 簡略化した側で最も広い手札（業火・棘罠）で測る
  const rows = await measureHand(page, HAND_WIDTHS, 'six-card-hand-compact.json');
  writeArtifact('2026-09-29-ashen-rampart-iteration7-screen-layout-hand-measure-compact.json', rows);
  expect(rows).toHaveLength(HAND_WIDTHS.length);
});
```

（コントローラ）閾値を `0` にしたビルドで1本目だけ:

```bash
npm run build
ASHEN_LAYOUT_OUT=$(pwd)/docs/superpowers/specs CI=1 PLAYWRIGHT_BROWSERS_PATH=$PW npx playwright test e2e/ashen-rampart/screen-layout.spec.ts -g "計測: 手札の札の中身（簡略化なし）" --retries=0
```

JSON を読み、次を決めて `layout-constants.ts` を直す（一時的な `0` を戻す）:
- `HAND_COMPACT_SIDE_BY_SIDE_MAX_WIDTH_PX`: 横並びの幅で、どれかの札が `scrollWidth > clientWidth` か `scrollHeight > clientHeight` になる最大の幅。1440 でも切れるなら幅を足して測り直す
- `HAND_COMPACT_STACKED_MAX_WIDTH_PX`: 同じ考えで縦1列（481〜1023px）
- `HAND_CARD_ROW_PX`: 札の段は `grid-auto-rows` と `align-items: stretch` で約50px に固定されるので、札の `scrollHeight` は 50 未満にならない。**中身の高さ（`[data-hand-part]` の2つの高さの合計＋札の上下の余白 12px＋間 2px＋線 2px）**の最大値で決める（50 と違えば直し、`layout-constants.test.ts` の期待値も直す）

（コントローラ）閾値を戻したビルドで2本目を走らせ（`-g "計測: 手札の札の中身（簡略化あり）"`）、**簡略化した状態でどの幅でも切れていない**ことを確かめる（360px の2列を含む）。切れていれば止めて報告する（本人の選んだ「コストだけ」でも足りない）。`e2e/ashen-rampart/hand-height.spec.ts` の `HAND_CARD_ROW_PX` の写しと 360 の `maxRows`（今は2）も、決めた値と格子の段に合わせて直す。

決めた値と根拠（JSON のファイル名）を定数のコメントに書く。

- [ ] **Step 8: コミット**

```bash
git add src/features/ashen-rampart/presentation/ src/features/ashen-rampart/application/simulation/e2e-fixtures.manual.test.ts e2e/ashen-rampart/ docs/superpowers/specs/*hand-measure*.json
git commit -m "feat(ashen-rampart): 手札の帯を6枠の格子にし、狭いときは数値をコストだけにする"
```

---

### Task 8: 敵の欄の中だけのスクロールと「続きがあります」

**Files:**
- Create: `src/features/ashen-rampart/presentation/MoreBelowScroll.tsx`・`MoreBelowScroll.test.tsx`
- Modify: `src/features/ashen-rampart/presentation/StageView.tsx`（`info-enemies`・`info-more-below` を置き換える）

**Interfaces:**
- Consumes: `MORE_BELOW_LINE_PX`・`MEDIA_SIDE_BY_SIDE`
- Produces:
  - `MoreBelowScroll: React.FC<{ children: React.ReactNode; scrollTestId: string; hintTestId: string }>`（フラグメントで「スクロールする欄」と「続きの行」の2つを返す。`InfoColumn` の子として並ぶ）
  - `MORE_BELOW_TEXT = '続きがあります（下へ）'`
  - `isMoreBelow(el: { scrollTop: number; clientHeight: number; scrollHeight: number }): boolean`（1px の許容）

- [ ] **Step 1: 失敗するテストを書く**

```tsx
// MoreBelowScroll.test.tsx
import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import { MoreBelowScroll, MORE_BELOW_TEXT, isMoreBelow } from './MoreBelowScroll';

const setSize = (el: HTMLElement, size: { scrollHeight: number; clientHeight: number; scrollTop?: number }) => {
  Object.defineProperty(el, 'scrollHeight', { configurable: true, value: size.scrollHeight });
  Object.defineProperty(el, 'clientHeight', { configurable: true, value: size.clientHeight });
  Object.defineProperty(el, 'scrollTop', { configurable: true, writable: true, value: size.scrollTop ?? 0 });
};

describe('isMoreBelow', () => {
  it('下に隠れた中身があるときだけ真（1px の許容）', () => {
    expect(isMoreBelow({ scrollTop: 0, clientHeight: 100, scrollHeight: 150 })).toBe(true);
    expect(isMoreBelow({ scrollTop: 50, clientHeight: 100, scrollHeight: 150 })).toBe(false);
    expect(isMoreBelow({ scrollTop: 49, clientHeight: 100, scrollHeight: 150 })).toBe(false);
    expect(isMoreBelow({ scrollTop: 0, clientHeight: 100, scrollHeight: 100 })).toBe(false);
  });
});

describe('MoreBelowScroll（画面の寸法の設計書 §3.2）', () => {
  const renderIt = () =>
    render(
      <MoreBelowScroll scrollTestId="info-enemies" hintTestId="info-more-below">
        <p>中身</p>
      </MoreBelowScroll>
    );

  it('続きの行は常に DOM にあり、隠れた中身が無いときは visibility: hidden', () => {
    renderIt();
    const hint = screen.getByTestId('info-more-below');
    expect(hint).toHaveTextContent(MORE_BELOW_TEXT);
    expect(hint).toHaveStyle({ visibility: 'hidden' });
  });

  it('スクロールすると判定し直し、一番下で隠れる', () => {
    renderIt();
    const box = screen.getByTestId('info-enemies');
    setSize(box, { scrollHeight: 150, clientHeight: 100, scrollTop: 0 });
    fireEvent.scroll(box);
    expect(screen.getByTestId('info-more-below')).toHaveStyle({ visibility: 'visible' });
    setSize(box, { scrollHeight: 150, clientHeight: 100, scrollTop: 50 });
    fireEvent.scroll(box);
    expect(screen.getByTestId('info-more-below')).toHaveStyle({ visibility: 'hidden' });
  });

  it('欄は枠の中のスクロールを許す印を持つ（E2E の条件2の例外）', () => {
    renderIt();
    expect(screen.getByTestId('info-enemies')).toHaveAttribute('data-scroll-allowed', 'true');
  });
});
```

- [ ] **Step 2: 走らせて失敗を確かめる**

Run: `npx jest src/features/ashen-rampart/presentation/MoreBelowScroll.test.tsx`
Expected: FAIL

- [ ] **Step 3: 書く**

```tsx
// MoreBelowScroll.tsx
/**
 * 灰燼の城壁 - 欄の中だけのスクロールと「続きがあります」（反復7 画面の寸法・設計書 §3.2）
 *
 * 情報の列が高さに収まらないときは、敵の一覧の欄だけ列の中でスクロールする（ユーザー決定 (ア)）。
 * 本人の不満の中心は「下にあるものに気付かない」だったので、スクロールバーの有無だけに頼らず
 * 欄の外（すぐ下）に「続きがあります」を出す。行の高さは常に予約し、visibility で出し入れする
 * （出し入れで欄の高さが揺れない）。
 */
import React, { useCallback, useEffect, useRef, useState } from 'react';
import styled from 'styled-components';
import { MEDIA_SIDE_BY_SIDE, MORE_BELOW_LINE_PX } from './layout-constants';
import { COLORS } from './theme';

export const MORE_BELOW_TEXT = '続きがあります（下へ）';
/** 最後までスクロールしたかの判定の許容（小数の丸めで 1px 残ることがある） */
const BOTTOM_TOLERANCE_PX = 1;

export const isMoreBelow = (el: { scrollTop: number; clientHeight: number; scrollHeight: number }): boolean =>
  el.scrollTop + el.clientHeight < el.scrollHeight - BOTTOM_TOLERANCE_PX;

const ScrollBox = styled.div`
  @media ${MEDIA_SIDE_BY_SIDE} {
    flex: 1 1 0;
    min-height: 0;
    overflow-y: auto;
  }
`;

const Hint = styled.p<{ $shown: boolean }>`
  margin: 0;
  height: ${MORE_BELOW_LINE_PX}px;
  line-height: ${MORE_BELOW_LINE_PX}px;
  font-size: 11px;
  color: ${COLORS.opportunity};
  visibility: ${({ $shown }) => ($shown ? 'visible' : 'hidden')};
`;

interface Props {
  children: React.ReactNode;
  scrollTestId: string;
  hintTestId: string;
}

export const MoreBelowScroll: React.FC<Props> = ({ children, scrollTestId, hintTestId }) => {
  const boxRef = useRef<HTMLDivElement>(null);
  const [isShown, setIsShown] = useState(false);
  const recheck = useCallback(() => {
    const box = boxRef.current;
    if (box) setIsShown(isMoreBelow(box));
  }, []);

  useEffect(() => {
    recheck();
    const box = boxRef.current;
    if (!box || typeof ResizeObserver === 'undefined') return undefined;
    const observer = new ResizeObserver(recheck);
    observer.observe(box);
    Array.from(box.children).forEach((child) => observer.observe(child));
    return () => observer.disconnect();
  }, [recheck]);

  return (
    <>
      <ScrollBox ref={boxRef} data-testid={scrollTestId} data-scroll-allowed="true" onScroll={recheck}>
        {children}
      </ScrollBox>
      <Hint data-testid={hintTestId} $shown={isShown} aria-hidden={!isShown}>
        {MORE_BELOW_TEXT}
      </Hint>
    </>
  );
};
```

注: 中身（敵の行）が増えたときに子要素の追加を拾うには、子要素の ResizeObserver では足りない（新しい子を observe していない）。**中身の高さの変化は `ScrollBox` の内側に1つのラッパー `div` を置き、そのラッパーだけを observe する**形に直してよい（その場合テストの `setSize` はスクロールする箱に対して行うのでそのまま通る）。

`StageView.tsx` の `<div data-testid="info-enemies">…</div><div data-testid="info-more-below" />` を次に置き換える:

```tsx
        <MoreBelowScroll scrollTestId="info-enemies" hintTestId="info-more-below">
          <StageEnemyList waves={game.state.waves} />
        </MoreBelowScroll>
```

- [ ] **Step 4: 走らせて通ることを確かめる**

Run: `npx jest src/features/ashen-rampart/presentation/MoreBelowScroll.test.tsx src/features/ashen-rampart/presentation/StageView.test.tsx`
Expected: PASS

- [ ] **Step 5: コミット**

```bash
git add src/features/ashen-rampart/presentation/
git commit -m "feat(ashen-rampart): 敵の欄だけ列の中でスクロールし、隠れた中身があれば「続きがあります」を出す"
```

---

### Task 9: デッキ構成の残り枚数と足元の帯

**Files:**
- Create: `src/features/ashen-rampart/presentation/deck-count-text.ts`・`deck-count-text.test.ts`
- Modify: `src/features/ashen-rampart/presentation/DeckCardRow.tsx`・`DeckCardRow.test.tsx`
- Modify: `src/features/ashen-rampart/presentation/DeckBuilder.tsx`・`DeckBuilder.test.tsx`

**Interfaces:**
- Produces:
  - `deckRemainingText(count: number, size: number): string`（「あと N 枚」「12枚そろいました」「N 枚多い」）
  - `copiesText(count: number, max: number): string`（`2 / 3`）
  - `DeckCardRow` の数字は `data-testid="copies-<cardId>"`・`aria-label="<名前> <count>枚 / 上限<max>枚"`、上限で「上限」を添える
  - `DeckBuilder` の足元に `data-testid="deck-remaining"`（`aria-live="polite"`）と `data-testid="deck-preview-slot"`（高さ 40px 予約）

- [ ] **Step 1: 文言の失敗するテストを書く**

```ts
// deck-count-text.test.ts
import { deckRemainingText, copiesText } from './deck-count-text';

describe('デッキの残り枚数の文言（画面の寸法の設計書 §4.2）', () => {
  it('足りないときは「あと N 枚」', () => {
    expect(deckRemainingText(9, 12)).toBe('あと3枚');
    expect(deckRemainingText(0, 12)).toBe('あと12枚');
  });
  it('ちょうどのときは「12枚そろいました」', () => {
    expect(deckRemainingText(12, 12)).toBe('12枚そろいました');
  });
  it('多いときは「N 枚多い」（＋ は12枚で止まらない）', () => {
    expect(deckRemainingText(14, 12)).toBe('2枚多い');
  });
  it('札ごとは「入れた枚数 / 上限」（本人の選んだ形）', () => {
    expect(copiesText(2, 3)).toBe('2 / 3');
  });
});
```

- [ ] **Step 2: 走らせて失敗を確かめる → 書く → 通す**

Run: `npx jest src/features/ashen-rampart/presentation/deck-count-text.test.ts` → FAIL

```ts
// deck-count-text.ts
/**
 * 灰燼の城壁 - デッキ構成の残り枚数の文言（反復7 画面の寸法・設計書 §4.2）
 *
 * 本人の言葉: 「残り枚数と追加したデッキの数がいまいちわかりにくかった」。
 * 残り枚数はデッキ全体と札ごとの両方。札ごとは `2 / 3`（本人が選んだ形）。
 */
export const deckRemainingText = (count: number, size: number): string => {
  if (count < size) return `あと${size - count}枚`;
  if (count === size) return `${size}枚そろいました`;
  return `${count - size}枚多い`;
};

export const copiesText = (count: number, max: number): string => `${count} / ${max}`;
```

Run → PASS

- [ ] **Step 3: 札の行の失敗するテストを書く**

`DeckCardRow.test.tsx` に足す:

```tsx
describe('入れた枚数 / 上限（画面の寸法の設計書 §4.2）', () => {
  it('数字は「入れた枚数 / 上限」で、読み上げにも枚数と上限が入る', () => {
    render(<DeckCardRow cardId="ballista" count={2} onAdd={jest.fn()} onRemove={jest.fn()} />);
    const copies = screen.getByTestId('copies-ballista');
    expect(copies).toHaveTextContent('2 / 3');
    expect(copies).toHaveAccessibleName('弩砲 2枚 / 上限3枚');
    expect(screen.queryByText('上限')).toBeNull();
  });

  it('上限に達すると「上限」と文字で添える（色だけに頼らない）', () => {
    render(<DeckCardRow cardId="ballista" count={3} onAdd={jest.fn()} onRemove={jest.fn()} />);
    expect(screen.getByText('上限')).toBeInTheDocument();
  });
});
```

`DeckBuilder.test.tsx` に足す:

```tsx
describe('デッキ全体の残り（画面の寸法の設計書 §4.2）', () => {
  it('札を足す・減らすたびに「あと N 枚」が変わる', () => {
    render(<DeckBuilder onStart={jest.fn()} />);
    const remaining = screen.getByTestId('deck-remaining');
    expect(remaining).toHaveTextContent('あと12枚');
    expect(remaining).toHaveAttribute('aria-live', 'polite');
    fireEvent.click(screen.getByRole('button', { name: '弩砲 を1枚増やす' }));
    expect(remaining).toHaveTextContent('あと11枚');
    fireEvent.click(screen.getByRole('button', { name: '弩砲 を1枚減らす' }));
    expect(remaining).toHaveTextContent('あと12枚');
  });

  it('足元に段階3 の予告の欄を 40px 予約する', () => {
    render(<DeckBuilder onStart={jest.fn()} />);
    expect(appliedValueOf(screen.getByTestId('deck-preview-slot'), 'height')).toBe('40px');
  });

  it('画面の最低の高さを 70vh に固定しない（他の画面と揃える）', () => {
    render(<DeckBuilder onStart={jest.fn()} />);
    expect(appliedValueOf(screen.getByTestId('ashen-rampart-deckbuilder-layout'), 'min-height')).toBeUndefined();
  });
});
```

- [ ] **Step 4: 走らせて失敗を確かめる**

Run: `npx jest src/features/ashen-rampart/presentation/DeckCardRow.test.tsx src/features/ashen-rampart/presentation/DeckBuilder.test.tsx`
Expected: FAIL

- [ ] **Step 5: 書く**

`DeckCardRow.tsx` の `<span>{count}</span>` を次に置き換える:

```tsx
        <span data-testid={`copies-${cardId}`} aria-label={`${card.name} ${count}枚 / 上限${maxCopiesOf(cardId)}枚`}>
          {copiesText(count, maxCopiesOf(cardId))}
        </span>
        {count >= maxCopiesOf(cardId) && <LimitTag>上限</LimitTag>}
```

（`LimitTag` は `font-size: 11px; color: ${COLORS.opportunity};` の `span`。＋ ボタンの後ろに置く）

`DeckBuilder.tsx`:
- `Layout` から `min-height: 70vh;` を消す
- `Footer` に `@media ${MEDIA_LOW} { position: static; }` を足す（コメント: 「低い画面では足元の帯を固定しない。予告の欄と残り枚数を足すと帯が高くなり、低い画面の大半を覆う（設計書 §4.1）」）
- `Footer` の `<strong>{cards.length} / {DECK_SIZE}</strong>` の後に `<span data-testid="deck-remaining" aria-live="polite">{deckRemainingText(cards.length, DECK_SIZE)}</span>` を足す
- `Footer` の先頭に `<PreviewSlot data-testid="deck-preview-slot" aria-hidden="true" />` を足す（`const PreviewSlot = styled.div\` flex-basis: 100%; height: 40px; \``。コメント: 「段階3 の予告の欄（親 §5.3）。いまは空で高さだけ予約する」）

Run: `npx jest src/features/ashen-rampart/presentation/DeckCardRow.test.tsx src/features/ashen-rampart/presentation/DeckBuilder.test.tsx src/features/ashen-rampart/presentation/deck-count-text.test.ts`
Expected: PASS。既存のテストで `{count}` だけの数字を読んでいるものがあれば `2 / 3` の形に直す。

- [ ] **Step 6: コミット**

```bash
git add src/features/ashen-rampart/presentation/
git commit -m "feat(ashen-rampart): デッキ構成に札ごとの「入れた枚数 / 上限」とデッキ全体の「あと N 枚」を出す"
```

---

### Task 10: 獲得・結果・開始説明の枠

**Files:**
- Modify: `src/features/ashen-rampart/presentation/ExpeditionView.tsx`・`ExpeditionView.test.tsx`
- Modify: `src/features/ashen-rampart/presentation/ExpeditionSummary.tsx`・`ExpeditionSummary.test.tsx`
- Modify: `src/features/ashen-rampart/presentation/StartOverlay.tsx`

**Interfaces:**
- Produces:
  - 結果画面: `data-testid="summary-body"`（`data-scroll-allowed="true"`・枠の中でスクロール）と `data-testid="summary-actions"`（固定の帯。記録後の4つのボタン）
  - 開始説明: `position: fixed` の重ね表示。重ねている間、下の結果画面の包みに `inert`

- [ ] **Step 1: 失敗するテストを書く**

`ExpeditionSummary.test.tsx` に足す:

```tsx
it('記録した後の操作はスクロールする本文の外の固定の帯に並ぶ（設計書 §5）', () => {
  renderSummary(failedAtTier2());
  fireEvent.change(screen.getByLabelText(/遠征の振り返りを記録する/), { target: { value: 'メモ' } });
  fireEvent.click(screen.getByRole('button', { name: '記録する' }));
  const actions = screen.getByTestId('summary-actions');
  const body = screen.getByTestId('summary-body');
  expect(body.contains(actions)).toBe(false);
  ['同じデッキで別のシードに挑む', 'デッキを組み直す', '説明をもう一度見る'].forEach((name) => {
    expect(within(actions).getByRole('button', { name })).toBeInTheDocument();
  });
  expect(body).toHaveAttribute('data-scroll-allowed', 'true');
});
```

`AshenRampartGame.test.tsx` の「結果画面の『説明をもう一度見る』でブリーフィングが出て、閉じると結果画面へ戻る」（471行付近）の後に足す。手順は同じテストの補助（`startRunning`・`advanceUntilExpeditionEnds`・`submitExpeditionNote`）をそのまま使う:

```tsx
it('結果画面から説明を開くと、下の結果画面は inert になり、閉じると外れる（設計書 §5）', () => {
  render(<AshenRampartGame />);
  startRunning();
  advanceUntilExpeditionEnds();
  submitExpeditionNote();
  expect(screen.getByTestId('ashen-rampart-expedition-summary').closest('[inert]')).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: '説明をもう一度見る' }));
  expect(screen.getByTestId('ashen-rampart-start-overlay')).toBeInTheDocument();
  expect(screen.getByTestId('ashen-rampart-expedition-summary').closest('[inert]')).not.toBeNull();
  fireEvent.click(screen.getByRole('button', { name: '開始' }));
  expect(screen.getByTestId('ashen-rampart-expedition-summary').closest('[inert]')).toBeNull();
});
```

- [ ] **Step 2: 走らせて失敗を確かめる**

Run: `npx jest src/features/ashen-rampart/presentation/ExpeditionSummary.test.tsx src/features/ashen-rampart/presentation/AshenRampartGame.test.tsx -t "固定の帯|inert"`
Expected: FAIL

- [ ] **Step 3: 書く**

`ExpeditionSummary.tsx`:
- `Layout` を `display: grid; grid-template-rows: auto minmax(0, 1fr) auto; height: 100dvh; box-sizing: border-box;` にし、`min-height: 70vh` を消す
- `<h2>` → `<Body data-testid="summary-body" data-scroll-allowed="true">`（`overflow-y: auto; min-height: 0;`。中身: 記録のフォーム・フィードバック・獲得した札・コピーの結果）→ `<Actions data-testid="summary-actions">`（記録後だけ中身。コピー・再挑戦・組み直す・説明の4つ。記録前は空で高さ 0）
- コメント: 「記録した後の操作がスクロールの中に入ると、記録した後に画面の外へ出うる（第3版の検証 16）」

`StartOverlay.tsx` の `Panel`:
- `min-height: 60vh` を消し、`position: fixed; inset: 0; z-index: 20; overflow-y: auto; box-sizing: border-box;` を足す
- コメント: 「他の画面の上に重ねる。重ねないと結果画面と縦に積まれて 200dvh になる（設計書 §5）」

`ExpeditionView.tsx`:
- 結果画面の分岐で `<ExpeditionSummary …/>` を `<div inert={isBriefingShown}>…</div>` で包む（React 19 は `inert` を真偽値で受ける。型エラーが出たら `inert={isBriefingShown ? true : undefined}`）
- `OfferLayout` の `min-height: 70vh` を `height: 100dvh; box-sizing: border-box; overflow-y: auto;` にする

- [ ] **Step 4: 走らせて通ることを確かめる**

Run: `npx jest src/features/ashen-rampart/presentation/ExpeditionSummary.test.tsx src/features/ashen-rampart/presentation/ExpeditionView.test.tsx src/features/ashen-rampart/presentation/AshenRampartGame.test.tsx`
Expected: PASS

- [ ] **Step 5: 全体の単体テスト・型・lint（コントローラ）**

`useAshenRampartGame.test.ts` の全体もここで走る（Task 3 で `-t` に絞った分）。

Run: `npm run typecheck && npm run lint:ci && npm test`
Expected: すべて緑

- [ ] **Step 6: コミット**

```bash
git add src/features/ashen-rampart/presentation/
git commit -m "feat(ashen-rampart): 獲得・結果・開始説明を表示領域の枠に入れ、結果の操作を固定の帯に置く"
```

---

### Task 11: E2E — 1280×720 の各時点（層1）

**Files:**
- Modify: `e2e/ashen-rampart/screen-layout.spec.ts`

**Interfaces:**
- Consumes: Task 1 の補助、Task 6〜10 の testid

- [ ] **Step 1: 表明を書く**

`screen-layout.spec.ts` に足す:

```ts
import type { Page } from '@playwright/test';
import { boxOf, clickEnemyOnBoard, expectClickable, expectEachFullyVisible, expectFullyVisible, NOTICE_STORAGE_KEY, WIDEST_HAND_SEED } from './layout-helpers';

const INFO_SLOTS = ['info-preview', 'info-enemies', 'life-loss-reason-slot', 'board-info-slot'] as const;

const snapshotOf = async (page: Page) => ({
  board: await boxOf(page, '[data-testid="board-wrapper"]'),
  hand: await boxOf(page, '[data-testid="hand-band"]'),
  ...Object.fromEntries(
    await Promise.all(INFO_SLOTS.map(async (id) => [id, await boxOf(page, `[data-testid="${id}"]`)] as const))
  ),
});

const expectBattleVisible = async (page: Page): Promise<void> => {
  for (const id of ['board-wrapper', 'info-preview', 'info-enemies', 'life-loss-reason-slot', 'board-info-slot']) {
    await expectFullyVisible(page, page.getByTestId(id));
  }
  await expectEachFullyVisible(page, page.getByRole('group', { name: '手札' }).locator(':scope > *'));
  await expectFullyVisible(page, page.getByRole('button', { name: /一時停止|再開/ }));
};

test.describe('1280×720（画面の寸法の設計書 §7.1）', () => {
  test.use({ viewport: { width: 1280, height: 720 } });

  test('デッキ構成: 開いた時点と一番下までスクロールした後に、開始ボタンと足元の帯が画面の中', async ({ page }) => {
    // startExpedition は開始まで進めるので、ここではデッキ構成だけを開く
    await page.addInitScript((key) => localStorage.setItem(key, 'true'), NOTICE_STORAGE_KEY);
    await page.goto('/ashen-rampart');
    await page.getByRole('button', { name: /速攻型 を読み込む/ }).click();
    await expectFullyVisible(page, page.getByRole('button', { name: 'この構成で始める' }));
    await expectFullyVisible(page, page.getByTestId('deck-remaining'));
    await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
    await expectFullyVisible(page, page.getByRole('button', { name: 'この構成で始める' }));
    await expectFullyVisible(page, page.getByTestId('deck-remaining'));
  });

  test('戦闘: 開始直後・札を選択・敵の能力表示で画面の中、時点の間で 0px', async ({ page }) => {
    await startExpedition(page, { seed: WIDEST_HAND_SEED, scrollDeckToBottom: true, installClock: true });
    expect(await page.evaluate(() => window.scrollY)).toBe(0);
    const snapshots = [await snapshotOf(page)];
    await expectBattleVisible(page);
    // 層1 は敵の種類が少ないので、敵の欄はスクロールしない（全行と注記が見える）
    expect(await page.getByTestId('info-enemies').evaluate((el) => el.scrollHeight <= el.clientHeight + 1)).toBe(true);
    await expect(page.getByTestId('info-more-below')).toHaveCSS('visibility', 'hidden');

    await page.getByRole('button', { name: /弩砲 コスト2/ }).click();
    snapshots.push(await snapshotOf(page));
    await expectBattleVisible(page);

    await page.getByRole('button', { name: /弩砲 コスト2/ }).click(); // 選択を外す
    // 層1 の最初の波は雑兵（北）。tick 60〜180 は経路の上にいる（tick 約200 で砦に届く）
    await advanceTicks(page, 100);
    await clickEnemyOnBoard(page, '雑兵');
    await expect(page.getByTestId('enemy-inspect-panel')).toBeVisible();
    snapshots.push(await snapshotOf(page));
    await expectBattleVisible(page);

    for (const key of Object.keys(snapshots[0]!)) {
      for (const prop of ['top', 'height'] as const) {
        const values = snapshots.map((s) => (s as Record<string, { top: number; height: number }>)[key]![prop]);
        expect(Math.max(...values) - Math.min(...values), `${key}.${prop}`).toBe(0);
      }
    }
    const board = snapshots.map((s) => s.board);
    expect(new Set(board.map((b) => b.width)).size).toBe(1);
    expect(await page.evaluate(() => document.documentElement.scrollHeight <= innerHeight)).toBe(true);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    await expectClickable(page.getByRole('button', { name: /一時停止|再開/ }));
  });

  test('戦闘: 手札が5枚になった時点', async ({ page }) => {
    await startExpedition(page, { seed: WIDEST_HAND_SEED, installClock: true });
    const cards = page.getByRole('group', { name: '手札' }).locator(':scope > *');
    for (let i = 0; i < 60 && (await cards.count()) < 5; i += 1) await advanceTicks(page, 10);
    expect(await cards.count()).toBeGreaterThanOrEqual(5);
    await expectBattleVisible(page);
  });

  test('戦闘: 徴発（LevyChoice）は描画されない（設計書 §3.2）', async ({ page }) => {
    await startExpedition(page, { seed: WIDEST_HAND_SEED });
    await expect(page.getByText(/徴発/)).toHaveCount(0);
  });

  test('戦闘・決着と遠征の結果: 無配置の敗北で到達し、決着のボタン・記録の操作が画面の中', async ({ page }) => {
    await startExpedition(page, { installClock: true });
    await advanceTicks(page, 1_300);
    const settle = page.getByRole('button', { name: '遠征の結果へ' });
    await expectFullyVisible(page, settle);
    await expectClickable(settle);
    await settle.click();
    await expectFullyVisible(page, page.getByLabel(/遠征の振り返りを記録する/));
    await expectFullyVisible(page, page.getByRole('button', { name: '記録する' }));
    await page.getByLabel(/遠征の振り返りを記録する/).fill('E2E');
    await page.getByRole('button', { name: '記録する' }).click();
    for (const name of ['同じデッキで別のシードに挑む', 'デッキを組み直す', '説明をもう一度見る']) {
      await expectFullyVisible(page, page.getByRole('button', { name }));
    }
    await page.getByRole('button', { name: '説明をもう一度見る' }).click();
    await expectFullyVisible(page, page.getByRole('button', { name: '開始' }));
    // 1回の Tab では inert が無くても文書の外へ出るので、一巡以上押して一度も入らないことを見る
    const focusables = await page.evaluate(() => document.querySelectorAll('button, textarea, input, a[href]').length);
    for (let i = 0; i < focusables + 2; i += 1) {
      await page.keyboard.press('Tab');
      const inSummary = await page.evaluate(() =>
        Boolean(document.activeElement?.closest('[data-testid="ashen-rampart-expedition-summary"]'))
      );
      expect(inSummary, `Tab ${i + 1} 回目`).toBe(false);
    }
  });
});
```

（開始説明の「開始」の時点は `startExpedition` の中でクリックする前に測れないので、次の1本を足す）

```ts
  test('開始説明: 「開始」が画面の中', async ({ page }) => {
    await page.addInitScript((key) => {
      localStorage.setItem(key, 'true');
      localStorage.removeItem('ashen-rampart:briefing-seen-v1');
    }, NOTICE_STORAGE_KEY);
    await page.goto('/ashen-rampart');
    await page.getByRole('button', { name: /速攻型 を読み込む/ }).click();
    await page.getByRole('button', { name: 'この構成で始める' }).click();
    await expectFullyVisible(page, page.getByRole('button', { name: '開始' }));
  });
```

注:
- 無配置の敗北まで 1,300 tick で足りることは確かめ済み（2026-09-29。`runFor(130000)` で約2秒）
- 徴発の検査の文字「徴発」は、デッキ構成の画面では一覧に出ない（retired）。戦闘画面の開始説明の文にも無いことを `grep -n "徴発" src/features/ashen-rampart/presentation/StartOverlay.tsx` で確かめてから書く。あれば、盤面の側（`board-side`）の中に限って数える
- 獲得3択の時点は Task 12 の台本で到達するので、ここでは測らない
- **1280×720 で手札の帯が画面に入らず、原因が外枠の余白（`GamePageWrapper` など）なら止めて報告する**（止まる分岐）

- [ ] **Step 2: 走らせる（コントローラ）**

```bash
npm run build
CI=1 PLAYWRIGHT_BROWSERS_PATH=$PW npx playwright test e2e/ashen-rampart/screen-layout.spec.ts --grep-invert "計測" --retries=0
```

Expected: PASS。赤なら、どの要素のどの条件（範囲外・切れ・覆い・0px）かをメッセージで読み、製品のコードを直す（テストの閾値を緩めない）。

- [ ] **Step 3: コミット**

```bash
git add e2e/ashen-rampart/screen-layout.spec.ts src/features/ashen-rampart/presentation/
git commit -m "test(ashen-rampart): 1280×720 の戦闘・決着・結果・開始説明が画面の中にあることを E2E で測る"
```

---

### Task 12: E2E — 城下（6種）・6枚の手札・獲得3択・能力表示の最長

**Files:**
- Modify: `src/features/ashen-rampart/application/simulation/e2e-fixtures.manual.test.ts`（Task 7 で作ったもの）
- Create: `e2e/ashen-rampart/fixtures/reach-castle-town.json`
- Modify: `e2e/ashen-rampart/screen-layout.spec.ts`

**Interfaces:**
- Consumes: `startExpedition`（`application/use-cases/start-expedition.ts`）・`stepTick`・`drawStages`・`expedition-simulation.ts` の戦略、Task 7 の `six-card-hand.json`（`{ deck: Record<string, number>; seed: string; ticksToSixCards: number }`）
- Produces:
  - `reach-castle-town.json`: `{ deck: Record<string, number>; seed: string; stages: Array<{ actions: Array<{ tick: number; cardName: string; cell: { x: number; y: number } }>; offerCardName?: string }> }`

- [ ] **Step 1: 城下へ到達する台本を探す**

`e2e-fixtures.manual.test.ts` に2つ目の `it`（名前に「城下」を含める）を足す。先に次を読む: `application/use-cases/start-expedition.ts`・`application/simulation/expedition-simulation.ts`・`expedition-replay.test.ts`。

1. デッキは名前をキーにした挿入順の配列（Task 7 Step 6 と同じ）。**篝火・鍛冶場を含める**（能力表示の最長を測るため。例: `{ 魔力炉: 3, 石壁: 3, 弩砲: 3, 篝火: 1, 鍛冶場: 1, 火砲台: 1 }`）。`validateDeck` が通らなければ**止めて報告**
2. シード 1〜10,000 について、`drawStages` の層3 が `prov-t3-a` のものを選び、`expedition-simulation.ts` の貪欲な戦略（名前は読んで確かめる）で層1・2 を勝つものを探す
3. 見つけたら、各ステージの行動（tick・札の**名前**・セル）と獲得で選んだ札の名前を記録する。層1 の行動に「篝火と鍛冶場が弩砲の隣にあり、弩砲が高台（2,3）か（6,3）にある」形が無ければ、層1 の台本の末尾に「魔力炉で作ったマナで 篝火(1,3)・鍛冶場(3,3)・弩砲(2,3)」の3手を足し（マナが足りる tick まで待つ。収入は魔力炉だけ）、シミュレーションで勝てることを確かめ直す。勝てなければ能力表示の最長は測らずに報告する
（Task 4b）能力表示の最長には「敵の射程内」のチップが加わりうる。高台 (2,3)・(6,3) が `enemyReachCells` に入るかを確かめ、入らなければ射程内の経路外に置いた支援つきの塔も測る（チップ1つ分で `INSPECT_WRAP_SLOT_PX` を超えないか）
4. `e2e/ashen-rampart/fixtures/reach-castle-town.json` に `{ deck, seed, stages: [{ actions, offerCardName }], inspectCell?: { x, y } }` を書く（`inspectCell` は支援と高台つきの弩砲のセル）

（コントローラ）`ASHEN_RAMPART_E2E_FIXTURES=1 npx jest src/features/ashen-rampart/application/simulation/e2e-fixtures.manual.test.ts -t "城下"`

- [ ] **Step 2: E2E を足す**

```ts
const reachCastleTown = JSON.parse(
  fs.readFileSync(path.join(__dirname, 'fixtures', 'reach-castle-town.json'), 'utf8')
) as {
  deck: Record<string, number>;
  seed: string;
  stages: Array<{ actions: Array<{ tick: number; cardName: string; cell: { x: number; y: number } }>; offerCardName?: string }>;
  inspectCell?: { x: number; y: number };
};

test.describe('1280×720 の追加の時点（設計書 §7.1）', () => {
  test.use({ viewport: { width: 1280, height: 720 } });

  test('手札が6枚になった時点: 6枚すべてが画面の中で、中身が切れていない', async ({ page }) => {
    await startExpedition(page, { deck: sixCardHand.deck, seed: sixCardHand.seed, installClock: true });
    await advanceTicks(page, sixCardHand.ticksToSixCards + 1);
    const cards = page.getByRole('group', { name: '手札' }).locator(':scope > *');
    await expect(cards).toHaveCount(6);
    await expectBattleVisible(page);
  });

  test('城下（6種）の開始直後と獲得3択: 画面の中、敵の欄の枠が画面の中', async ({ page }) => {
    await startExpedition(page, { deck: reachCastleTown.deck, seed: reachCastleTown.seed, installClock: true });
    for (const [index, stage] of reachCastleTown.stages.entries()) {
      let tick = 0;
      for (const action of stage.actions) {
        // 時計は止まっているので、操作の間に tick は進まない（layout-helpers の pauseAt）
        await advanceTicks(page, action.tick - tick);
        tick = action.tick;
        await page.getByRole('group', { name: '手札' }).getByRole('button', { name: new RegExp(`${action.cardName} コスト`) }).first().click();
        await page.getByTestId(`cell-${action.cell.x}-${action.cell.y}`).click();
      }
      const toOffer = page.getByRole('button', { name: '獲得へ進む' });
      if (index === 0 && reachCastleTown.inspectCell) {
        const { x, y } = reachCastleTown.inspectCell;
        await page.getByTestId(`cell-${x}-${y}`).click();
        await expectFullyVisible(page, page.getByTestId('board-info-slot'));
        writeArtifact('2026-09-29-ashen-rampart-iteration7-screen-layout-inspect-width.json', {
          cell: reachCastleTown.inspectCell,
          panel: await page.getByTestId('inspect-panel').evaluate((el) => ({ scrollHeight: el.scrollHeight, clientWidth: el.clientWidth })),
          slotHeight: (await boxOf(page, '[data-testid="board-info-slot"]')).height,
        });
        await page.getByTestId(`cell-${x}-${y}`).click();
      }
      for (let i = 0; i < 200 && (await toOffer.count()) === 0; i += 1) await advanceTicks(page, 10);
      await expectFullyVisible(page, toOffer);
      await toOffer.click();
      const offers = page.getByRole('button', { name: /を加える$/ });
      await expectEachFullyVisible(page, offers);
      await page.getByRole('button', { name: `${stage.offerCardName} を加える` }).click();
      if (index === reachCastleTown.stages.length - 1) break;
    }
    await expect(page.getByRole('status', { name: '遠征の進み具合' })).toContainText('層 3 / 3');
    await expect(page.getByRole('status', { name: '遠征の進み具合' })).toContainText('城下');
    await expect(page.getByRole('list', { name: 'このステージの敵' }).getByRole('listitem')).toHaveCount(6);
    await expectBattleVisible(page);
    const hasOverflow = await page.getByTestId('info-enemies').evaluate((el) => el.scrollHeight > el.clientHeight + 1);
    await expect(page.getByTestId('info-more-below')).toHaveCSS('visibility', hasOverflow ? 'visible' : 'hidden');
  });
});
```

注:
- 台本の再生は、クリックが次の tick で反映される前提（`useAshenRampartGame` の `pendingRef`）。**ブラウザで層1・2 を勝てなければ止めて報告する**（止まる分岐）。1 tick ずれで負ける場合に限り、`advanceTicks(page, action.tick - tick - 1)` に変えて1回だけ試してよい
- E2E の TypeScript は `tsc`・ESLint の対象外（`src` だけ）なので、型の誤りはテストを走らせて初めて分かる
- 遠征の帯に「城下」が含まれることを表明するのは、シードが城下を引かなかったときに6種の検査が別のステージで通らないようにするため

- [ ] **Step 3: 走らせる（コントローラ）**

```bash
npm run build
ASHEN_LAYOUT_OUT=$(pwd)/docs/superpowers/specs CI=1 PLAYWRIGHT_BROWSERS_PATH=$PW npx playwright test e2e/ashen-rampart/screen-layout.spec.ts -g "城下（6種）の開始直後と獲得3択" --retries=0
CI=1 PLAYWRIGHT_BROWSERS_PATH=$PW npx playwright test e2e/ashen-rampart/screen-layout.spec.ts --grep-invert "計測|城下" --retries=0
```

Expected: PASS。能力表示が 104px の枠を超えたら `INSPECT_WRAP_SLOT_PX` を実測値に上げ、設計書 §3.2 の予算の表に実測値を追記する（上げた分だけ敵の欄が減ることも書く）。

- [ ] **Step 4: コミット**

```bash
git add src/features/ashen-rampart/application/simulation/e2e-fixtures.manual.test.ts e2e/ashen-rampart/ docs/superpowers/specs/*inspect-width.json src/features/ashen-rampart/presentation/layout-constants.ts
git ls-files docs/superpowers/specs | grep inspect-width
git commit -m "test(ashen-rampart): 城下の6種・6枚の手札・獲得3択・能力表示の最長を 1280×720 で測る"
```

---

### Task 13: E2E — 補助の寸法と、敵の欄があふれる高さ

> **2026-12-04 追記**: 360×740 でも6枚の手札（`six-card-hand-compact.json`）で `expectEachFullyVisible` を足す（札に絵が入った後、2列の1枠 168px に収まるかを測る）。1024×720 の「最も幅の広い5枚＋魔力炉」も簡略化した側の手札で測る。

**Files:**
- Modify: `e2e/ashen-rampart/screen-layout.spec.ts`
- Modify: `e2e/ashen-rampart/layout-stability.spec.ts`

- [ ] **Step 1: 敵の欄があふれる高さを探す**

```ts
test('計測: 層1 の敵の欄があふれる、横並びの最も高い高さ', async ({ page }) => {
  const found: Array<{ height: number; overflow: boolean }> = [];
  for (let height = 620; height >= 500; height -= 10) {
    await page.setViewportSize({ width: 1280, height });
    await startExpedition(page, { seed: WIDEST_HAND_SEED });
    const overflow = await page.getByTestId('info-enemies').evaluate((el) => el.scrollHeight > el.clientHeight + 1);
    found.push({ height, overflow });
  }
  writeArtifact('2026-09-29-ashen-rampart-iteration7-screen-layout-enemy-column.json', found);
  expect(found.some((f) => f.overflow)).toBe(true);
});
```

（コントローラ）`ASHEN_LAYOUT_OUT=$(pwd)/docs/superpowers/specs CI=1 PLAYWRIGHT_BROWSERS_PATH=$PW npx playwright test e2e/ashen-rampart/screen-layout.spec.ts -g "計測: 層1 の敵の欄があふれる、横並びの最も高い高さ" --retries=0`

**どの高さでもあふれなければ止めて報告する**（止まる分岐）。あふれる最も高い高さを `OVERFLOW_HEIGHT` として spec の定数に書く。

- [ ] **Step 2: あふれる寸法と補助の寸法の表明を書く**

```ts
test(`${OVERFLOW_HEIGHT}px: 敵の欄だけがスクロールし、「続きがあります」が出入りし、他は 0px`, async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: OVERFLOW_HEIGHT });
  await startExpedition(page, { seed: WIDEST_HAND_SEED, installClock: true });
  const more = page.getByTestId('info-more-below');
  await expect(more).toHaveCSS('visibility', 'visible');
  await expect(more).toBeInViewport({ ratio: 1 });
  const before = await snapshotOf(page);
  await page.getByTestId('info-enemies').evaluate((el) => el.scrollTo(0, el.scrollHeight));
  await expect(more).toHaveCSS('visibility', 'hidden');
  const lastNote = page.getByTestId('info-enemies').locator('p').last();
  await expect(lastNote).toBeInViewport({ ratio: 1 });
  const after = await snapshotOf(page);
  for (const key of ['board', 'hand', 'info-preview', 'life-loss-reason-slot', 'board-info-slot'] as const) {
    expect(after[key].top, key).toBe(before[key].top);
  }
  expect(await page.evaluate(() => window.scrollY)).toBe(0);
  expect(await page.getByTestId('info-column').evaluate((el) => el.scrollTop)).toBe(0);
});

for (const viewport of [{ width: 1024, height: 720 }, { width: 1366, height: 630 }]) {
  test(`${viewport.width}×${viewport.height}: 最も幅の広い5枚＋魔力炉の手札で戦闘が画面の中`, async ({ page }) => {
    await page.setViewportSize(viewport);
    await startExpedition(page, { deck: sixCardHand.deck, seed: sixCardHand.seed, installClock: true });
    await advanceTicks(page, sixCardHand.ticksToSixCards + 1);
    await expectBattleVisible(page);
  });
}

test(`簡略化の閾値ちょうど（${HAND_COMPACT_SIDE_BY_SIDE_MAX_WIDTH_PX + 1}×720）: 簡略化しない側でも6枚が切れない`, async ({ page }) => {
  await page.setViewportSize({ width: HAND_COMPACT_SIDE_BY_SIDE_MAX_WIDTH_PX + 1, height: 720 });
  await startExpedition(page, { deck: sixCardHand.deck, seed: sixCardHand.seed, installClock: true });
  await advanceTicks(page, sixCardHand.ticksToSixCards + 1);
  await expectBattleVisible(page);
});

test('1920×940: 1マス 96px の上限（盤面の Frame の max-width 720px が外れている）', async ({ page }) => {
  await page.setViewportSize({ width: 1920, height: 940 });
  await startExpedition(page, { seed: WIDEST_HAND_SEED });
  const cell = await boxOf(page, '[data-testid="cell-0-0"]');
  expect(cell.width * 9).toBeGreaterThanOrEqual(864 - 2);
  expect(cell.width * 9).toBeLessThanOrEqual(864 + 2);
  await expectBattleVisible(page);
});

for (const viewport of [{ width: 1000, height: 700 }, { width: 360, height: 740 }]) {
  test(`${viewport.width}×${viewport.height}（縦1列）: 下までスクロールしてから開始しても、盤面と手札の帯が同時に画面の中`, async ({ page }) => {
    await page.setViewportSize(viewport);
    await startExpedition(page, { seed: WIDEST_HAND_SEED, scrollDeckToBottom: true });
    await expect(page.getByTestId('board-wrapper')).toBeInViewport({ ratio: 1 });
    await expect(page.getByTestId('hand-band')).toBeInViewport({ ratio: 1 });
    const board = await boxOf(page, '[data-testid="board-wrapper"]');
    const hand = await boxOf(page, '[data-testid="hand-band"]');
    expect(board.bottom).toBeLessThanOrEqual(hand.top);
    const infoSlot = await boxOf(page, '[data-testid="board-info-slot"]');
    expect(infoSlot.top).toBeGreaterThanOrEqual(board.bottom);
    expect(infoSlot.top - board.bottom).toBeLessThan(40);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  });
}

test('600×800（縦1列の3列）: 最も幅の広い5枚＋魔力炉の札の中身が切れていない', async ({ page }) => {
  await page.setViewportSize({ width: 600, height: 800 });
  await startExpedition(page, { deck: sixCardHand.deck, seed: sixCardHand.seed, installClock: true });
  await advanceTicks(page, sixCardHand.ticksToSixCards + 1);
  await page.getByTestId('hand-band').scrollIntoViewIfNeeded();
  await expectEachFullyVisible(page, page.getByRole('group', { name: '手札' }).locator(':scope > *'));
});

test('360×740: 手札が1枚から6枚まで変わっても帯の上端と高さが 0px', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await startExpedition(page, { deck: sixCardHand.deck, seed: sixCardHand.seed, installClock: true });
  const samples: Array<{ count: number; top: number; height: number }> = [];
  const cards = page.getByRole('group', { name: '手札' }).locator(':scope > *');
  for (let i = 0; i <= sixCardHand.ticksToSixCards / 10 + 1; i += 1) {
    const band = await boxOf(page, '[data-testid="hand-band"]');
    samples.push({ count: await cards.count(), top: band.top, height: band.height });
    await advanceTicks(page, 10);
  }
  expect(new Set(samples.map((s) => s.count)).size).toBeGreaterThan(1);
  expect(samples.some((s) => s.count === 6)).toBe(true);
  expect(new Set(samples.map((s) => s.top)).size).toBe(1);
  expect(new Set(samples.map((s) => s.height)).size).toBe(1);
});

test.describe('低い画面', () => {
  test('740×360 のタッチ端末: 縦にする案内が出て、手札の帯とデッキ構成の足元の帯が固定されていない', async ({ browser }) => {
    const context = await browser.newContext({ viewport: { width: 740, height: 360 }, hasTouch: true });
    const page = await context.newPage();
    await page.addInitScript((key) => localStorage.setItem(key, 'true'), NOTICE_STORAGE_KEY);
    await page.goto('/ashen-rampart');
    await page.getByRole('button', { name: /速攻型 を読み込む/ }).click();
    const footerPosition = await page.getByTestId('deck-remaining').evaluate((el) => getComputedStyle(el.parentElement!).position);
    expect(footerPosition).toBe('static');
    await page.getByRole('button', { name: 'この構成で始める' }).click();
    await page.getByRole('button', { name: '開始' }).click();
    await expect(page.getByText('画面を縦にすると盤面と手札を同時に見られます')).toBeVisible();
    await expect(page.getByText('ウィンドウの高さを 500px 以上にすると盤面と手札を同時に見られます')).toBeHidden();
    const handPosition = await page.getByTestId('hand-band').evaluate((el) => getComputedStyle(el.parentElement!).position);
    expect(handPosition).toBe('static');
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    await context.close();
  });

  test('1280×480 の PC の窓: 窓の高さの案内が出て、縦にする案内は出ない', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 480 });
    await startExpedition(page, { seed: WIDEST_HAND_SEED });
    await expect(page.getByText('ウィンドウの高さを 500px 以上にすると盤面と手札を同時に見られます')).toBeVisible();
    await expect(page.getByText('画面を縦にすると盤面と手札を同時に見られます')).toBeHidden();
  });
});
```

（import に `HAND_COMPACT_SIDE_BY_SIDE_MAX_WIDTH_PX` を製品のコードから読むと E2E が webpack の外で TS を解く必要がある。**数値を spec に写し、コメントに `layout-constants.ts` の定数名を書く**）

- [ ] **Step 3: 既存の layout-stability.spec.ts を直す**

- `VIEWPORTS` を `1280x720` と `360x740` にする（1280×800 は外す。設計書 §3.4 の測り方）
- 360×740 では手札を画面座標（`getBoundingClientRect().top` のまま）で測る。`measure` の `hand` の計算を、幅が 1024 未満なら `+ window.scrollY` をしない形に分ける（コメント: 「縦1列の手札は sticky なので文書座標はスクロールで変わる。画面座標で測る（設計書 §3.4）」）
- 「盾衛 の能力を見る」の3行を、`clickEnemyOnBoard(page, '雑兵')` で `enemy-inspect-panel` を開く形に置き換える（このテストは実時間で進むので、直前に `await expect(page.getByTestId('board-wrapper').getByRole('img', { name: /雑兵/ }).first()).toBeVisible()` を置く）
- 手札の要素は `[data-testid="hand-band"]` を測る

- [ ] **Step 4: 走らせる（コントローラ）**

```bash
npm run build
CI=1 PLAYWRIGHT_BROWSERS_PATH=$PW npx playwright test e2e/ashen-rampart/ --grep-invert "計測" --retries=0
```

（`ASHEN_LAYOUT_OUT` を付けない。付けると保全済みの画像と JSON を上書きする）

Expected: すべて PASS（`layout-before.spec.ts` と `mesh-photos.spec.ts` は skip）。

- [ ] **Step 5: コミット**

```bash
git add e2e/ashen-rampart/ docs/superpowers/specs/*enemy-column.json
git commit -m "test(ashen-rampart): 補助の寸法・敵の欄のあふれ・低い画面を E2E で測り、既存の安定性の検査を 1280×720 へ移す"
```

---

### Task 14: 変更後の計測の保全と、設計書・親の追記

**Files:**
- Modify: `e2e/ashen-rampart/screen-layout.spec.ts`（計測を書き出す1本）
- Create（生成物）: `docs/superpowers/specs/2026-09-29-ashen-rampart-iteration7-screen-layout-after.json`
- Modify: `docs/superpowers/specs/2026-09-29-ashen-rampart-iteration7-screen-layout-design.md`（実測の追記）
- Modify: `docs/superpowers/specs/2026-09-23-ashen-rampart-iteration7-design.md`（§4.0 a の出口・§7 の表）

- [ ] **Step 1: 変更後の計測を書き出す**

```ts
test('計測: 変更後の各寸法の要素の位置と高さ', async ({ page }) => {
  const results: Record<string, unknown> = {};
  for (const viewport of [
    { width: 1280, height: 720 }, { width: 1024, height: 720 }, { width: 1366, height: 630 },
    { width: 1536, height: 730 }, { width: 1920, height: 940 }, { width: 1000, height: 700 }, { width: 360, height: 740 },
  ]) {
    await page.setViewportSize(viewport);
    await startExpedition(page, { seed: WIDEST_HAND_SEED });
    results[`${viewport.width}x${viewport.height}`] = await snapshotOf(page);
  }
  writeArtifact('2026-09-29-ashen-rampart-iteration7-screen-layout-after.json', { measuredAt: new Date().toISOString(), results });
  expect(Object.keys(results)).toHaveLength(7);
});
```

```bash
npm run build
ASHEN_LAYOUT_OUT=$(pwd)/docs/superpowers/specs CI=1 PLAYWRIGHT_BROWSERS_PATH=$PW npx playwright test e2e/ashen-rampart/screen-layout.spec.ts -g "計測: 変更後の各寸法の要素の位置と高さ" --retries=0
git ls-files docs/superpowers/specs | grep screen-layout
```

Expected: `before`・`before-board-*`・`mesh-*`・`stripe-*`（Task 4b）・`ghost-*`（Task 4c）・`hand-measure`・`inspect-width`・`enemy-column`・`after` がすべて追跡されている（`after` は Step 3 で add する）。

- [ ] **Step 2: 設計書に実測を追記する**

`2026-09-29-...-screen-layout-design.md` の §3.2 の「盤面の寸法」「情報の列の高さの予算」の表の下に、`after.json` の 1280×720・1024×720・1366×630 の実測値（中央の行・盤面の幅と高さ・敵の欄の高さ・手札の帯の上端）を「実測（`<コミット>`・`after.json`）」として足す。計算値と 2px を超えて違う行は、違う理由を1行で書く。§3.2 の手札の簡略化の閾値と `HAND_CARD_ROW_PX` の決定値を `hand-measure.json` の名前とともに書く。§7.1 の「敵の欄があふれる寸法」に `OVERFLOW_HEIGHT` を書く。§7.4 の表を実際に保全したファイルに合わせて書き換える（`mesh-reactor-on-path` → `mesh-reactor-with-grunt`・`mesh-reactor-with-swarm`、`inspect-width` は変更後の折り返した高さ（この計画の判断3）、`hand-measure`・`hand-measure-compact` を足す）。

- [ ] **Step 3: 親の設計書を直す**

`2026-09-23-...-design.md`:
- §4.0 a の行の出口（E2E の欄）を「1280×720 と 360×740。横並びは盤面と手札の両方を画面座標で 0px、縦1列は盤面を文書座標・手札を画面座標で 0px（画面の寸法の設計書 §3.4・§7.1）」に書き換える（2026-09-29 注記の文を置き換える）
- §7 の表の「画面全体の寸法」の扱いに「実装済み（<この Task のコミット>）。本人の確認（画面の寸法の設計書 §7.3 の2）待ち」を足す
- §7 の表の「置けるセルと置けないセルの見分け」に「置けないセルの印（Task 3 の網目 → Task 4b・4c の斜線と影の見直し → 見た目の作り直し `2026-12-04-ashen-rampart-visual-redesign`：SVG の箱庭・置けないマスは灰色の斜線・乗せたマスは白い点線の枠と札の絵）。本人確認は §7.3 の 1・1b・1c と作り直しの設計書 §10」を足す

- [ ] **Step 4: CI の全体（コントローラ）**

Run: `npm run ci`
Expected: lint:ci・typecheck・test・build がすべて緑

- [ ] **Step 5: コミット**

```bash
git add e2e/ashen-rampart/screen-layout.spec.ts docs/superpowers/specs/
git ls-files docs/superpowers/specs | grep screen-layout-after
git commit -m "docs(ashen-rampart): 画面の寸法の変更後の実測を保全し、設計書と親の出口を追記する"
```

- [ ] **Step 6: 本人の確認を依頼する（コントローラ。判定ではない）**

設計書 §7.3 の2 の手順どおりに依頼する。最初の問いは「画面で困ったことはありましたか」だけにし、答えを先に示さない。その後で、遊んだ窓の寸法・切り替わりで迷ったか・置けない場所の灰色の斜線・残り枚数の表示・1280×720 で手札の札が簡略化されていることを聞く。**通らなかったら段階3 の計画に進まない**。
