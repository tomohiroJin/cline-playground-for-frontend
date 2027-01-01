/**
 * E2E テスト: ランを始めから終わりまで遊ぶ（ボスの装甲・初クリア・もう一度）
 */
import { test, expect } from '@playwright/test';
import { TREE } from '../../src/features/primal-path/domain/constants/tree';
import { PrimalPathHelper } from '../helpers/primal-path-helper';
import { seedMathRandom } from '../helpers/seed-math-random';

/**
 * 文明ツリーの全解放（クリア回数は0のまま）。
 * 一部だけの解放だと、自動の選択では200回に1回ほど負ける。全解放なら、シミュレータの2000回で負けは0回。
 */
const FULL_TREE = Object.fromEntries(TREE.map(({ id }) => [id, 1]));

test('ボスの装甲が削れて割れ、初クリアで氷河期が開き、1回の操作で次のランが始まる', async ({ page }) => {
  test.setTimeout(300_000);
  const game = new PrimalPathHelper(page);
  await seedMathRandom(page, 20270101);
  await game.seedSave({ tree: FULL_TREE });
  await game.navigateToGame();
  await game.startRun();
  await page.getByRole('button', { name: '×8' }).click();

  // 8倍速のボス戦はすぐ終わり、外から時々のぞくと見逃す。画面が変わるたびに、ページの中で装甲の表示を控える
  const armorTexts = await page.evaluateHandle(() => {
    const seen = new Set<string>();
    new MutationObserver(() => {
      const text = document.querySelector('main')?.textContent ?? '';
      const armor = /装甲 \d+\/\d+|装甲なし/.exec(text)?.[0];
      if (armor) seen.add(armor);
    }).observe(document.body, { subtree: true, childList: true, characterData: true });
    return seen;
  });
  await game.playToEnd();

  const armors = await armorTexts.evaluate((seen) => [...seen]);
  expect(armors.filter((text) => text !== '装甲なし').length).toBeGreaterThan(1);
  expect(armors).toContain('装甲なし');
  await expect(page.getByText('神話を刻んだ')).toBeVisible();
  await expect(page.getByText('❄️ 難易度「氷河期」')).toBeVisible();

  await page.getByRole('button', { name: /同じ設定でもう一度/ }).click();
  await expect(page.getByText('進化を選べ')).toBeVisible();
});
