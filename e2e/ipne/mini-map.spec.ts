import { expect, test, type Locator } from '@playwright/test';
import { skipTutorial, startIpne } from './helpers';

interface Box { x: number; y: number; width: number; height: number }

const boxOf = async (locator: Locator): Promise<Box> => {
  const box = await locator.boundingBox();
  if (!box) throw new Error('要素が画面にありません');
  return box;
};
const isOverlapping = (a: Box, b: Box): boolean =>
  a.x < b.x + b.width && a.x + a.width > b.x && a.y < b.y + b.height && a.y + a.height > b.y;

for (const { name, width, height } of [
  { name: 'スマホ', width: 390, height: 844 },
  { name: 'PC', width: 1280, height: 900 },
  { name: '背の低い PC', width: 1366, height: 680 },
]) {
  test(`${name}: 小地図は戦場とも画面のボタンとも重ならない`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await startIpne(page, '戦士');
    await skipTutorial(page);

    const miniMap = await boxOf(page.getByRole('img', { name: '小地図' }));
    expect(isOverlapping(miniMap, await boxOf(page.getByRole('img', { name: '迷路ゲーム画面' })))).toBe(false);
    const buttons = await page.getByRole('region', { name: 'ゲーム画面' }).getByRole('button').all();
    expect(buttons.length).toBeGreaterThan(5);
    for (const button of buttons) expect(isOverlapping(miniMap, await boxOf(button))).toBe(false);
    expect(miniMap.x + miniMap.width).toBeLessThanOrEqual(width);
    expect(miniMap.y + miniMap.height).toBeLessThanOrEqual(height);
  });
}

test('小地図を置く所がない小さな画面では、地図のボタンを押すと出る', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 480 });
  await startIpne(page, '戦士');
  await skipTutorial(page);
  const miniMap = page.getByRole('img', { name: '小地図' });
  await expect(miniMap).toBeHidden();
  await page.getByRole('button', { name: 'マップ表示切替' }).click();
  await expect(miniMap).toBeVisible();
});
