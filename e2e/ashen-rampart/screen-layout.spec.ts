// e2e/ashen-rampart/screen-layout.spec.ts
/**
 * E2E: 1280×720 の全時点と補助の寸法（反復7 画面の寸法・設計書 §7.1）
 *
 * 計画 Task 7 Step 7（手札の計測）・Task 11（1280×720 の各時点）・Task 12（城下・6枚の手札・
 * 獲得3択・能力表示の最長）・Task 13（補助の寸法・敵の欄があふれる高さ・低い画面）。
 * 計測は、名前を丸ごと -g に渡して1本ずつ走らせる（-g "計測" のように広く当てると、
 * 保全済みの JSON を後の値で上書きする）。
 *
 * 固定値（fixtures/*.json）は application/simulation/e2e-fixtures.manual.test.ts が書く。
 */
import { test, expect, type Browser, type Page } from '@playwright/test';
import * as fs from 'fs';
import * as path from 'path';
import {
  beginStage,
  advanceTicks,
  boxOf,
  clickEnemyOnBoard,
  expectClickable,
  expectEachFullyVisible,
  expectFullyVisible,
  handCardButton,
  NOTICE_STORAGE_KEY,
  reachCastleTownOf,
  startExpedition,
  WIDEST_HAND_SEED,
  writeArtifact,
  type Box,
} from './layout-helpers';

interface SixCardHandFixture {
  deck: Record<string, number>;
  seed: string;
  ticksToSixCards: number;
}

const fixtureOf = (file: string): SixCardHandFixture =>
  JSON.parse(fs.readFileSync(path.join(__dirname, 'fixtures', file), 'utf8')) as SixCardHandFixture;

/** 札の1枚ぶんの計測 */
interface HandCardMeasure {
  name: string | null | undefined;
  slotWidth: number;
  scrollWidth: number | undefined;
  clientWidth: number | undefined;
  scrollHeight: number | undefined;
  clientHeight: number | undefined;
  contentHeight: number;
}

/** 1つの幅の手札（6枚の時点）の札を測る */
const measureCards = (page: Page): Promise<HandCardMeasure[]> =>
  page.evaluate(() =>
    Array.from(document.querySelectorAll('[role="group"][aria-label="手札"] > *')).map((slot) => {
      const card = slot.querySelector('button');
      const parts = Array.from(card?.querySelectorAll('[data-hand-part]') ?? []);
      return {
        name: card?.getAttribute('aria-label'),
        slotWidth: slot.getBoundingClientRect().width,
        scrollWidth: card?.scrollWidth,
        clientWidth: card?.clientWidth,
        scrollHeight: card?.scrollHeight,
        clientHeight: card?.clientHeight,
        // 札は「絵｜文字の列（名前の行・数値の行）」の横並び。文字の列の高さと絵の高さの大きい方
        contentHeight: Math.max(
          parts.reduce((sum, part) => sum + part.getBoundingClientRect().height, 0),
          card?.querySelector('[data-testid^="card-art-"]')?.getBoundingClientRect().height ?? 0
        ),
      };
    })
  );

/**
 * 幅ごとに新しいコンテキストで遠征を始め、手札が6枚になった時点の札を測る
 *
 * startExpedition は page.clock.install と addInitScript を呼ぶので、同じ page で繰り返さない。
 */
const measureHand = async (
  browser: Browser,
  baseURL: string | undefined,
  widths: readonly number[],
  file: string
): Promise<unknown[]> => {
  const hand = fixtureOf(file);
  const rows: unknown[] = [];
  for (const width of widths) {
    const viewport = { width, height: width >= 1024 ? 720 : 900 };
    const context = await browser.newContext({ baseURL, viewport });
    try {
      const page = await context.newPage();
      await startExpedition(page, { deck: hand.deck, seed: hand.seed, installClock: true });
      await advanceTicks(page, hand.ticksToSixCards + 1);
      const cards = await measureCards(page);
      rows.push({ viewport, cardCount: cards.length, cards });
    } finally {
      await context.close();
    }
  }
  return rows;
};

const HAND_WIDTHS = [1720, 1600, 1440, 1280, 1262, 1100, 1024, 870, 800, 700, 600, 481, 400, 360] as const;
/** 1つの幅で遠征を始めて6枚まで進める時間の見込み（既定の 120 秒では14幅に足りない） */
const PER_WIDTH_TIMEOUT_MS = 60_000;

test('計測: 手札の札の中身（簡略化なし）', async ({ browser, baseURL }) => {
  test.setTimeout(HAND_WIDTHS.length * PER_WIDTH_TIMEOUT_MS);
  const rows = await measureHand(browser, baseURL, HAND_WIDTHS, 'six-card-hand.json');
  writeArtifact('2026-09-29-ashen-rampart-iteration7-screen-layout-hand-measure.json', rows);
  expect(rows).toHaveLength(HAND_WIDTHS.length);
});

test('計測: 手札の札の中身（簡略化あり）', async ({ browser, baseURL }) => {
  test.setTimeout(HAND_WIDTHS.length * PER_WIDTH_TIMEOUT_MS);
  // 簡略化した側で最も広い手札（業火・棘罠）で測る
  const rows = await measureHand(browser, baseURL, HAND_WIDTHS, 'six-card-hand-compact.json');
  writeArtifact('2026-09-29-ashen-rampart-iteration7-screen-layout-hand-measure-compact.json', rows);
  expect(rows).toHaveLength(HAND_WIDTHS.length);
});

// ---------------------------------------------------------------------------
// Task 11: 1280×720 の各時点（設計書 §7.1）
// ---------------------------------------------------------------------------

/** 情報の列の4つの欄（予告・敵の欄・ライフが減った理由・拒否理由／能力表示） */
const INFO_SLOTS = ['info-preview', 'info-enemies', 'life-loss-reason-slot', 'board-info-slot'] as const;
type SnapshotKey = 'board' | 'hand' | (typeof INFO_SLOTS)[number];
const SNAPSHOT_KEYS: readonly SnapshotKey[] = ['board', 'hand', ...INFO_SLOTS];
type Snapshot = Record<SnapshotKey, Box>;

/** 戦闘の各時点の間で 0px を測る要素の位置と高さ（画面座標。横並びは文書がスクロールしない） */
const snapshotOf = async (page: Page): Promise<Snapshot> => {
  const entries = await Promise.all(
    INFO_SLOTS.map(async (id) => [id, await boxOf(page, `[data-testid="${id}"]`)] as const)
  );
  return {
    board: await boxOf(page, '[data-testid="board-wrapper"]'),
    hand: await boxOf(page, '[data-testid="hand-band"]'),
    ...(Object.fromEntries(entries) as Record<(typeof INFO_SLOTS)[number], Box>),
  };
};

const handCardsOf = (page: Page) => page.getByRole('group', { name: '手札' }).locator(':scope > *');

/** 戦闘の時点で「完全に画面の中」にあるもの（設計書 §7.1 の表） */
const expectBattleVisible = async (page: Page): Promise<void> => {
  for (const id of ['board-wrapper', ...INFO_SLOTS]) {
    await expectFullyVisible(page, page.getByTestId(id));
  }
  await expectEachFullyVisible(page, handCardsOf(page));
  await expectFullyVisible(page, page.getByRole('button', { name: /一時停止|再開/ }));
};

/** 敵の欄が中身を隠しているか（隠していれば「続きがあります」が見える） */
const enemiesOverflow = (page: Page): Promise<boolean> =>
  page.getByTestId('info-enemies').evaluate((el) => el.scrollHeight > el.clientHeight + 1);

test.describe('1280×720（画面の寸法の設計書 §7.1）', () => {
  test.use({ viewport: { width: 1280, height: 720 } });

  test('デッキ構成: 開いた時点と一番下までスクロールした後に、開始ボタンと足元の帯が画面の中', async ({ page }) => {
    // startExpedition は開始まで進めるので、ここではデッキ構成だけを開く
    await page.addInitScript((key) => localStorage.setItem(key, 'true'), NOTICE_STORAGE_KEY);
    await page.goto('/ashen-rampart', { waitUntil: 'domcontentloaded', timeout: 90_000 });
    await page.getByRole('button', { name: /速攻型 を読み込む/ }).click();
    await expectFullyVisible(page, page.getByRole('button', { name: 'この構成で始める' }));
    await expectFullyVisible(page, page.getByTestId('deck-remaining'));
    await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
    await expectFullyVisible(page, page.getByRole('button', { name: 'この構成で始める' }));
    await expectFullyVisible(page, page.getByTestId('deck-remaining'));
  });

  test('地図と初手を見る時間: 地図の全体・手札・最初の波・「開始」が画面の中', async ({ page }) => {
    // startExpedition の中では「開始」を押す前に測れないので、ここで押す手前まで進める
    await page.addInitScript((key) => {
      localStorage.setItem(key, 'true');
      localStorage.removeItem('ashen-rampart:briefing-seen-v2');
    }, NOTICE_STORAGE_KEY);
    await page.goto('/ashen-rampart', { waitUntil: 'domcontentloaded', timeout: 90_000 });
    await page.getByRole('button', { name: /速攻型 を読み込む/ }).click();
    await page.getByRole('button', { name: 'この構成で始める' }).click();
    await expectFullyVisible(page, page.getByRole('button', { name: '開始' }));
    await expect(page.getByTestId('board-wrapper')).toBeInViewport({ ratio: 1 });
    await expectEachFullyVisible(page, handCardsOf(page));
    // 地図の説明は押せない飾り（pointer-events: none）なので、覆いの検査はせず画面の中にあることだけを見る
    for (const label of await page.getByTestId('prepare-label').all()) {
      await expect(label).toBeInViewport({ ratio: 1 });
    }
    for (const name of ['やめる', '説明']) {
      await expectFullyVisible(page, page.getByRole('button', { name, exact: true }));
    }
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  });

  test('戦闘: 開始直後・札を選択・敵の能力表示で画面の中、時点の間で 0px', async ({ page }) => {
    await startExpedition(page, { seed: WIDEST_HAND_SEED, scrollDeckToBottom: true, installClock: true });
    expect(await page.evaluate(() => window.scrollY)).toBe(0);
    const snapshots = [await snapshotOf(page)];
    await expectBattleVisible(page);
    // 層1 は敵の種類が少ないので、敵の欄はスクロールしない（全行と注記が見える）
    expect(await enemiesOverflow(page)).toBe(false);
    await expect(page.getByTestId('info-more-below')).toHaveCSS('visibility', 'hidden');

    await page.getByRole('button', { name: /弩砲 コスト2/ }).click();
    snapshots.push(await snapshotOf(page));
    await expectBattleVisible(page);

    await page.getByRole('button', { name: /弩砲 コスト2/ }).click(); // 選択を外す
    // 層1（このシードは隘路）の最初の波は雑兵2（西）。秒読みの 90 tick の後に出て、
    // 無配置なら tick 130 で道の上にいる（9マスの道を約80 tick で進む。反復8 で台本が変わった。
    // 雑兵が盤面にいることはコントローラが E2E で確かめる）
    await advanceTicks(page, 130);
    await clickEnemyOnBoard(page, '雑兵');
    await expect(page.getByTestId('enemy-inspect-panel')).toBeVisible();
    snapshots.push(await snapshotOf(page));
    await expectBattleVisible(page);

    for (const key of SNAPSHOT_KEYS) {
      for (const prop of ['top', 'height'] as const) {
        const values = snapshots.map((snapshot) => snapshot[key][prop]);
        expect(Math.max(...values) - Math.min(...values), `${key}.${prop}`).toBe(0);
      }
    }
    expect(new Set(snapshots.map((snapshot) => snapshot.board.width)).size).toBe(1);
    // 文書のスクロールが無いことだけでは合格にしない（外枠の overflow: hidden で満たせる。設計書 §7.1）
    expect(await page.evaluate(() => document.documentElement.scrollHeight <= innerHeight)).toBe(true);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    // trial は位置と 0px の測定をすべて終えた後に行う（要素をスクロールさせうるため。設計書 §7.1 の3）
    await expectClickable(page.getByRole('button', { name: /一時停止|再開/ }));
  });

  test('戦闘: 手札が5枚になった時点', async ({ page }) => {
    await startExpedition(page, { seed: WIDEST_HAND_SEED, installClock: true });
    const cards = handCardsOf(page);
    for (let i = 0; i < 60 && (await cards.count()) < 5; i += 1) await advanceTicks(page, 10);
    expect(await cards.count()).toBeGreaterThanOrEqual(5);
    await expectBattleVisible(page);
  });

  test('戦闘: 徴発（LevyChoice）は描画されない（設計書 §3.2）', async ({ page }) => {
    // 「徴発」の文字は開始説明（StartOverlay）にも戦闘画面の他の所にも無い（2026-12-04 に grep で確認）
    await startExpedition(page, { seed: WIDEST_HAND_SEED });
    await expect(page.getByText(/徴発/)).toHaveCount(0);
  });

  test('戦闘・決着と遠征の結果: 無配置の敗北で到達し、決着のボタン・結果の操作が画面の中', async ({ page }) => {
    await startExpedition(page, { installClock: true });
    // 無配置の敗北まで 1,300 tick で足りる（2026-09-29 に確認。段階3 の層1 は隘路 380・涸れ沢 360 tick で負ける。2026-12-06）
    await advanceTicks(page, 1_300);
    const settle = page.getByRole('button', { name: '遠征の結果へ' });
    await expectFullyVisible(page, settle);
    await expectClickable(settle);
    await settle.click();
    // 結果はすぐ出る（メモ欄・関門は無い）
    await expect(page.getByRole('heading', { name: /遠征は層\d で潰えた|遠征を踏破した/ })).toBeVisible();
    for (const name of ['同じ敵に組み直して挑む', '新しい敵に挑む', '説明をもう一度見る']) {
      await expectFullyVisible(page, page.getByRole('button', { name }));
    }
    await page.getByRole('button', { name: '説明をもう一度見る' }).click();
    await expectFullyVisible(page, page.getByRole('button', { name: '閉じる' }));
    // 1回の Tab では inert が無くても文書の外へ出るので、一巡以上押して一度も入らないことを見る
    const focusables = await page.evaluate(() => document.querySelectorAll('button, textarea, input, a[href]').length);
    for (let i = 0; i < focusables + 2; i += 1) {
      await page.keyboard.press('Tab');
      const isInSummary = await page.evaluate(() =>
        Boolean(document.activeElement?.closest('[data-testid="ashen-rampart-expedition-summary"]'))
      );
      expect(isInSummary, `Tab ${i + 1} 回目`).toBe(false);
    }
  });
});

// ---------------------------------------------------------------------------
// Task 12: 城下（反復8 で7種）・6枚の手札・獲得3択・能力表示の最長（設計書 §7.1）
// ---------------------------------------------------------------------------

/** 簡略化しない側で最も広い6枚（徹甲弩を含む） */
const sixCardHand = fixtureOf('six-card-hand.json');
/** 簡略化した側で最も広い6枚（業火・棘罠を含む）。1280×720 は簡略化した側（1719px 以下） */
const sixCardHandCompact = fixtureOf('six-card-hand-compact.json');

/** 6枚になるまで時計を進める（魔力炉が上限を超えて入る tick の次の tick） */
const advanceToSixCards = async (page: Page, hand: SixCardHandFixture): Promise<void> => {
  await advanceTicks(page, hand.ticksToSixCards + 1);
  await expect(handCardsOf(page)).toHaveCount(6);
};

test.describe('1280×720 の追加の時点（設計書 §7.1）', () => {
  test.use({ viewport: { width: 1280, height: 720 } });

  for (const [label, hand] of [
    ['簡略化した側で最も広い手札', sixCardHandCompact],
    ['簡略化しない側で最も広い手札', sixCardHand],
  ] as const) {
    test(`手札が6枚になった時点（${label}）: 6枚すべてが画面の中で、中身が切れていない`, async ({ page }) => {
      await startExpedition(page, { deck: hand.deck, seed: hand.seed, installClock: true });
      await advanceToSixCards(page, hand);
      await expectBattleVisible(page);
    });
  }

  test('城下（7種）の開始直後と獲得3択: 画面の中、敵の欄の枠が画面の中', async ({ page }) => {
    // 層1・2 を台本で勝ち進めるので、1本で数分かかる
    test.setTimeout(10 * 60 * 1000);
    const reachCastleTown = reachCastleTownOf();
    await startExpedition(page, { deck: reachCastleTown.deck, seed: reachCastleTown.seed, installClock: true });
    for (const [index, stage] of reachCastleTown.stages.entries()) {
      let tick = 0;
      for (const action of stage.actions) {
        // 時計は止まっているので、操作の間に tick は進まない（layout-helpers の pauseAt）。
        // 押した操作は次の tick で反映される（useAshenRampartGame の pendingRef）。台本の tick も同じ約束
        await advanceTicks(page, action.tick - tick);
        tick = action.tick;
        // 台本の名前は「弩砲+」のように + を含みうるので、エスケープする補助で引く
        await handCardButton(page, action.cardName).first().click();
        await page.getByTestId(`cell-${action.cell.x}-${action.cell.y}`).click();
        const inspectCell = reachCastleTown.inspectCell;
        if (index === 0 && inspectCell && action.cell.x === inspectCell.x && action.cell.y === inspectCell.y) {
          // 置いた手は次の tick で盤面に載るので、1 tick 進めてから能力表示を開く。
          // 台本の最後の手の後では層1 の勝利が先に決まり、決着の表示が盤面を覆うので、
          // 支援と高台の形ができた手（inspectCell に置く手）の直後に開く
          await advanceTicks(page, 1);
          tick += 1;
          const { x, y } = inspectCell;
          await page.getByTestId(`cell-${x}-${y}`).click();
          await expect(page.getByTestId('inspect-panel')).toBeVisible();
          await expectFullyVisible(page, page.getByTestId('board-info-slot'));
          writeArtifact('2026-09-29-ashen-rampart-iteration7-screen-layout-inspect-width.json', {
            cell: reachCastleTown.inspectCell,
            panel: await page
              .getByTestId('inspect-panel')
              .evaluate((el) => ({ scrollHeight: el.scrollHeight, clientWidth: el.clientWidth, text: el.textContent })),
            slotHeight: (await boxOf(page, '[data-testid="board-info-slot"]')).height,
          });
          await page.getByTestId(`cell-${x}-${y}`).click();
        }
      }
      const toOffer = page.getByRole('button', { name: '獲得へ進む' });
      for (let i = 0; i < 200 && (await toOffer.count()) === 0; i += 1) await advanceTicks(page, 10);
      await expectFullyVisible(page, toOffer);
      await toOffer.click();
      const offers = page.getByRole('button', { name: /を強化$/ });
      await expectEachFullyVisible(page, offers);
      await page.getByRole('button', { name: `${stage.upgradeCardName}を強化` }).click();
      await beginStage(page);
    }
    // シードが城下を引かなかったときに、7種の検査が別のステージで通らないようにする
    const progress = page.getByRole('status', { name: '遠征の進み具合' });
    await expect(progress).toContainText('層 3 / 3');
    await expect(progress).toContainText('城下');
    await expect(page.getByRole('list', { name: 'このステージの敵' }).getByRole('listitem')).toHaveCount(7); // 反復8 の台本で城下は7種（俊足・群れ・雑兵・鴉・癒し手・重装・盾衛）
    // 城下では敵の全行は求めない（敵の欄は枠の中でスクロールしてよい。設計書 §7.1）
    await expectBattleVisible(page);
    const hasOverflow = await enemiesOverflow(page);
    await expect(page.getByTestId('info-more-below')).toHaveCSS('visibility', hasOverflow ? 'visible' : 'hidden');
  });
});

// ---------------------------------------------------------------------------
// Task 13: 補助の寸法と、敵の欄があふれる高さ（設計書 §7.1）
// ---------------------------------------------------------------------------

/**
 * 層1 の敵の欄があふれる、横並びの最も高い高さ（px）
 *
 * 「計測: 層1 の敵の欄があふれる、横並びの最も高い高さ」の結果（enemy-column.json）を見て書く。
 * 未計測の null のままだと、あふれる寸法のテストは赤になる（黙って通さない）
 */
const OVERFLOW_HEIGHT: number | null = 540; // 2026-12-17 反復8 で測り直した（…-enemy-column.json）: 層1 の隘路が2種（雑兵・重装）になり、550px であふれず 540px であふれる（中身 94px・枠 87px）。以前の記録: 2026-12-06 段階3 で測り直した（…-enemy-column.json）: 層1 が隘路（3種）になり、580px であふれず 570px であふれる（中身 126px・枠 117px）。段階3 の前は 540px

/** layout-constants.ts の HAND_COMPACT_SIDE_BY_SIDE_MAX_WIDTH_PX（E2E は製品の TS を解かないので写す） */
const HAND_COMPACT_SIDE_BY_SIDE_MAX_WIDTH_PX = 1719;

/** 計測で下りていく高さ（1280×720 は層1 であふれないことを上で測っている） */
const OVERFLOW_SEARCH_FROM = 710;
const OVERFLOW_SEARCH_TO = 500;
const OVERFLOW_SEARCH_STEP = 10;

test('計測: 層1 の敵の欄があふれる、横並びの最も高い高さ', async ({ browser, baseURL }) => {
  const heights: number[] = [];
  for (let height = OVERFLOW_SEARCH_FROM; height >= OVERFLOW_SEARCH_TO; height -= OVERFLOW_SEARCH_STEP) {
    heights.push(height);
  }
  test.setTimeout(heights.length * 30_000);
  const found: Array<{ height: number; overflow: boolean; scrollHeight: number; clientHeight: number }> = [];
  for (const height of heights) {
    // startExpedition は addInitScript を足すので、高さごとに新しいコンテキストで始める
    const context = await browser.newContext({ baseURL, viewport: { width: 1280, height } });
    try {
      const page = await context.newPage();
      await startExpedition(page, { seed: WIDEST_HAND_SEED });
      const size = await page
        .getByTestId('info-enemies')
        .evaluate((el) => ({ scrollHeight: el.scrollHeight, clientHeight: el.clientHeight }));
      found.push({ height, overflow: size.scrollHeight > size.clientHeight + 1, ...size });
    } finally {
      await context.close();
    }
  }
  writeArtifact('2026-09-29-ashen-rampart-iteration7-screen-layout-enemy-column.json', found);
  // どの高さでもあふれなければ止めて報告する（計画の止まる分岐）
  expect(found.some((f) => f.overflow)).toBe(true);
});

test(`${OVERFLOW_HEIGHT ?? '未計測'}px: 敵の欄だけがスクロールし、「続きがあります」が出入りし、他は 0px`, async ({ page }) => {
  expect(OVERFLOW_HEIGHT, '計測の結果を OVERFLOW_HEIGHT に書く（計画 Task 13 Step 1）').not.toBeNull();
  await page.setViewportSize({ width: 1280, height: OVERFLOW_HEIGHT ?? 0 });
  await startExpedition(page, { seed: WIDEST_HAND_SEED, installClock: true });
  const more = page.getByTestId('info-more-below');
  await expect(more).toHaveCSS('visibility', 'visible');
  await expect(more).toBeInViewport({ ratio: 1 });
  const before = await snapshotOf(page);
  await page.getByTestId('info-enemies').evaluate((el) => el.scrollTo(0, el.scrollHeight));
  await expect(more).toHaveCSS('visibility', 'hidden');
  // 最後の注記が完全に欄の中に入る（toBeInViewport は祖先のクリップも見る）
  const lastNote = page.getByTestId('info-enemies').locator('p').last();
  await expect(lastNote).toBeInViewport({ ratio: 1 });
  const after = await snapshotOf(page);
  for (const key of ['board', 'hand', 'info-preview', 'life-loss-reason-slot', 'board-info-slot'] as const) {
    expect(after[key].top, key).toBe(before[key].top);
  }
  // 文書と情報の列の全体はスクロールしない（敵の欄だけがスクロールする）
  expect(await page.evaluate(() => window.scrollY)).toBe(0);
  expect(await page.getByTestId('info-column').evaluate((el) => el.scrollTop)).toBe(0);
});

for (const viewport of [{ width: 1024, height: 720 }, { width: 1366, height: 630 }]) {
  // どちらも簡略化した側（1719px 以下）なので、簡略化した側で最も広い手札で測る（2026-12-04 追記）
  test(`${viewport.width}×${viewport.height}: 最も幅の広い5枚＋魔力炉の手札で戦闘が画面の中`, async ({ page }) => {
    await page.setViewportSize(viewport);
    await startExpedition(page, { deck: sixCardHandCompact.deck, seed: sixCardHandCompact.seed, installClock: true });
    await advanceToSixCards(page, sixCardHandCompact);
    await expectBattleVisible(page);
  });
}

test(`簡略化の閾値ちょうど（${HAND_COMPACT_SIDE_BY_SIDE_MAX_WIDTH_PX + 1}×720）: 簡略化しない側でも6枚が切れない`, async ({ page }) => {
  await page.setViewportSize({ width: HAND_COMPACT_SIDE_BY_SIDE_MAX_WIDTH_PX + 1, height: 720 });
  await startExpedition(page, { deck: sixCardHand.deck, seed: sixCardHand.seed, installClock: true });
  await advanceToSixCards(page, sixCardHand);
  await expectBattleVisible(page);
});

test('1920×940: 1マス 96px の上限（盤面の Frame の max-width 720px が外れている）', async ({ page }) => {
  await page.setViewportSize({ width: 1920, height: 940 });
  await startExpedition(page, { seed: WIDEST_HAND_SEED });
  // マスの幅の9倍では盤面の枠線（左右 1px）が抜けて 862px 弱になるので、盤面の外枠（マスの親）の幅で測る
  const boardWidth = await page
    .getByTestId('cell-0-0')
    .evaluate((cell) => cell.parentElement?.getBoundingClientRect().width ?? 0);
  expect(boardWidth).toBeGreaterThanOrEqual(864 - 1);
  expect(boardWidth).toBeLessThanOrEqual(864 + 1);
  await expectBattleVisible(page);
});

for (const viewport of [{ width: 1000, height: 700 }, { width: 360, height: 740 }]) {
  test(`${viewport.width}×${viewport.height}（縦1列）: 下までスクロールしてから開始しても、盤面と手札の帯が同時に画面の中`, async ({ page }) => {
    await page.setViewportSize(viewport);
    await startExpedition(page, { seed: WIDEST_HAND_SEED, scrollDeckToBottom: true });
    await expect(page.getByTestId('board-wrapper')).toBeInViewport({ ratio: 1 });
    // toBeInViewport と中心の1点では兄弟要素の覆いを見逃すので、上下の関係を明示して測る（設計書 §3.4）
    const board = await boxOf(page, '[data-testid="board-wrapper"]');
    const hand = await boxOf(page, '[data-testid="hand-band"]');
    // 帯は sticky なので toBeInViewport では測らない。Chromium 161 の交差判定は盤面の高さの端数（0.33px）を
    // 差し引き、帯がぴったり収まっていても ratio が 1 にならない。実際の座標で画面の中にあることを測る
    expect(hand.top).toBeGreaterThanOrEqual(0);
    expect(hand.bottom).toBeLessThanOrEqual(viewport.height);
    expect(board.bottom).toBeLessThanOrEqual(hand.top);
    const infoSlot = await boxOf(page, '[data-testid="board-info-slot"]');
    expect(infoSlot.top).toBeGreaterThanOrEqual(board.bottom);
    expect(infoSlot.top - board.bottom).toBeLessThan(40);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  });
}

test('600×800（縦1列の3列）: 最も幅の広い5枚＋魔力炉の札の中身が切れていない', async ({ page }) => {
  // 600px は縦1列の簡略化した側（869px 以下）なので、簡略化した側で最も広い手札で測る
  await page.setViewportSize({ width: 600, height: 800 });
  await startExpedition(page, { deck: sixCardHandCompact.deck, seed: sixCardHandCompact.seed, installClock: true });
  await advanceToSixCards(page, sixCardHandCompact);
  await page.getByTestId('hand-band').scrollIntoViewIfNeeded();
  await expectEachFullyVisible(page, handCardsOf(page));
});

test('360×740: 6枚の手札（簡略化した側で最も広い）が2列の枠の中で切れていない', async ({ page }) => {
  // 札に絵が入った後、2列の1枠に収まるかを測る（2026-12-04 追記）
  await page.setViewportSize({ width: 360, height: 740 });
  await startExpedition(page, { deck: sixCardHandCompact.deck, seed: sixCardHandCompact.seed, installClock: true });
  await advanceToSixCards(page, sixCardHandCompact);
  await expectEachFullyVisible(page, handCardsOf(page));
});

test('360×740: 手札が1枚から6枚まで変わっても帯の上端と高さが 0px', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await startExpedition(page, { deck: sixCardHand.deck, seed: sixCardHand.seed, installClock: true });
  const samples: Array<{ count: number; top: number; height: number }> = [];
  const cards = handCardsOf(page);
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
  test('740×360 のタッチ端末: 縦にする案内が出て、手札の帯とデッキ構成の足元の帯が固定されていない', async ({ browser, baseURL }) => {
    const context = await browser.newContext({ baseURL, viewport: { width: 740, height: 360 }, hasTouch: true });
    try {
      const page = await context.newPage();
      await page.addInitScript((key) => {
        localStorage.setItem(key, 'true');
        localStorage.removeItem('ashen-rampart:briefing-seen-v2');
      }, NOTICE_STORAGE_KEY);
      await page.goto('/ashen-rampart', { waitUntil: 'domcontentloaded', timeout: 90_000 });
      await page.getByRole('button', { name: /速攻型 を読み込む/ }).click();
      const footerPosition = await page
        .getByTestId('deck-remaining')
        .evaluate((el) => (el.parentElement ? getComputedStyle(el.parentElement).position : ''));
      expect(footerPosition).toBe('static');
      await page.getByRole('button', { name: 'この構成で始める' }).click();
      await page.getByRole('button', { name: '開始' }).click();
      await expect(page.getByText('画面を縦にすると盤面と手札を同時に見られます')).toBeVisible();
      await expect(page.getByText('ウィンドウの高さを 500px 以上にすると盤面と手札を同時に見られます')).toBeHidden();
      const handPosition = await page
        .getByTestId('hand-band')
        .evaluate((el) => (el.parentElement ? getComputedStyle(el.parentElement).position : ''));
      expect(handPosition).toBe('static');
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    } finally {
      await context.close();
    }
  });

  test('1280×480 の PC の窓: 窓の高さの案内が出て、縦にする案内は出ない', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 480 });
    await startExpedition(page, { seed: WIDEST_HAND_SEED });
    await expect(page.getByText('ウィンドウの高さを 500px 以上にすると盤面と手札を同時に見られます')).toBeVisible();
    await expect(page.getByText('画面を縦にすると盤面と手札を同時に見られます')).toBeHidden();
  });
});

// ---------------------------------------------------------------------------
// Task 14: 変更後の計測の保全（設計書 §7.4 の after.json）
// ---------------------------------------------------------------------------

const AFTER_VIEWPORTS = [
  { width: 1280, height: 720 },
  { width: 1024, height: 720 },
  { width: 1366, height: 630 },
  { width: 1536, height: 730 },
  { width: 1920, height: 940 },
  { width: 1000, height: 700 },
  { width: 360, height: 740 },
] as const;

/** 0px を測る要素に加えて、§3.2 の表と比べる中央の行・情報の列・上の帯・手札の札の行・文書の寸法を測る */
const afterSnapshotOf = async (page: Page) => ({
  ...(await snapshotOf(page)),
  topBand: await boxOf(page, '[data-testid="battle-top-band"]'),
  // 盤面側の枠はグリッドの中央の行そのもの（横並び）
  boardSide: await boxOf(page, '[data-testid="board-side"]'),
  infoColumn: await boxOf(page, '[data-testid="info-column"]'),
  handCards: await boxOf(page, '[role="group"][aria-label="手札"]'),
  document: await page.evaluate(() => ({
    scrollHeight: document.documentElement.scrollHeight,
    scrollWidth: document.documentElement.scrollWidth,
    innerHeight,
    innerWidth,
  })),
});

test('計測: 変更後の各寸法の要素の位置と高さ', async ({ browser, baseURL }) => {
  test.setTimeout(AFTER_VIEWPORTS.length * 60_000);
  const results: Record<string, unknown> = {};
  for (const viewport of AFTER_VIEWPORTS) {
    // startExpedition は addInitScript を足すので、寸法ごとに新しいコンテキストで始める
    const context = await browser.newContext({ baseURL, viewport });
    try {
      const page = await context.newPage();
      await startExpedition(page, { seed: WIDEST_HAND_SEED });
      results[`${viewport.width}x${viewport.height}`] = await afterSnapshotOf(page);
    } finally {
      await context.close();
    }
  }
  writeArtifact('2026-09-29-ashen-rampart-iteration7-screen-layout-after.json', {
    measuredAt: new Date().toISOString(),
    results,
  });
  expect(Object.keys(results)).toHaveLength(AFTER_VIEWPORTS.length);
});
