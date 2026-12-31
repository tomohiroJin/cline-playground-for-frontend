import { expect, type Page } from '@playwright/test';

/** 注意事項の確認を済ませた状態で IPNE を開き、最初のステージまで進める */
export const startIpne = async (page: Page, playerClass: '戦士' | '盗賊'): Promise<void> => {
  await page.addInitScript(() => localStorage.setItem('game-notice-accepted:/ipne', 'true'));
  await page.goto('/ipne');
  await page.getByText('タップしてゲームを開始').click();
  await page.getByRole('button', { name: 'ゲームを開始' }).click();
  await page.getByAltText(playerClass).click();
  await page.getByRole('button', { name: 'この職業で開始' }).click();
  await page.getByRole('button', { name: 'スキップ' }).click();
  await expect(page.getByRole('region', { name: 'ゲーム画面' })).toBeVisible();
};

/** 初回だけ出るチュートリアルを飛ばす */
export const skipTutorial = async (page: Page): Promise<void> => {
  await page.getByRole('dialog', { name: 'チュートリアル' }).getByRole('button', { name: 'スキップ' }).click();
};
