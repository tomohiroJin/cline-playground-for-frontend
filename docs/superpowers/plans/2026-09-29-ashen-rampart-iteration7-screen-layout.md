# 灰燼の城壁 反復7 画面の寸法 実装計画

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 1280×720 の PC で、戦闘の手札・予告・操作が開始時点から画面の中にあり、置けないセルとデッキの残り枚数が読める画面にする。

**Architecture:** 戦闘画面を `100dvh` のグリッド（上の帯・中央の行・手札の帯）に組み直し、中央を「盤面｜情報の列」の横並びにする。幅と高さの切り替えは CSS のメディアクエリだけで行い、条件と寸法は `layout-constants.ts` に1か所で持つ。置けないセルの網目は presentation の純粋関数で求め、domain の `placeableCells` は変えない。

**Tech Stack:** React 19 / styled-components / Jest 30 + Testing Library（jsdom）/ Playwright（ビルド済み dist・`page.clock`）

**Spec:** `docs/superpowers/specs/2026-09-29-ashen-rampart-iteration7-screen-layout-design.md`（第4版＋追補 `fdf13a36`）。親: `docs/superpowers/specs/2026-09-23-ashen-rampart-iteration7-design.md`

## Global Constraints

- 基準の表示領域は **1280×720**。レスポンシブは横並び／縦1列／低い画面の3つ（設計書 §3.4）
- 横並びの条件: 幅 1024px 以上・横長・高さ 500px 以上。低い画面: 高さ 500px 未満。それ以外は縦1列
- 上の帯 64px・手札の帯 145px（横並び・仮の予算）・情報の列の幅 `clamp(320px, 30vw, 480px)`・1マスの上限 96px（盤面 864px）
- 中央の行は `minmax(0, 1fr)`、中の列に `min-height: 0`。敵の欄は `flex: 1 1 0`
- 手札は最大6枚（`HAND_LIMIT + 1`）。横並びは6枠
- 色・形・アニメーションは変えない（例外は置けないセルの網目とデッキの残り枚数の表示）
- domain の `placeableCells` は変えない（較正のシミュレーションが使うため）
- 製品のコードにテスト用の入口を足さない
- ログのスキーマは v7 のまま
- `any` 禁止・`dangerouslySetInnerHTML` 禁止・コメントと文言は日本語
- コミットのトレーラーは実際に作業したモデルの名義（`Co-Authored-By: <実際のモデル名> <noreply@anthropic.com>`）

## Review Focus

- **手札が6枚になった瞬間**（魔力炉が上限を超えて入る）: 6枚目が2行目に回り、手札の帯が伸びて画面の外へ押し出される → Task 7（6枠）と Task 12（6枚の時点の E2E）
- **敵の種類が多いステージ**（城下の6種）: 情報の列が押し広げられ、手札の帯が画面の下へ出る → Task 2（`minmax(0,1fr)`）・Task 8（`flex: 1 1 0`）と Task 12（城下の E2E）
- **魔力炉の配置待ちの間に魔力炉を選ぶ**: 「置ける」と表示されたまま押すと拒否される → Task 3（網目・読み上げ・タッチ拡張・斜線）
- **デッキ構成を下までスクロールしてから開始**（縦1列）: 戦闘が途中から見え、手札か盤面を見失う → Task 6（開始時に先頭へ戻す）と Task 13（360×740・1000×700 の E2E）
- **能力表示を開くたびに情報の列の中の欄が上下する**: 欄の高さの予約漏れ → Task 6（欄の高さの予約）と Task 11（4つの欄の 0px）

---

## この計画で下した判断（設計書に無い具体化。実行前にユーザーに見せる対象ではないが、レビューで争点になりうるもの）

1. **簡略化は1段階**: 設計書 §3.2 は「手順1〜3を同じ順で当てる」だが、いまの `HandArea` は `HAND_NARROW_MAX_WIDTH` 以下で「バッジを隠す」と「2つ目以降の数値を隠す」を同時に行う。段階を分けると CSS のメディアクエリが3段になり検査も3倍になるので、**いまの1段階の簡略化を「狭い」と判定する幅を広げる**形にする。狭いと判定する条件は Task 7 で実測して決める
2. **盤面の読み上げの「設置可」を「経路外」に変える**: 設計書 §3.5 は「置けない」を足すとしているが、「設置可」を残すと網目のセルで「設置可 置けない」と矛盾する
3. **能力表示の最長幅の測定（設計書 §7.4 の `inspect-width.json`）は Task 12 の E2E の中で行う**: 変更前のビルドで支援と高台つきの塔を置くには、配置の台本が要り、Task 12 の台本と同じ仕事になる
4. **スクロールを先頭へ戻すのは `StageView` のマウント時**: ステージごとに key で作り直されるので、層が変わるたびにも先頭へ戻る
5. **敵の欄の中の並びは DOM では横並びの順**（予告 → 敵 → 続き → 理由 → 拒否理由）。縦1列の並べ替え（設計書 §3.4）は CSS の `order` で行う。読み上げ順は横並びの順になる

## 止まる分岐（ユーザーに報告して待つ）

- Task 1: 変更前の実測が設計書 §1 の値から 2px を超えてずれた
- Task 4: 網目の画像を見たユーザーが、灰色の敵と見分けられないと言った（網目の色か形を変える案を持って行く。私の判断で変えない）
- Task 11: 画面の外枠（`GamePageWrapper` など）が `100dvh` の外に余白を足していて、1280×720 で手札の帯が画面に入らない
- Task 12: 城下に到達する台本がブラウザで勝てない／6枚になるシードが 10,000 までに見つからない／最も幅の広い5枚＋魔力炉のデッキが `validateDeck` を通らない
- Task 13: 横並びで高さ 500px 以上のどこでも層1 の敵の欄があふれない

## 重いテストの扱い

`npm test` の全体は約229秒かかる。サブエージェントは**対象のテストファイルだけ**を `npx jest <path>` で走らせる。全体（`npm test`・`npm run ci`）と E2E はコントローラが走らせる。

E2E の走らせ方（セッションごとにブラウザを入れ直す）:

```bash
cd /workspaces/claym/local/cline-playground-for-frontend
export PW=/tmp/claude-1000/pw   # スクラッチパッドの下なら何でもよい
PLAYWRIGHT_BROWSERS_PATH=$PW npx playwright install --only-shell chromium
npm run build
CI=1 PLAYWRIGHT_BROWSERS_PATH=$PW npx playwright test e2e/ashen-rampart/<spec>.ts
```

---

## ファイルの地図

| ファイル | 役割 | 状態 |
|---|---|---|
| `presentation/layout-constants.ts` | 寸法・メディアクエリ・手札の帯の高さの計算 | 変更 |
| `presentation/placement-mask.ts` | 置けないセルと見せる置けるセルの計算（純粋関数） | 新規 |
| `presentation/board-colors.ts` | 網目の色・覆いの不透明度 | 変更 |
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
| `presentation/ExpeditionView.tsx` / `ExpeditionSummary.tsx` / `StartOverlay.tsx` / `OfferChoice.tsx` | 枠・重ね表示・`inert` | 変更 |
| `presentation/BoardInfoSlot.tsx` | `INSPECT_HINT_TEXT` から凡例を外す・能力表示の折り返し | 変更 |
| `presentation/InspectPanel.tsx` | 情報の列で折り返す | 変更 |
| `e2e/ashen-rampart/layout-helpers.ts` | 「画面の中にある」の3条件・開始の手順・計測 | 新規 |
| `e2e/ashen-rampart/layout-before.spec.ts` | 変更前の計測と撮影 | 新規 |
| `e2e/ashen-rampart/screen-layout.spec.ts` | 1280×720 の全時点・補助の寸法 | 新規 |
| `e2e/ashen-rampart/layout-stability.spec.ts` | 1280×720 へ移し、敵の能力表示を盤面のセルから開く | 変更 |
| `application/simulation/e2e-fixtures.manual.test.ts` | 6枚のシード・城下の台本を探す（手動で走らせる） | 新規 |
| `e2e/ashen-rampart/fixtures/*.json` | 見つけたシードと台本 | 新規 |

（`presentation/` と `application/` は `src/features/ashen-rampart/` の下）

---

### Task 1: 計測の補助と、変更前の計測・撮影の保全

**Files:**
- Create: `e2e/ashen-rampart/layout-helpers.ts`
- Create: `e2e/ashen-rampart/layout-before.spec.ts`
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
  if (options.installClock) await page.clock.install();
  await page.goto('/ashen-rampart', { waitUntil: 'domcontentloaded', timeout: 90_000 });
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
    const elements = [root, ...Array.from(root.querySelectorAll('*'))];
    for (const el of elements) {
      if (isInline(el) || !(el instanceof HTMLElement)) continue;
      if (el.dataset.scrollAllowed === 'true') continue;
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

`data-scroll-allowed="true"` は、枠の中のスクロールを許す要素（敵の欄・結果画面の本文）に製品のコードで付ける印。設計書 §7.1 の「例外」を表す（Task 8・Task 10 で付ける）。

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
import { boxOf, screenshotPath, startExpedition, WIDEST_HAND_SEED, writeArtifact } from './layout-helpers';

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
  });
  const shoot = async (name: string): Promise<void> => {
    const file = screenshotPath(name);
    if (file) await page.getByTestId('board-wrapper').screenshot({ path: file });
  };
  const hand = page.getByRole('group', { name: '手札' });
  const select = async (cardName: string): Promise<boolean> => {
    const card = hand.getByRole('button', { name: new RegExp(`${cardName} コスト`) }).first();
    if ((await card.count()) === 0) return false;
    await card.click();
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
  // 魔力炉を1つ置いた直後にもう1枚の魔力炉を選ぶと、配置待ちの間の表示になる
  if (await select('魔力炉')) {
    await page.locator('[aria-label*="ここに置ける"]').first().click();
    await page.waitForTimeout(300);
    if (await select('魔力炉')) {
      await shoot('2026-09-29-ashen-rampart-iteration7-screen-layout-before-board-reactor-waiting.png');
    }
  }
});
```

注: 開始手札に目的の札が無い場合は撮れない。撮れなかった画像があれば、Step 4 で `WIDEST_HAND_SEED` 以外のシード（`1`〜`20`）を順に試し、4枚そろうシードを spec に書き直す。

- [ ] **Step 3: 変更前のビルドで走らせる**

```bash
cd /workspaces/claym/local/cline-playground-for-frontend
git worktree add ../ar-before 05dca9f4
cp e2e/ashen-rampart/layout-helpers.ts e2e/ashen-rampart/layout-before.spec.ts ../ar-before/e2e/ashen-rampart/
cd ../ar-before && npm ci && npm run build
ASHEN_LAYOUT_BEFORE=1 ASHEN_LAYOUT_OUT=/workspaces/claym/local/cline-playground-for-frontend/docs/superpowers/specs \
  CI=1 PLAYWRIGHT_BROWSERS_PATH=$PW npx playwright test e2e/ashen-rampart/layout-before.spec.ts
```

（新規ファイルは worktree へコピーするだけで足りる。作業ツリーを退避しない）

Expected: 2 passed。`docs/superpowers/specs/` に JSON 1つと PNG 4つができる。

- [ ] **Step 4: 設計書 §1 の値と比べる**

JSON の `1280x720` で、`statusBar.height` ≈ 133、`boardInfo.height` ≈ 60、`handBand.height` ≈ 145、`handBand.top` ≈ 990、`handCards.top` ≈ 1077 を確かめる。**どれかが 2px を超えてずれたら止めて報告する**（止まる分岐）。

- [ ] **Step 5: worktree を片付けてコミット**

```bash
cd /workspaces/claym/local/cline-playground-for-frontend
git worktree remove ../ar-before
git add e2e/ashen-rampart/layout-helpers.ts e2e/ashen-rampart/layout-before.spec.ts docs/superpowers/specs/2026-09-29-ashen-rampart-iteration7-screen-layout-before*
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
  - `SIDE_BY_SIDE_MIN_WIDTH_PX = 1024`・`LOW_SCREEN_MAX_HEIGHT_PX = 499`
  - `MEDIA_SIDE_BY_SIDE = '(min-width: 1024px) and (min-height: 500px) and (orientation: landscape)'`
  - `MEDIA_LOW = '(max-height: 499px)'`
  - `MEDIA_STACKED_NARROW_HAND = '(max-width: 480px)'`

- [ ] **Step 1: 失敗するテストを書く**

```ts
// layout-constants.test.ts
import {
  BOARD_MAX_PX,
  CELL_MAX_PX,
  BOARD_COLUMNS,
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

  it('盤面の上限は1マス 96px × 9列', () => {
    expect(BOARD_MAX_PX).toBe(CELL_MAX_PX * BOARD_COLUMNS);
  });

  it('横並びと低い画面の条件は重ならない（高さ 500 を境にする）', () => {
    expect(MEDIA_SIDE_BY_SIDE).toContain('min-height: 500px');
    expect(MEDIA_LOW).toContain('max-height: 499px');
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
export const LOW_SCREEN_MAX_HEIGHT_PX = 499;
/** 横並び: 幅 1024px 以上・横長・高さ 500px 以上 */
export const MEDIA_SIDE_BY_SIDE = `(min-width: ${SIDE_BY_SIDE_MIN_WIDTH_PX}px) and (min-height: ${LOW_SCREEN_MAX_HEIGHT_PX + 1}px) and (orientation: landscape)`;
/** 低い画面: 手札の帯を固定しない */
export const MEDIA_LOW = `(max-height: ${LOW_SCREEN_MAX_HEIGHT_PX}px)`;
/** 縦1列で手札を2列にする幅 */
export const MEDIA_STACKED_NARROW_HAND = `(max-width: ${STACKED_HAND_LAYOUT.narrow.maxWidth}px)`;
```

- [ ] **Step 4: 走らせて通ることを確かめる**

Run: `npx jest src/features/ashen-rampart/presentation/layout-constants.test.ts`
Expected: PASS（6件）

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
  - `BOARD_COLORS.meshDot`・`BLOCKED_SHADE_OPACITY = 0.6`・`blockedShadeOver(background: string): string`（覆いを合成した地の色）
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

    it('網目の点は撃破の ✕ や射程の斜線と色が違う（形と色の衝突を避ける）', () => {
      expect(BOARD_COLORS.meshDot).not.toBe(BOARD_COLORS.rangeStripe);
      expect(BOARD_COLORS.meshDot).not.toBe(COLORS.dangerText);
    });
  });
```

- [ ] **Step 6: 走らせて失敗を確かめる**

Run: `npx jest src/features/ashen-rampart/presentation/board-colors.test.ts`
Expected: FAIL（`blockedShadeOver` が無い）

- [ ] **Step 7: 色を足し、琥珀の縁の定数を外す**

`board-colors.ts`:
- `BOARD_COLORS` から `placeableHalo` を消し、`meshDot: '#b5aca2'` を足す（コメント: 「置けないセルの網目の点。灰色（承認）。secondary より暗くし、覆いの上で 3:1 を保つ」）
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
Expected: PASS。**網目の点のどれかが 3:1 を下回ったら、`meshDot` を明るくする方向にだけ直す**（灰色の範囲で。色相を変えない）。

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

  it('網目のセルは「置けない」と読み上げられ、「ここに置ける」は付かない', () => {
    render(<BoardGrid {...defaultProps} blockedCells={blocked} />);
    expect(screen.getByTestId('cell-8-3')).toHaveAccessibleName(/置けない/);
    expect(screen.getByTestId('cell-8-3')).not.toHaveAccessibleName(/ここに置ける/);
  });

  it('置けるセルに琥珀の縁取りと黒い縁が無い', () => {
    render(<BoardGrid {...defaultProps} placeableCells={[{ x: 1, y: 1 }]} blockedCells={blocked} />);
    const placeable = screen.getByTestId('cell-1-1');
    expect(appliedValueOf(placeable, 'outline') ?? 'none').toBe('none');
    expect(appliedValueOf(placeable, 'box-shadow') ?? 'none').toBe('none');
  });

  it('網目のセルは実際に網目の点の色と覆いを描く', () => {
    render(<BoardGrid {...defaultProps} blockedCells={blocked} />);
    const css = appliedCssOf(screen.getByTestId('cell-8-3'));
    expect(css).toContain(BOARD_COLORS.meshDot);
    expect(css).toContain('radial-gradient');
  });

  it('blockedCells を渡さなければ網目は0個', () => {
    render(<BoardGrid {...defaultProps} />);
    expect(document.querySelectorAll('[data-blocked="true"]')).toHaveLength(0);
  });
});
```

（import に `appliedCssOf` を足す）

- [ ] **Step 9: 走らせて失敗を確かめる**

Run: `npx jest src/features/ashen-rampart/presentation/BoardGrid.test.tsx`
Expected: FAIL（`data-blocked` が無い・`経路外` が無い）

- [ ] **Step 10: 盤面を直す**

`BoardGrid.tsx`:
- import から `PLACEABLE_HALO_PX` を消し、`BLOCKED_SHADE_OPACITY` を足す
- `Cell` の `outline`・`outline-offset`・`box-shadow` の3つを消す。`cursor` と `::after`（タッチの拡張）は残す
- `Cell` に `$blocked: boolean` を足し、次を足す:

```ts
  /* 置けないセル: 暗い覆い（補助）と灰色の点の網目（主）を重ねる（画面の寸法の設計書 §3.5）。
     点の大きさと間隔はセルの幅に比例させる（25% ごとに1点） */
  ${({ $blocked }) =>
    $blocked
      ? `
    &::before {
      content: '';
      position: absolute;
      inset: 0;
      pointer-events: none;
      background-color: rgba(26, 22, 20, ${BLOCKED_SHADE_OPACITY});
      background-image: radial-gradient(circle, ${BOARD_COLORS.meshDot} 18%, transparent 20%);
      background-size: 25% 25%;
    }
  `
      : ''}
```

（`rgba(26, 22, 20, …)` は `COLORS.dominant` の `#1a1614`。定数から作るなら `hexToRgb` が `contrast.ts` にあれば使う。無ければこの行の上にコメントで対応を書く）
- `Props` に `blockedCells?: readonly CellPos[]` を足し、既定値 `[]`
- ラベルの `isPath ? '経路' : '設置可'` を `isPath ? '経路' : '経路外'` にし、`blocked ? '置けない' : ''` を `highlighted` の後に足す
- `<Cell … data-blocked={blocked ? 'true' : 'false'} $blocked={blocked}>`
- ファイル冒頭のコメント「カード選択中は『置けるマスだけ』を琥珀でハイライトし」を「カード選択中は置けないマスに網目を重ねる（反復7 画面の寸法 §3.5）」に直す

Run: `npx jest src/features/ashen-rampart/presentation/BoardGrid.test.tsx`
Expected: PASS

- [ ] **Step 11: フックの失敗するテストを書く**

`useAshenRampartGame.test.ts` の「カードを選ぶと置けるマスだけが返る」の後に足す:

```ts
  describe('置けないセル（画面の寸法の設計書 §3.5）', () => {
    const allReactors = (): string[] => Array.from({ length: 12 }, () => 'reactor');

    it('配置の要る札を選ぶと、置けないセルが返り、置けるセルとは重ならない', () => {
      const { result } = renderHook(() => useAshenRampartGame({ cards: swiftCards(), seed: 1 }));
      const index = result.current.state.deck.hand.findIndex((id) => placementKindOf(getCardDefinition(id)) !== 'none');
      act(() => result.current.selectCard(index));
      const open = new Set(result.current.visiblePlaceableCells.map((c) => `${c.x},${c.y}`));
      expect(result.current.blockedCells.length).toBeGreaterThan(0);
      expect(result.current.blockedCells.some((c) => open.has(`${c.x},${c.y}`))).toBe(false);
    });

    it('札を選んでいないとき・一時停止中は置けないセルが0個', () => {
      const { result } = renderHook(() => useAshenRampartGame({ cards: swiftCards(), seed: 1 }));
      expect(result.current.blockedCells).toEqual([]);
      act(() => result.current.togglePause());
      act(() => result.current.selectCard(0));
      expect(result.current.blockedCells).toEqual([]);
    });

    it('魔力炉の配置待ちの間は、置けるセルを見せず、斜線は配置待ちの前と同じ', () => {
      const { result } = renderHook(() => useAshenRampartGame({ cards: allReactors(), seed: 1 }));
      act(() => result.current.selectCard(0));
      const threatBefore = result.current.threatenedCells;
      const first = result.current.visiblePlaceableCells[0];
      expect(first).toBeDefined();
      act(() => result.current.clickCell(first!));
      act(() => {
        jest.advanceTimersByTime(TICK_INTERVAL_MS);
      });
      expect(result.current.state.placeCooldown).toBeGreaterThan(0);
      act(() => result.current.selectCard(0));
      expect(result.current.visiblePlaceableCells).toEqual([]);
      expect(result.current.blockedCells).toHaveLength(PLAINS_MAP.width * PLAINS_MAP.height - 1);
      expect(result.current.threatenedCells).toEqual(threatBefore);
    });
  });
```

注: 3つ目は既定の台本に射程持ちの敵がいないと `threatBefore` が空になり、斜線の検査が空虚になる。**`expect(threatBefore.length).toBeGreaterThan(0)` を `const threatBefore` の直後に足し、赤ならこの表明の対象を「射程持ちの敵が出る台本」に変える方法をコントローラに報告する**（`useAshenRampartGame` に `initialState` を渡せる。`StageView` がそうしている）。

- [ ] **Step 12: 走らせて失敗を確かめる**

Run: `npx jest src/features/ashen-rampart/presentation/useAshenRampartGame.test.ts -t "置けないセル"`
Expected: FAIL（`blockedCells` が undefined）

- [ ] **Step 13: フックを直す**

`useAshenRampartGame.ts` の `placeableCells` の計算（421〜430行）の後、`threatenedCells` の計算を次に置き換える:

```ts
  // 配置の要る札を選んでいる間（反復7 画面の寸法 §3.5）。斜線と網目の条件をここに揃える
  const selectedCard =
    selectedIndex === null || isPaused ? undefined : getCardDefinition(state.deck.hand[selectedIndex] ?? '');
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

注: `getCardDefinition('')` が例外を投げるなら、`state.deck.hand[selectedIndex]` が undefined のときは `undefined` にする三項演算子に書き換える（先に `grep -n "export const getCardDefinition" -A6 ../domain/cards/card-pool.ts` で確かめる）。

戻り値に `visiblePlaceableCells: mask.visiblePlaceable` と `blockedCells: mask.blocked` を足す。import に `placementMaskOf` を足す。

`StageView.tsx` の `BoardGrid` に `placeableCells={game.visiblePlaceableCells}` と `blockedCells={game.blockedCells}` を渡す。

- [ ] **Step 14: 走らせて通ることを確かめる**

Run: `npx jest src/features/ashen-rampart/presentation/useAshenRampartGame.test.ts src/features/ashen-rampart/presentation/BoardGrid.test.tsx src/features/ashen-rampart/presentation/StageView.test.tsx`
Expected: PASS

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
- Create（生成物）: `docs/superpowers/specs/2026-09-29-ashen-rampart-iteration7-screen-layout-mesh-{guard,reactor,trap,reactor-on-path}.png`

- [ ] **Step 1: 撮影の spec を書く**

```ts
// e2e/ashen-rampart/mesh-photos.spec.ts
/**
 * E2E: 置けないセルの網目の撮影（画面の寸法の設計書 §3.5・§7.3 の1）
 *
 * 本人に見せる画像を作るだけで、表明は撮れたことだけ。ASHEN_LAYOUT_OUT が要る。
 * reactor-on-path は、魔力炉を選択中で経路の上に雑兵と群れがいる盤面（灰色の敵と網目の見分け）。
 */
import { test, expect } from '@playwright/test';
import { screenshotPath, startExpedition, WIDEST_HAND_SEED } from './layout-helpers';

test.skip(!process.env.ASHEN_LAYOUT_OUT, '撮影の出力先が要る');

test('網目を札3種と、灰色の敵が経路にいる魔力炉で撮る', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await startExpedition(page, { deck: { 弩砲: 3, 魔力炉: 3, 棘罠: 3, 石壁: 3 }, seed: WIDEST_HAND_SEED });
  const hand = page.getByRole('group', { name: '手札' });
  const board = page.getByTestId('board-wrapper');
  const shots: string[] = [];
  const shoot = async (file: string): Promise<void> => {
    const target = screenshotPath(`2026-09-29-ashen-rampart-iteration7-screen-layout-mesh-${file}.png`);
    if (target) {
      await board.screenshot({ path: target });
      shots.push(file);
    }
  };
  for (const [cardName, file] of [['弩砲', 'guard'], ['棘罠', 'trap']] as const) {
    const card = hand.getByRole('button', { name: new RegExp(`${cardName} コスト`) }).first();
    if ((await card.count()) === 0) continue;
    await card.click();
    await shoot(file);
    await card.click();
  }
  // 雑兵（北）が経路に出るまで待ってから魔力炉を選ぶ（層1 の最初の波は雑兵）
  await expect(page.locator('[data-testid^="enemy-marker"]').first()).toBeVisible({ timeout: 30_000 });
  const reactor = hand.getByRole('button', { name: /魔力炉 コスト/ }).first();
  if ((await reactor.count()) > 0) {
    await reactor.click();
    await shoot('reactor-on-path');
  }
  expect(shots.length).toBeGreaterThan(0);
});
```

注: 敵のマーカーの `data-testid` は `EnemyMarker.tsx` で確かめる（`grep -n "data-testid" src/features/ashen-rampart/presentation/EnemyMarker.tsx`）。違えばその値に合わせる。群れが写らない場合は、層1 の群れの台本（`prov-t1-b`「涸れ沢」）を引くシードを `1`〜`50` から探し（開始時の予告に「群れ」が出るもの）、`seed` を差し替える。

- [ ] **Step 2: 撮る**

```bash
npm run build
ASHEN_LAYOUT_OUT=$(pwd)/docs/superpowers/specs CI=1 PLAYWRIGHT_BROWSERS_PATH=$PW npx playwright test e2e/ashen-rampart/mesh-photos.spec.ts
git add e2e/ashen-rampart/mesh-photos.spec.ts docs/superpowers/specs/*screen-layout-mesh-*
git ls-files docs/superpowers/specs | grep screen-layout-mesh
git commit -m "test(ashen-rampart): 置けないセルの網目を撮って保全する"
```

- [ ] **Step 3: 本人に見せる（コントローラが行う。止まる分岐）**

順番を守る（設計書 §7.3 の1。先に新しい画像を見せると記憶が上書きされる）:
1. Task 1 の `before-board-guard.png` と `before-board-reactor-waiting.png` を見せ、「以前『置けないっぽい黒い表示』と言っていたのは、この画像のどこですか」と開いた形で聞く。答えを本人の言葉のまま設計書 §3.5 に追記する
2. `mesh-guard.png`・`mesh-trap.png`・`mesh-reactor-on-path.png` を見せ、「置けない場所と置ける場所は見分けられますか。灰色の敵と網目は区別できますか」と聞く
3. **見分けられない・区別できないと言われたら止める。** 網目の色か形を変える案（例: 点を明るい灰に・点を斜めの格子に）を2〜3個持って行き、選んでもらう。私の判断で変えない

Expected: 本人が「見分けられる」と答えたことを設計書に記録してコミット（`docs(ashen-rampart): 網目の見え方を本人に確かめた記録を残す`）してから Task 5 に進む。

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
- Consumes: `WaveDefinition`（`../domain/combat/waves`）・`ENEMY_IDS`・`getEnemySpec`・`getEnemyVisual`・`getShapeClipPath`
- Produces:
  - `abilityTextsOf(spec: EnemySpec): string[]`（`enemy-text.ts`。中身は `EnemyLegend.tsx` のまま）
  - `stageEnemyIdsOf(waves: readonly WaveDefinition[]): string[]`（`ENEMY_IDS` の順・重複なし）
  - `StageEnemyList: React.FC<{ waves: readonly WaveDefinition[] }>`（`<ul aria-label="このステージの敵">`、注記は `<p>`）
  - 注記の文言の定数 `RANGE_NOTE`・`ARMOR_NOTE`・`HEAL_NOTE`

- [ ] **Step 1: 失敗するテストを書く**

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
import { getEnemyVisual, getShapeClipPath } from './enemy-visual';
import { abilityTextsOf } from './enemy-text';
import { COLORS } from './theme';

export const RANGE_NOTE = '射程を持つ敵は、経路の脇に置いた守り手も削ります。札を選ぶと、射程の届く場所に斜線が出ます。';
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

const Swatch = styled.span<{ $color: string; $clip?: string }>`
  flex-shrink: 0;
  width: 12px;
  height: 12px;
  background: ${({ $color }) => $color};
  clip-path: ${({ $clip }) => $clip ?? 'none'};
  border-radius: ${({ $clip }) => ($clip ? '0' : '50%')};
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
            <Swatch $color={visual.color} $clip={getShapeClipPath(visual.shape)} />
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
- テスト: `grep -rn "凡例\|の能力を見る\|EnemyLegend" src/features/ashen-rampart` で残りを探し、凡例のボタンを押している単体テストは盤面の敵セルから開く形に直すか、凡例の入口のテストなら消す（`source: 'legend'` のログのテストは型の互換として残す。設計書 §6.1）
- 文言のテストを足す（`BoardInfoSlot.test.tsx` と開始説明のテスト）: `expect(INSPECT_HINT_TEXT).not.toContain('凡例')`・開始説明に「凡例」が無い

Run: `npx jest src/features/ashen-rampart/presentation`
Expected: PASS（`useAshenRampartGame.test.ts` は重いので `-t` で絞らない。この1回はコントローラが走らせてもよい）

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
  - `StageView` の DOM の testid: `battle-screen`・`battle-top-band`・`board-side`・`board-wrapper`・`info-column`・`info-preview`・`info-enemies`（Task 8 で中身をスクロールにする）・`info-more-below`（Task 8）・`life-loss-reason-slot`・`board-info-slot`・`low-screen-hint`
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
    renderStage();
    const screenEl = screen.getByTestId('battle-screen');
    const order = Array.from(screenEl.querySelectorAll('[data-testid]'))
      .map((el) => el.getAttribute('data-testid'))
      .filter((id) => ['battle-top-band', 'board-side', 'info-column', 'hand-band'].includes(id ?? ''));
    expect(order).toEqual(['battle-top-band', 'board-side', 'info-column', 'hand-band']);
  });

  it('情報の列は DOM で 予告 → 敵 → 続き → 理由 → 拒否理由 の順', () => {
    renderStage();
    const column = screen.getByTestId('info-column');
    const ids = Array.from(column.children).map((el) => el.getAttribute('data-testid'));
    expect(ids).toEqual(['info-preview', 'info-enemies', 'info-more-below', 'life-loss-reason-slot', 'board-info-slot']);
  });

  it('決着の表示は盤面の枠の子として描かれる', () => {
    renderStage({ initialState: settledState('won') });
    const wrapper = screen.getByTestId('board-wrapper');
    expect(within(wrapper).getByRole('button', { name: /獲得へ進む|遠征の結果へ/ })).toBeInTheDocument();
  });

  it('マウント時に文書の先頭へ戻す（デッキ構成のスクロール位置を持ち越さない）', () => {
    const scrollTo = jest.spyOn(window, 'scrollTo').mockImplementation(() => undefined);
    renderStage();
    expect(scrollTo).toHaveBeenCalledWith(0, 0);
    scrollTo.mockRestore();
  });

  it('低い画面の案内を2種類とも持つ（出し分けは CSS。E2E で測る）', () => {
    renderStage();
    const hint = screen.getByTestId('low-screen-hint');
    expect(hint).toHaveTextContent('画面を縦にすると盤面と手札を同時に見られます');
    expect(hint).toHaveTextContent('ウィンドウの高さを 500px 以上にすると盤面と手札を同時に見られます');
  });
});
```

注: `settledState('won')` は `outcome: 'won'` の `CombatState`。既存の `StageView.test.tsx` に決着を作る補助があればそれを使う（`grep -n "outcome" StageView.test.tsx`）。無ければ `createCombatState(...)` の戻り値に `{ ...state, outcome: 'won' as const }` を重ねる。`hand-band` は Task 7 で `HandArea` に付けるので、**この Task では `HandArea` の `Bar` に `data-testid="hand-band"` だけ先に足す**。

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

`BoardInfoSlot.tsx` の `Slot` の `height` を `${INSPECT_WRAP_SLOT_PX}px` に、`Hint` の `white-space: nowrap` を外す。**`InspectPanel.test.tsx` と `BoardInfoSlot.test.tsx` で `nowrap` や `INSPECT_ROW_HEIGHT_PX` を測っているテストは、新しい高さと折り返しに合わせて直す**（`grep -n "nowrap\|INSPECT_ROW_HEIGHT_PX\|BOARD_INFO_SLOT_HEIGHT_PX" src/features/ashen-rampart/presentation/*.test.tsx`）。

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
    <Screen data-testid="battle-screen">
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

- [ ] **Step 7: 走らせて通ることを確かめる**

Run: `npx jest src/features/ashen-rampart/presentation/StageView.test.tsx src/features/ashen-rampart/presentation/BattleTopBand.test.tsx src/features/ashen-rampart/presentation/RunStatusBar.test.tsx src/features/ashen-rampart/presentation/InspectPanel.test.tsx src/features/ashen-rampart/presentation/BoardInfoSlot.test.tsx src/features/ashen-rampart/presentation/ExpeditionView.test.tsx`
Expected: PASS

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

  it('簡略化の条件は 480px 以下だけでなく、横並びと縦1列の狭い幅にも効く', () => {
    expect(MEDIA_HAND_COMPACT).toContain(`max-width: ${HAND_COMPACT_STACKED_MAX_WIDTH_PX}px`);
    expect(MEDIA_HAND_COMPACT).toContain(`max-width: ${HAND_COMPACT_SIDE_BY_SIDE_MAX_WIDTH_PX}px`);
  });
});
```

注: `propsWithHand(n)` は既存の `HandArea.test.tsx` の props の作り方に合わせる（`grep -n "createCombatState\|hand:" HandArea.test.tsx`）。6枚の手札は `['reactor', 'ballista', 'ballista', 'cannon-tower', 'cannon-tower', 'piercer']` を `hand` に直接入れる。`appliedCssOf` はメディアクエリの中の宣言も返すので、`repeat(6, …)` が横並びのメディアクエリの中にあることまでは測れない（寸法は E2E で測る）。

- [ ] **Step 2: 走らせて失敗を確かめる**

Run: `npx jest src/features/ashen-rampart/presentation/HandArea.test.tsx`
Expected: FAIL

- [ ] **Step 3: 簡略化の閾値を仮に置く**

`layout-constants.ts`:

```ts
/**
 * 手札の札を簡略化する（属性バッジと2つ目以降の数値を隠す）条件（反復7 画面の寸法・設計書 §3.2・§3.4）
 *
 * 6枠にしたので、横並びでは 1枠の中身が最も幅の広い札（約171px）に足りない幅まで簡略化が要る。
 * 計算では約1360〜1375px（帯の余白8px・枠の間8px・札と捨てるボタンの間2px の置き方でぶれる）。
 * 縦1列の3列では約700px まで要る（481px で1枠の中身が約98px。Card の min-width 112px を下回る）。
 * 値は Step 6 の E2E で実測して決める。
 */
export const HAND_COMPACT_SIDE_BY_SIDE_MAX_WIDTH_PX = 1375;
export const HAND_COMPACT_STACKED_MAX_WIDTH_PX = 700;
export const MEDIA_HAND_COMPACT = [
  `(max-width: ${HAND_COMPACT_STACKED_MAX_WIDTH_PX}px)`,
  `${MEDIA_SIDE_BY_SIDE} and (max-width: ${HAND_COMPACT_SIDE_BY_SIDE_MAX_WIDTH_PX}px)`,
].join(', ');
```

注: 縦1列で幅 701〜1023px のときは3列なので、1枠は約 (幅 − 余白)/3。701px で約220px あり足りる。

- [ ] **Step 4: 手札の帯を直す**

`HandArea.tsx`:
- `HAND_NARROW_MAX_WIDTH` を消し、`Stat` と `Badges` のメディアクエリを `@media ${MEDIA_HAND_COMPACT}` に変える。コメントの「HAND_NARROW_MAX_WIDTH 以下でだけ隠す」を「MEDIA_HAND_COMPACT のときだけ隠す」に直す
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
- `<Cards role="group" aria-label="手札" data-slot-count={HAND_SLOT_COUNT}>`

- [ ] **Step 5: 走らせて通ることを確かめる**

Run: `npx jest src/features/ashen-rampart/presentation/HandArea.test.tsx`
Expected: PASS。既存の「`HAND_NARROW_MAX_WIDTH` 以下で隠す」を測るテストがあれば `MEDIA_HAND_COMPACT` に合わせて直す。

- [ ] **Step 6: 閾値と札の段の高さを実測する**

`e2e/ashen-rampart/screen-layout.spec.ts` を作り、次の計測だけを先に入れる（Task 11 で表明を足していく）:

```ts
import { test, expect } from '@playwright/test';
import { startExpedition, writeArtifact } from './layout-helpers';

const WIDEST_DECK = { 弩砲: 3, 徹甲弩: 3, 火砲台: 3, 魔力炉: 3 };

test('計測: 最も幅の広い札の中身の幅と、札の段の高さ', async ({ page }) => {
  const rows: unknown[] = [];
  for (const viewport of [
    { width: 1280, height: 720 }, { width: 1400, height: 720 }, { width: 1024, height: 720 },
    { width: 700, height: 800 }, { width: 600, height: 800 }, { width: 360, height: 740 },
  ]) {
    await page.setViewportSize(viewport);
    await startExpedition(page, { deck: WIDEST_DECK, seed: '1' });
    rows.push({
      viewport,
      cards: await page.evaluate(() =>
        Array.from(document.querySelectorAll('[role="group"][aria-label="手札"] > *')).map((slot) => {
          const card = slot.querySelector('button');
          return { slot: slot.getBoundingClientRect().width, scroll: card?.scrollWidth, client: card?.clientWidth, height: card?.getBoundingClientRect().height };
        })
      ),
    });
  }
  writeArtifact('2026-09-29-ashen-rampart-iteration7-screen-layout-hand-measure.json', rows);
  expect(rows).toHaveLength(6);
});
```

```bash
npm run build
ASHEN_LAYOUT_OUT=$(pwd)/docs/superpowers/specs CI=1 PLAYWRIGHT_BROWSERS_PATH=$PW npx playwright test e2e/ashen-rampart/screen-layout.spec.ts -g "計測"
```

JSON を読み、次を決めて `layout-constants.ts` を直す:
- `HAND_COMPACT_SIDE_BY_SIDE_MAX_WIDTH_PX`: 簡略化しない状態で `scroll > client` になる最大の幅（1400 で切れていなければ 1375 のまま。切れていれば幅を足して測り直す）
- `HAND_COMPACT_STACKED_MAX_WIDTH_PX`: 同じ考えで縦1列の3列
- `HAND_CARD_ROW_PX`: 各幅の `height` の最大値（50 と違えば直す。`handBandPx` のテストの期待値も直す）

決めた値と根拠（JSON のファイル名）を定数のコメントに書く。JSON を git に入れる。

- [ ] **Step 7: コミット**

```bash
git add src/features/ashen-rampart/presentation/ e2e/ashen-rampart/screen-layout.spec.ts docs/superpowers/specs/*hand-measure.json
git commit -m "feat(ashen-rampart): 手札の帯を6枠の格子にし、簡略化を実測した幅まで広げる"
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
  renderSummary();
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

`ExpeditionView.test.tsx` に足す（結果画面まで進める既存の補助を使う: `grep -n "説明をもう一度見る" ExpeditionView.test.tsx`）:

```tsx
it('結果画面から説明を開くと、下の結果画面は inert になる（Tab で届かない。設計書 §5）', () => {
  // …既存の手順で結果画面へ進み、記録して「説明をもう一度見る」を押す…
  expect(screen.getByTestId('ashen-rampart-start-overlay')).toBeInTheDocument();
  expect(screen.getByTestId('ashen-rampart-expedition-summary').closest('[inert]')).not.toBeNull();
});
```

注: 「…既存の手順で…」の部分は `ExpeditionView.test.tsx` の「説明をもう一度見る」のテストの手順をそのまま写す（書き換えない）。

- [ ] **Step 2: 走らせて失敗を確かめる**

Run: `npx jest src/features/ashen-rampart/presentation/ExpeditionSummary.test.tsx src/features/ashen-rampart/presentation/ExpeditionView.test.tsx`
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
import { boxOf, expectClickable, expectEachFullyVisible, expectFullyVisible, WIDEST_HAND_SEED } from './layout-helpers';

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
    await page.clock.runFor(15_000);
    const enemyCell = page.locator('[data-testid^="cell-"][data-path="true"]').filter({ has: page.locator('[data-testid^="enemy-marker"]') }).first();
    await enemyCell.click();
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
    for (let i = 0; i < 60 && (await cards.count()) < 5; i += 1) await page.clock.runFor(1_000);
    expect(await cards.count()).toBeGreaterThanOrEqual(5);
    await expectBattleVisible(page);
  });

  test('戦闘・決着と遠征の結果: 無配置の敗北で到達し、決着のボタン・記録の操作が画面の中', async ({ page }) => {
    await startExpedition(page, { installClock: true });
    await page.clock.runFor(130_000);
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
    await page.keyboard.press('Tab');
    const focusedInSummary = await page.evaluate(() =>
      Boolean(document.activeElement?.closest('[data-testid="ashen-rampart-expedition-summary"]'))
    );
    expect(focusedInSummary).toBe(false);
  });
});
```

（import に `type Page`・`NOTICE_STORAGE_KEY` を足す。開始説明の「開始」の時点は `startExpedition` の中でクリックする前に測れないので、次の1本を足す）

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
- 敵のマーカーの testid と、敵のいるセルの選び方は `EnemyMarker.tsx` と `BoardGrid.tsx` で確かめる。マーカーがセルの子でなければ（盤面の上に絶対配置なら）、マーカーの座標から `cell-x-y` を求めてクリックする
- 獲得3択の時点は Task 12 の台本で到達するので、ここでは測らない
- **1280×720 で手札の帯が画面に入らず、原因が外枠の余白（`GamePageWrapper` など）なら止めて報告する**（止まる分岐）

- [ ] **Step 2: 走らせる（コントローラ）**

```bash
npm run build
CI=1 PLAYWRIGHT_BROWSERS_PATH=$PW npx playwright test e2e/ashen-rampart/screen-layout.spec.ts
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
- Create: `src/features/ashen-rampart/application/simulation/e2e-fixtures.manual.test.ts`
- Create: `e2e/ashen-rampart/fixtures/six-card-hand.json`・`e2e/ashen-rampart/fixtures/reach-castle-town.json`
- Modify: `e2e/ashen-rampart/screen-layout.spec.ts`

**Interfaces:**
- Consumes: `startExpedition`（`application/use-cases/start-expedition.ts`）・`stepTick`・`drawStages`・`expedition-simulation.ts` の戦略
- Produces:
  - `six-card-hand.json`: `{ deck: Record<string, number>; seed: string; ticksToSixCards: number }`
  - `reach-castle-town.json`: `{ deck: Record<string, number>; seed: string; stages: Array<{ actions: Array<{ tick: number; cardName: string; cell: { x: number; y: number } }>; offerCardName?: string }> }`

- [ ] **Step 1: 6枚のシードを探す手動テストを書く**

```ts
// e2e-fixtures.manual.test.ts
/**
 * E2E の固定値を探す（手動で走らせる。CI では走らない: *.manual.test.ts）
 *
 * 1. 6枚の手札: 最も幅の広い札5枚＋魔力炉（6枚目は必ず魔力炉。deck.ts の drawOne）。
 *    何も置かずに時間だけ進め、手札が6枚になるシードを探す。
 * 2. 城下（prov-t3-a）への到達: 層3 で城下を引くシードで、既存の戦略が層1・2 を勝つ台本。
 */
```

中身の手順（コードは既存の API に合わせて書く。先に次を読む: `application/use-cases/start-expedition.ts`・`application/simulation/expedition-simulation.ts`・`expedition-replay.test.ts`・`domain/cards/deck-builder.ts` の `validateDeck`）:
1. デッキ = 弩砲3・徹甲弩3・火砲台3・魔力炉3 の id（`ballista`・`piercer`・`cannon-tower`・`reactor`）。`validateDeck` が通らなければ**止めて報告**（止まる分岐）
2. シード 1〜10,000 について、遠征を始めて層1 の戦闘状態を作り、行動なしで `stepTick` を回す。`state.deck.hand.length === 6` になった最初のシードと tick を記録。敗北より先に6枚にならなければ次のシード。見つからなければ**止めて報告**
3. 城下: シード 1〜10,000 について `drawStages` の層3 が `prov-t3-a` のものを選び、`expedition-simulation.ts` の貪欲な戦略（名前は読んで確かめる）で層1・2 を勝つものを探す。見つけたら、各ステージの行動（tick・札の名前・セル）と獲得で選んだ札の名前を記録
4. 2つを JSON で `e2e/ashen-rampart/fixtures/` に書く（`fs.writeFileSync`）

Run: `npx jest src/features/ashen-rampart/application/simulation/e2e-fixtures.manual.test.ts --testPathIgnorePatterns=[]`
（`*.manual.test.ts` が jest の設定で除外されていれば、`jest.config.js` の除外の書き方を読み、この1回だけ除外を外す方法で走らせる。設定ファイルは変えない）

- [ ] **Step 2: E2E を足す**

```ts
import sixCardHand from './fixtures/six-card-hand.json';
import reachCastleTown from './fixtures/reach-castle-town.json';

test.describe('1280×720 の追加の時点（設計書 §7.1）', () => {
  test.use({ viewport: { width: 1280, height: 720 } });

  test('手札が6枚になった時点: 6枚すべてが画面の中で、中身が切れていない', async ({ page }) => {
    await startExpedition(page, { deck: sixCardHand.deck, seed: sixCardHand.seed, installClock: true });
    await page.clock.runFor(sixCardHand.ticksToSixCards * 100 + 100);
    const cards = page.getByRole('group', { name: '手札' }).locator(':scope > *');
    await expect(cards).toHaveCount(6);
    await expectBattleVisible(page);
  });

  test('城下（6種）の開始直後と獲得3択: 画面の中、敵の欄の枠が画面の中', async ({ page }) => {
    await startExpedition(page, { deck: reachCastleTown.deck, seed: reachCastleTown.seed, installClock: true });
    for (const [index, stage] of reachCastleTown.stages.entries()) {
      let tick = 0;
      for (const action of stage.actions) {
        await page.clock.runFor((action.tick - tick) * 100);
        tick = action.tick;
        await page.getByRole('group', { name: '手札' }).getByRole('button', { name: new RegExp(`${action.cardName} コスト`) }).first().click();
        await page.getByTestId(`cell-${action.cell.x}-${action.cell.y}`).click();
      }
      const toOffer = page.getByRole('button', { name: '獲得へ進む' });
      for (let i = 0; i < 200 && (await toOffer.count()) === 0; i += 1) await page.clock.runFor(1_000);
      await expectFullyVisible(page, toOffer);
      await toOffer.click();
      const offers = page.getByRole('button', { name: /を加える$/ });
      await expectEachFullyVisible(page, offers);
      await page.getByRole('button', { name: `${stage.offerCardName} を加える` }).click();
      if (index === reachCastleTown.stages.length - 1) break;
    }
    await expect(page.getByRole('status', { name: '遠征の進み具合' })).toContainText('層 3 / 3');
    await expect(page.getByRole('list', { name: 'このステージの敵' }).getByRole('listitem')).toHaveCount(6);
    await expectBattleVisible(page);
    const hasOverflow = await page.getByTestId('info-enemies').evaluate((el) => el.scrollHeight > el.clientHeight + 1);
    await expect(page.getByTestId('info-more-below')).toHaveCSS('visibility', hasOverflow ? 'visible' : 'hidden');
  });
});
```

注:
- 台本の再生は、クリックが次の tick で反映される前提（`useAshenRampartGame` の `pendingRef`）。**ブラウザで層1・2 を勝てなければ止めて報告する**（止まる分岐）。1 tick ずれで負ける場合に限り、`runFor` を `(action.tick - tick - 1) * 100` に変えて1回だけ試してよい
- `resolveJsonModule` が E2E の tsconfig で無効なら、`fs.readFileSync` で読む
- 能力表示の最長（この計画の判断3）: 台本の中に篝火・鍛冶場（支援）と高台（2,3）への配置があれば、層3 の開始直後にその塔をタップして `board-info-slot` を `expectFullyVisible` で測る。**台本に無ければ、層1 の最初に「篝火を (1,3)・鍛冶場を (3,3)・弩砲を高台 (2,3)」の3手を足した別の1本を書く**（デッキに篝火・鍛冶場を入れた `deck` を使い、マナは `runFor` で貯める）。測った能力表示の `scrollHeight` を `writeArtifact('…-inspect-width.json', …)` で残す

- [ ] **Step 3: 走らせる（コントローラ）**

```bash
npm run build
ASHEN_LAYOUT_OUT=$(pwd)/docs/superpowers/specs CI=1 PLAYWRIGHT_BROWSERS_PATH=$PW npx playwright test e2e/ashen-rampart/screen-layout.spec.ts
```

Expected: PASS。能力表示が 104px の枠を超えたら `INSPECT_WRAP_SLOT_PX` を実測値に上げ、設計書 §3.2 の予算の表に実測値を追記する（上げた分だけ敵の欄が減ることも書く）。

- [ ] **Step 4: コミット**

```bash
git add src/features/ashen-rampart/application/simulation/e2e-fixtures.manual.test.ts e2e/ashen-rampart/ docs/superpowers/specs/*inspect-width.json src/features/ashen-rampart/presentation/layout-constants.ts
git commit -m "test(ashen-rampart): 城下の6種・6枚の手札・獲得3択・能力表示の最長を 1280×720 で測る"
```

---

### Task 13: E2E — 補助の寸法と、敵の欄があふれる高さ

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

**どの高さでもあふれなければ止めて報告する**（止まる分岐）。あふれる最も高い高さを `OVERFLOW_HEIGHT` として spec の定数に書く。

- [ ] **Step 2: あふれる寸法と補助の寸法の表明を書く**

```ts
test(`${OVERFLOW_HEIGHT}px: 敵の欄だけがスクロールし、「続きがあります」が出入りし、他は 0px`, async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: OVERFLOW_HEIGHT });
  await startExpedition(page, { seed: WIDEST_HAND_SEED, installClock: true });
  const more = page.getByTestId('info-more-below');
  await expect(more).toHaveCSS('visibility', 'visible');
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
    await page.clock.runFor(sixCardHand.ticksToSixCards * 100 + 100);
    await expectBattleVisible(page);
  });
}

test(`簡略化の閾値ちょうど（${HAND_COMPACT_SIDE_BY_SIDE_MAX_WIDTH_PX + 1}×720）: 簡略化しない側でも6枚が切れない`, async ({ page }) => {
  await page.setViewportSize({ width: HAND_COMPACT_SIDE_BY_SIDE_MAX_WIDTH_PX + 1, height: 720 });
  await startExpedition(page, { deck: sixCardHand.deck, seed: sixCardHand.seed, installClock: true });
  await page.clock.runFor(sixCardHand.ticksToSixCards * 100 + 100);
  await expectBattleVisible(page);
});

test('1920×940: 1マス 96px の上限', async ({ page }) => {
  await page.setViewportSize({ width: 1920, height: 940 });
  await startExpedition(page, { seed: WIDEST_HAND_SEED });
  expect((await boxOf(page, '[data-testid="board-wrapper"]')).width).toBeLessThanOrEqual(864 + 2);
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
  await page.clock.runFor(sixCardHand.ticksToSixCards * 100 + 100);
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
    await page.clock.runFor(1_000);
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
- 「盾衛 の能力を見る」の3行を、盤面の敵セルを押して `enemy-inspect-panel` を開く形に置き換える（Task 11 と同じ敵セルの選び方）
- 手札の要素は `[data-testid="hand-band"]` を測る

- [ ] **Step 4: 走らせる（コントローラ）**

```bash
npm run build
ASHEN_LAYOUT_OUT=$(pwd)/docs/superpowers/specs CI=1 PLAYWRIGHT_BROWSERS_PATH=$PW npx playwright test e2e/ashen-rampart/
```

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
ASHEN_LAYOUT_OUT=$(pwd)/docs/superpowers/specs CI=1 PLAYWRIGHT_BROWSERS_PATH=$PW npx playwright test e2e/ashen-rampart/screen-layout.spec.ts -g "計測"
git ls-files docs/superpowers/specs | grep screen-layout
```

Expected: `before`・`before-board-*`・`mesh-*`・`hand-measure`・`inspect-width`・`enemy-column`・`after` がすべて追跡されている（`after` は Step 3 で add する）。

- [ ] **Step 2: 設計書に実測を追記する**

`2026-09-29-...-screen-layout-design.md` の §3.2 の「盤面の寸法」「情報の列の高さの予算」の表の下に、`after.json` の 1280×720・1024×720・1366×630 の実測値（中央の行・盤面の幅と高さ・敵の欄の高さ・手札の帯の上端）を「実測（`<コミット>`・`after.json`）」として足す。計算値と 2px を超えて違う行は、違う理由を1行で書く。§3.2 の手札の簡略化の閾値と `HAND_CARD_ROW_PX` の決定値を `hand-measure.json` の名前とともに書く。§7.1 の「敵の欄があふれる寸法」に `OVERFLOW_HEIGHT` を書く。

- [ ] **Step 3: 親の設計書を直す**

`2026-09-23-...-design.md`:
- §4.0 a の行の出口（E2E の欄）を「1280×720 と 360×740。横並びは盤面と手札の両方を画面座標で 0px、縦1列は盤面を文書座標・手札を画面座標で 0px（画面の寸法の設計書 §3.4・§7.1）」に書き換える（2026-09-29 注記の文を置き換える）
- §7 の表の「画面全体の寸法」の扱いに「実装済み（<この Task のコミット>）。本人の確認（画面の寸法の設計書 §7.3 の2）待ち」を足す
- §7 の表の「置けるセルと置けないセルの見分け」に「網目を実装し、本人に画像で確かめた（Task 4）」を足す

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

設計書 §7.3 の2 の手順どおりに依頼する。最初の問いは「画面で困ったことはありましたか」だけにし、答えを先に示さない。その後で、遊んだ窓の寸法・切り替わりで迷ったか・網目・残り枚数の表示・1280×720 で手札の札が簡略化されていることを聞く。**通らなかったら段階3 の計画に進まない**。
