/**
 * 百鬼うつし・暁 E2E: 遊んでいるあいだ、盤面の位置が動かないこと
 *
 * 番号 20261225 の最善の入力列（four-hours.spec.ts と同じ）では、11体を見覚える。
 * 見覚えた札の列が増えても、連続の回数が出ても、刻の場面をはさんでも、盤面の上端は1px も動かない。
 */
import { test, expect } from '@playwright/test';
import type { Page } from '@playwright/test';

const GAME_URL = '/hyakki-akatsuki?e2e=1&seed=20261225';

const HOURS = [
  { next: '子の刻へ', sequence: '↓↓→↑・・→→↑↑・↑' },
  { next: '丑の刻へ', sequence: '↑♪↓→→・→←←・↑↑↑↓↑' },
  { next: '寅の刻へ', sequence: '・・→↑→・→↓←↑↓↓←・←↓' },
  // 最後の1手で夜が明けて結果に替わるので、その手前まで
  { next: undefined, sequence: '↓←↓・←♪↑↑♪・↑・・←↓↓↑↓↑' },
];

const KEYS: Readonly<Record<string, string>> = { '↑': 'ArrowUp', '↓': 'ArrowDown', '←': 'ArrowLeft', '→': 'ArrowRight' };

const boardTop = (page: Page): Promise<number> =>
  page.getByRole('group', { name: '辻の盤面' }).evaluate((board) => Math.round(board.getBoundingClientRect().top + window.scrollY));

const playToken = async (page: Page, token: string): Promise<void> => {
  if (token.startsWith('♪')) await page.getByRole('button', { name: /酔ったふりの歌/ }).click();
  const symbol = token.slice(-1);
  await (symbol === '・' ? page.getByRole('button', { name: 'どっこいしょ' }).click() : page.keyboard.press(KEYS[symbol]));
};

test.describe('百鬼うつし・暁 - 盤面の位置', () => {
  for (const viewport of [
    { width: 1280, height: 900 },
    { width: 1366, height: 680 },
    { width: 390, height: 844 },
    { width: 360, height: 640 },
    { width: 320, height: 568 },
  ]) {
    test(`${viewport.width}×${viewport.height} で、見覚えた札が11体に増えても、盤面の上端が動かない`, async ({ page }) => {
      await page.setViewportSize(viewport);
      await page.goto(GAME_URL);
      await page.getByRole('button', { name: '辻へ出る' }).click();
      const top = await boardTop(page);

      const tops: number[] = [];
      for (const { next, sequence } of HOURS) {
        const tokens = sequence.match(/♪?[↑↓←→・]/gu) ?? [];
        for (const [index, token] of tokens.entries()) {
          await playToken(page, token);
          // 刻を生き延びた手のあとは「次の刻へ」のボタンが入る（遊んでいる途中ではない）
          const isCleared = next !== undefined && index === tokens.length - 1;
          if (!isCleared) tops.push(await boardTop(page));
        }
        if (next) {
          await page.getByRole('button', { name: next }).click();
          // 刻の場面を、動く向きのキーで飛ばす（盤面の1手にはならない）
          await expect(page.getByTestId('scene')).toBeVisible();
          await page.keyboard.press('ArrowDown');
          await expect(page.getByRole('status')).toHaveText(/^残り 1[468] 手$/u);
          tops.push(await boardTop(page));
        }
      }

      await expect(page.getByRole('list', { name: '見覚えた妖怪' }).getByRole('listitem')).toHaveCount(11);
      expect([...new Set(tops)]).toEqual([top]);
    });
  }
});
