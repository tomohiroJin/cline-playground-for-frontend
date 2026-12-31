// e2e/ashen-rampart/upgrade-photos.spec.ts
/**
 * E2E: 獲得＝強化の撮影（獲得を強化に作り直した計画 Task 6 Step 5・設計書 §8）
 *
 * 本人に見せる画像を作るだけ。ASHEN_LAYOUT_OUT が要る。1280×720 で2枚:
 * - 獲得の3択の画面（層1 の後。「弩砲を強化」がある）→ …-upgrade-offer.png
 * - 強化した弩砲を盤面に置き、手札にも弩砲+ がある画面（層2）→ …-upgrade-board.png
 *
 * 撮る直前の状態を表明してから撮る（枚数や名前が合っていても、画像がずれることがあった）。
 * 台本は application/simulation/e2e-fixtures.manual.test.ts の「城下」が書く。
 */
import { test, expect } from '@playwright/test';
import {
  beginStage,
  handCardButton,
  playScript,
  proceedToOffer,
  reachCastleTownOf,
  screenshotPath,
  startExpedition,
} from './layout-helpers';

test.skip(true, '段階3 でステージが変わった（撮り直さない）。2026-12-05 の強化の撮影の記録として残す');
test.skip(!process.env.ASHEN_LAYOUT_OUT, '撮影の出力先が要る');

test.use({ viewport: { width: 1280, height: 720 } });

const PHOTO_PREFIX = '2026-12-05-ashen-rampart-iteration7-upgrade';
const BALLISTA = '弩砲';
const UPGRADED_BALLISTA = '弩砲+';

test('獲得の3択と、強化した弩砲を置いた盤面と手札を撮る', async ({ page }) => {
  test.setTimeout(10 * 60 * 1000);
  const fixture = reachCastleTownOf();
  const [tier1, tier2] = fixture.stages;
  if (!tier1 || !tier2) throw new Error('台本に層1・層2 が無い');
  expect(tier1.upgradeCardName).toBe(BALLISTA);

  await startExpedition(page, { deck: fixture.deck, seed: fixture.seed, installClock: true });
  await playScript(page, tier1.actions);
  await proceedToOffer(page);

  // 1枚目: 3択。撮る直前に、3択のボタンと弩砲の強化の中身があることを表明する
  const offers = page.getByRole('button', { name: /を強化$/ });
  const ballistaOffer = page.getByRole('button', { name: `${BALLISTA}を強化` });
  await expect(offers.first()).toBeVisible();
  await expect(ballistaOffer).toBeVisible();
  await expect(ballistaOffer.getByTestId('upgrade-mark')).toHaveCount(1);
  await expect(ballistaOffer).toContainText('→');
  const offerPath = screenshotPath(`${PHOTO_PREFIX}-offer.png`);
  if (offerPath) await page.screenshot({ path: offerPath, animations: 'disabled' });

  await ballistaOffer.click();
  await expect(page.getByRole('status', { name: '遠征の進み具合' })).toContainText('層 2 / 3');
  await beginStage(page);
  // fixture の説明のとおり +1 まで進めて見る（ブラウザと台本の tick が1つずれても同じ画面になる）
  await playScript(page, tier2.actions, fixture.upgradedBallistaTick + 1);

  // 2枚目: 盤面に弩砲+、手札にも弩砲+。撮る直前に両方が金の縁で見えていることを表明する
  const upgradedPlate = page
    .getByTestId('board-wrapper')
    .locator('[data-testid^="unit-plate-"][data-upgraded="true"]')
    .and(page.locator(`[aria-label$=" ${UPGRADED_BALLISTA}"]`))
    .first();
  await expect(upgradedPlate).toBeVisible();
  await expect(upgradedPlate.getByTestId('upgrade-mark')).toHaveCount(1);
  const upgradedInHand = handCardButton(page, UPGRADED_BALLISTA).first();
  await expect(upgradedInHand).toBeInViewport({ ratio: 1 });
  await expect(upgradedInHand.locator('[data-upgraded="true"]')).toHaveCount(1);
  await expect(page.getByRole('status', { name: '遠征の進み具合' })).toContainText('層 2 / 3');
  const boardPath = screenshotPath(`${PHOTO_PREFIX}-board.png`);
  if (boardPath) await page.screenshot({ path: boardPath, animations: 'disabled' });
});
