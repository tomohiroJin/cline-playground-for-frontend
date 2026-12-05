/**
 * E2E: 置けないセルの網目の撮影（画面の寸法の設計書 §3.5・§7.3 の1）
 *
 * 本人に見せる画像を作るだけで、表明は撮れたことだけ。ASHEN_LAYOUT_OUT が要る。
 * 灰色の敵と網目の見分けを見るため、魔力炉を選択中で経路に雑兵がいる盤面と、
 * 群れがいる盤面を別々に撮る（無配置では雑兵は tick 約200 で砦に届き、群れは tick 350 から。同時にはいない）。
 */
import { test, expect } from '@playwright/test';
import { advanceTicks, escapeRegExp, screenshotPath, startExpedition, waitForCardInHand } from './layout-helpers';

test.skip(true, '段階3 でステージが変わった（撮り直さない）。シード 1 の涸れ沢は PLAINS_MAP ではなくなり、下のセルの前提が成り立たない。過去の撮影の記録として残す');
test.skip(!process.env.ASHEN_LAYOUT_OUT, '撮影の出力先が要る');

/** 層1 で涸れ沢（prov-t1-b。1波目 雑兵・2波目 群れ）を引くシード。下の注の手順で探して書く */
const DRY_CREEK_SEED = '1'; // startExpedition で確認済みのシード

test('A 灰色の敵（雑兵・群れ）が経路にいる魔力炉', async ({ page }) => {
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
    await hand.getByRole('button', { name: new RegExp(`${escapeRegExp(cardName)} コスト`) }).first().click();
    return true;
  };
  // 雑兵が経路にいる時点（北レーン・tick 60〜180）
  await advanceTicks(page, 100);
  await expect(board.getByRole('img', { name: /雑兵/ }).first()).toBeVisible();
  if (await toggle('魔力炉')) {
    // 魔力炉のメッシュが正しいことを確認（経路に置けない）
    await expect(board.getByTestId('cell-0-2')).toHaveAttribute('data-blocked', 'true');
    await shoot('reactor-with-grunt');
    await toggle('魔力炉');
  }
  // 群れが経路にいる時点（2波目 tick 350〜）
  await advanceTicks(page, 280);
  await expect(board.getByRole('img', { name: /群れ/ }).first()).toBeVisible();
  if (await toggle('魔力炉')) {
    // 魔力炉のメッシュが正しいことを確認（経路に置けない）
    await expect(board.getByTestId('cell-0-2')).toHaveAttribute('data-blocked', 'true');
    await shoot('reactor-with-swarm');
    await toggle('魔力炉');
  }
  expect(shots).toEqual(expect.arrayContaining(['reactor-with-grunt', 'reactor-with-swarm']));
});

test('B 札2種（弩砲・棘罠）の網目', async ({ page }) => {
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
    await hand.getByRole('button', { name: new RegExp(`${escapeRegExp(cardName)} コスト`) }).first().click();
    return true;
  };
  // 手札が満杯で溢れやすい札を待つ時に、手札を空ける処理を含む
  const waitForCardWithHandManagement = async (cardName: string, dontDiscardNames: string[], timeoutSec: number): Promise<boolean> => {
    let iterations = 0;

    while (iterations < timeoutSec) {
      // 待つ札が手札にあるか確認
      const cardButton = hand.getByRole('button', { name: new RegExp(`${escapeRegExp(cardName)} コスト`) });
      if (await cardButton.isVisible().catch(() => false)) {
        return true;
      }

      // 手札が4枚以上なら、保護リストに含まれない札を1枚捨てる
      const cardButtons = hand.getByRole('button', { name: / コスト/ });
      const cardCount = await cardButtons.count().catch(() => 0);

      if (cardCount >= 4) {
        const discardButtons = hand.getByRole('button', { name: /を捨てる/ });
        const discardCount = await discardButtons.count().catch(() => 0);

        for (let i = 0; i < discardCount; i++) {
          const button = discardButtons.nth(i);
          const label = await button.getAttribute('aria-label').catch(() => '');
          if (label && !dontDiscardNames.some(name => label.includes(name))) {
            await button.click();
            break;
          }
        }
      }

      // ゲーム時間を1秒進める（10 tick）
      await advanceTicks(page, 10);
      iterations++;
    }

    return false;
  };
  // 開始直後から、弩砲を先に待つ（開始手札にあることが多い）
  if (await waitForCardWithHandManagement('弩砲', ['弩砲', '棘罠'], 120)) {
    // 弩砲を選んで、メッシュが正しいことを確認（砦のみ置ける）
    await toggle('弩砲');
    const blockedCells = board.locator('[data-blocked="true"]');
    await expect(blockedCells).toHaveCount(1);
    await expect(blockedCells.first()).toHaveAttribute('data-testid', 'cell-8-3');
    await shoot('guard');
    await toggle('弩砲');
  }
  // その後、棘罠を待つ
  if (await waitForCardWithHandManagement('棘罠', ['弩砲', '棘罠'], 120)) {
    // 棘罠を選んで、メッシュが正しいことを確認（経路に置ける）
    await toggle('棘罠');
    await expect(board.getByTestId('cell-0-2')).toHaveAttribute('data-blocked', 'false');
    await expect(board.getByTestId('cell-0-0')).toHaveAttribute('data-blocked', 'true');
    await shoot('trap');
    await toggle('棘罠');
  }
  expect(shots).toEqual(expect.arrayContaining(['guard', 'trap']));
});
