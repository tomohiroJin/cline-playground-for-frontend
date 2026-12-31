// e2e/ashen-rampart/upgrade.spec.ts
/**
 * E2E: 獲得＝強化（獲得を強化に作り直した計画 Task 6 Step 4・設計書 §8）
 *
 * 城下の台本（fixtures/reach-castle-town.json）で層1 を勝ち、3択で「弩砲を強化」を選ぶと、
 * 層2 の手札と盤面の弩砲が「弩砲+」で金の縁（data-upgraded="true"）になる。
 * 層2 の後に火砲台を強化し、層3 の手札で名前の最も長い「火砲台+」が来ても、
 * 手札の札の高さが 50px（layout-constants.ts の HAND_CARD_ROW_PX）を超えない。
 *
 * 台本は application/simulation/e2e-fixtures.manual.test.ts の「城下」が書く。
 * 層1・2 を台本で勝ち進めるので、1本で数分かかる。
 */
import { test, expect, type Page } from '@playwright/test';
import {
  beginStage,
  advanceTicks,
  expectFullyVisible,
  handCardButton,
  playScript,
  proceedToOffer,
  reachCastleTownOf,
  startExpedition,
  waitForCardInHand,
} from './layout-helpers';

/** layout-constants.ts の HAND_CARD_ROW_PX の写し（e2e から製品のコードは import しない） */
const HAND_CARD_ROW_PX = 50;
const BALLISTA = '弩砲';
const UPGRADED_BALLISTA = '弩砲+';
const UPGRADED_CANNON = '火砲台+';
/** 火砲台+ が来る tick まで進めた後、ブラウザと台本の tick のずれに備えて待つ最大の秒数 */
const CARD_WAIT_SLACK_SECONDS = 3;

test.use({ viewport: { width: 1280, height: 720 } });

/** 手札の札の高さがすべて HAND_CARD_ROW_PX 以下 */
const expectHandCardsWithinRow = async (page: Page): Promise<void> => {
  const cards = page.getByRole('group', { name: '手札' }).getByRole('button', { name: / コスト\d/ });
  const heights = await cards.evaluateAll((els) => els.map((el) => el.getBoundingClientRect().height));
  test.info().annotations.push({ type: 'hand-heights', description: JSON.stringify(heights) });
  expect(heights.length).toBeGreaterThan(0);
  heights.forEach((height) => expect(height).toBeLessThanOrEqual(HAND_CARD_ROW_PX));
};

/** 盤面の台座のうち、強化した札（data-upgraded="true"）でその名前のもの */
const upgradedPlatesOf = (page: Page, cardName: string) =>
  page
    .getByTestId('board-wrapper')
    .locator('[data-testid^="unit-plate-"][data-upgraded="true"]')
    .and(page.locator(`[aria-label$=" ${cardName}"]`));

test('3択で弩砲を強化すると、層2 の手札と盤面の弩砲が「弩砲+」で金の縁になり、手札の高さは変わらない', async ({ page }) => {
  test.setTimeout(10 * 60 * 1000);
  const fixture = reachCastleTownOf();
  const [tier1, tier2] = fixture.stages;
  if (!tier1 || !tier2) throw new Error('台本に層1・層2 が無い');
  // 層1 の後は必ず弩砲を強化する（計画 Task 6 Step 3 の決まり）
  expect(tier1.upgradeCardName).toBe(BALLISTA);

  // 盤面と手札に弩砲+ がある時点（fixture の説明のとおり +1 まで進めて見る）
  const ballistaCheckTick = fixture.upgradedBallistaTick + 1;
  await startExpedition(page, { deck: fixture.deck, seed: fixture.seed, installClock: true });

  await test.step('層1 を台本で勝ち、3択で弩砲を強化する', async () => {
    await playScript(page, tier1.actions);
    await proceedToOffer(page);
    const offer = page.getByRole('button', { name: `${BALLISTA}を強化` });
    await expect(offer).toBeVisible();
    // 3択の中に強化後の絵（金の縁と星）と「強化前 → 強化後」の行がある（Task 5）
    await expect(offer.getByTestId('upgrade-mark')).toHaveCount(1);
    await expect(offer).toContainText('→');
    await offer.click();
    await expect(page.getByRole('status', { name: '遠征の進み具合' })).toContainText('層 2 / 3');
    await beginStage(page);
  });

  await test.step('層2: 盤面と手札の両方に弩砲+ があり、どちらも金の縁', async () => {
    await playScript(page, tier2.actions, ballistaCheckTick);
    const upgradedInHand = handCardButton(page, UPGRADED_BALLISTA);
    await expect(upgradedInHand.first()).toBeVisible();
    await expect(upgradedInHand.first().locator('[data-upgraded="true"]')).toHaveCount(1);
    await expect(upgradedInHand.first()).toContainText(UPGRADED_BALLISTA);
    // デッキの弩砲はすべて強化されている（強化していない弩砲は手札に無い）
    await expect(handCardButton(page, BALLISTA)).toHaveCount(0);
    await expect(upgradedPlatesOf(page, UPGRADED_BALLISTA).first()).toBeVisible();
    await expectHandCardsWithinRow(page);
  });

  await test.step('層2 を勝ち、火砲台を強化する', async () => {
    // 確かめた時点より後の手も置いて層2 を勝つ（台本は層2 の開始からの tick なので、今の tick からの差にする）
    await playScript(
      page,
      tier2.actions.filter((action) => action.tick >= ballistaCheckTick).map((action) => ({
        ...action,
        tick: action.tick - ballistaCheckTick,
      }))
    );
    await proceedToOffer(page);
    await page.getByRole('button', { name: `${tier2.upgradeCardName}を強化` }).click();
    await expect(page.getByRole('status', { name: '遠征の進み具合' })).toContainText('層 3 / 3');
    await beginStage(page);
  });

  await test.step('層3: 名前の最も長い火砲台+ が手札に来ても、札の高さは 50px 以下で中身が切れない', async () => {
    expect(tier2.upgradeCardName).toBe('火砲台');
    await advanceTicks(page, fixture.upgradedCannonInHandTick);
    expect(await waitForCardInHand(page, UPGRADED_CANNON, CARD_WAIT_SLACK_SECONDS)).toBe(true);
    const cannon = handCardButton(page, UPGRADED_CANNON).first();
    await expect(cannon.locator('[data-upgraded="true"]')).toHaveCount(1);
    await expectHandCardsWithinRow(page);
    await expectFullyVisible(page, cannon);
  });
});
