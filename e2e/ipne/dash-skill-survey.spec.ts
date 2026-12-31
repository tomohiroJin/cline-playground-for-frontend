import { expect, test } from '@playwright/test';
import { skipTutorial, standNextToSurveyPoint, startIpne } from './helpers';

/** 迷路と敵の配置を毎回同じにする */
const fixRandom = (): void => {
  let seed = 7;
  Math.random = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
};

test('広い画面では、回避の再使用を待つ間、キーの早見が薄くなる', async ({ page }) => {
  await startIpne(page, '戦士');
  await skipTutorial(page);

  const dash = page.getByRole('list', { name: 'キー操作' }).getByRole('listitem').filter({ hasText: '回避' });
  await expect(dash).toHaveCSS('opacity', '1');
  await page.keyboard.press('Shift');
  await expect(dash).toHaveCSS('opacity', '0.4');
  await expect(dash).toHaveCSS('opacity', '1');
});

test('Shift とボタンで回避でき、再使用を待つ間は押せない見た目になる', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.addInitScript(fixRandom);
  await startIpne(page, '戦士');
  await skipTutorial(page);

  const dash = page.getByRole('button', { name: '回避' });
  await expect(dash).toHaveAttribute('aria-disabled', 'false');
  await page.keyboard.press('Shift');
  await expect(dash).toHaveAttribute('aria-disabled', 'true');
  await expect(dash).toHaveAttribute('aria-disabled', 'false');
  await dash.click();
  await expect(dash).toHaveAttribute('aria-disabled', 'true');
});

test('調査地点の隣に立つと調べ終え、気力が満タンなら技を出せる', async ({ page }) => {
  await page.addInitScript(fixRandom);
  await startIpne(page, '戦士');
  await skipTutorial(page);
  const gauge = page.getByRole('meter', { name: '気力' });
  await expect(gauge).toHaveAttribute('aria-valuenow', '0');
  await expect(page.getByText('調査地点 残り3')).toBeVisible();

  await standNextToSurveyPoint(page);
  await expect(page.getByText(/調査中/)).toBeVisible();
  await expect(gauge).toHaveAttribute('aria-valuenow', '100');
  await page.keyboard.press('e');
  await expect(gauge).not.toHaveAttribute('aria-valuenow', '100');

  await expect(page.getByRole('status')).toContainText('調査記録 1-1');
  await expect(page.getByText('調査地点 残り2')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog', { name: '一時停止中' })).toContainText('調査記録 1 / 15');
});

test('スマホの画面で、回避と技のボタンが十分に大きく、ほかの操作ボタンと重ならない', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await startIpne(page, '戦士');
  await skipTutorial(page);

  const boxOf = async (name: string) => {
    const box = await page.getByRole('button', { name, exact: true }).boundingBox();
    if (!box) throw new Error(`${name} のボタンが画面にありません`);
    return box;
  };
  const others = await Promise.all(['上に移動', '左に移動', '右に移動', '下に移動', '攻撃'].map(boxOf));
  for (const box of await Promise.all(['回避', '技'].map(boxOf))) {
    expect(Math.min(box.width, box.height)).toBeGreaterThanOrEqual(44);
    expect(box.x + box.width).toBeLessThanOrEqual(390);
    expect(box.y + box.height).toBeLessThanOrEqual(844);
    for (const other of others) expect(box.x).toBeGreaterThanOrEqual(other.x + other.width);
  }
});
