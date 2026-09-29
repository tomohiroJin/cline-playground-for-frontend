// e2e/ashen-rampart/layout-helpers.selftest.spec.ts
/**
 * E2E: 画面の寸法の検査の補助そのものの自己検査（Task 1 Step 1b）
 *
 * 補助が空虚（何を当てても通る）でないことを、小さな HTML で確かめる。
 * 1 と 3 は「赤になる」ことを rejects で表明し、2 は「通る」ことを表明する。
 */
import { test, expect } from '@playwright/test';
import { expectFullyVisible } from './layout-helpers';

test.describe('検査の補助の自己検査', () => {
  test('1. 縦に折れて格子の行からはみ出す名前の button は赤になる', async ({ page }) => {
    await page.setContent(`
      <style>
        body { margin: 0; }
        .row { display: grid; grid-template-columns: 40px; grid-template-rows: 50px; }
        button { min-width: 0; width: 40px; height: 50px; padding: 0; font-size: 16px; word-break: break-all; overflow: visible; }
      </style>
      <div class="row">
        <button id="target">とても長い札の名前がここに入って縦に折れて行の高さを超える</button>
      </div>
    `);
    await expect(expectFullyVisible(page, page.locator('#target'))).rejects.toThrow();
  });

  test('2. 飾り（data-overflow-decoration）だけがはみ出す button は通る', async ({ page }) => {
    await page.setContent(`
      <style>
        body { margin: 0; }
        button { position: relative; width: 120px; height: 40px; padding: 0; overflow: visible; }
        .bar { position: absolute; left: 0; right: 0; bottom: -3px; height: 6px; background: #48c; }
      </style>
      <button id="target">魔力炉<span class="bar" data-overflow-decoration="true"></span></button>
    `);
    await expectFullyVisible(page, page.locator('#target'));
  });

  test('3. overflow: hidden の箱の中で右に切れた文字は赤になる', async ({ page }) => {
    await page.setContent(`
      <style>
        body { margin: 0; }
        .box { width: 60px; height: 30px; overflow: hidden; }
        .text { white-space: nowrap; width: 300px; }
      </style>
      <div class="box" id="target"><div class="text">右へ長く続いて切れてしまう文字列です</div></div>
    `);
    await expect(expectFullyVisible(page, page.locator('#target'))).rejects.toThrow();
  });
});
