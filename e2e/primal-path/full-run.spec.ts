/**
 * E2E テスト: ランを始めから終わりまで遊ぶ（ボスの装甲・初クリア・もう一度）
 */
import { test, expect } from '@playwright/test';
import { PrimalPathHelper } from '../helpers/primal-path-helper';

/** 自動の選択でも確実に勝てる、強い文明ツリー（クリア回数は0のまま） */
const STRONG_TREE = Object.fromEntries(
  ['atk1', 'atk2', 'atk3', 'atk4', 'atk6', 'atk7', 'atk8', 'def1', 'def2', 'def3', 'def4', 'hp1', 'hp2', 'hp3', 'hp4', 'hp5', 'hp6', 'heal1', 'heal2']
    .map(id => [id, 1]),
);

test('ボスの装甲が削れて割れ、初クリアで氷河期が開き、1回の操作で次のランが始まる', async ({ page }) => {
  test.setTimeout(300_000);
  const game = new PrimalPathHelper(page);
  await game.seedSave({ tree: STRONG_TREE });
  await game.navigateToGame();
  await game.startRun();
  await page.getByRole('button', { name: '×8' }).click();

  const armorTexts = new Set<string>();
  let sawBroken = false;
  await game.playToEnd(async (screen) => {
    if (screen !== 'battle') return;
    const armor = await page.getByText(/🛡️ 装甲 \d+\/\d+/).textContent({ timeout: 50 }).catch(() => null);
    if (armor) armorTexts.add(armor);
    sawBroken ||= await page.getByText(/装甲なし/).isVisible();
  });

  expect(armorTexts.size).toBeGreaterThan(1);
  expect(sawBroken).toBe(true);
  await expect(page.getByText('神話を刻んだ')).toBeVisible();
  await expect(page.getByText('❄️ 難易度「氷河期」')).toBeVisible();

  await page.getByRole('button', { name: /同じ設定でもう一度/ }).click();
  await expect(page.getByText('進化を選べ')).toBeVisible();
});
