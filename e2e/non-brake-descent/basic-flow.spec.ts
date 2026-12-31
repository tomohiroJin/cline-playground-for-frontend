/**
 * E2E テスト: Non-Brake Descent 基本フロー
 *
 * タイトル画面の表示、Space キーによるカウントダウン開始、
 * プレイ画面への遷移といった基本的なハッピーパスと、
 * 踏ん張り・コンボの表示を検証する。
 */
import { test, expect } from '@playwright/test';
import type { Page } from '@playwright/test';

/** localStorage のキー（GamePageWrapper の注意事項ダイアログ用） */
const NOTICE_STORAGE_KEY = 'game-notice-accepted:/non-brake-descent';

test.describe('Non-Brake Descent 基本フロー', () => {
  test.beforeEach(async ({ page }) => {
    // 注意事項ダイアログをスキップ
    await page.addInitScript((key) => {
      localStorage.setItem(key, 'true');
    }, NOTICE_STORAGE_KEY);

    // ゲームページに遷移（webpack 初回コンパイルを考慮）
    await page.goto('/non-brake-descent', {
      waitUntil: 'domcontentloaded',
      timeout: 90_000,
    });
  });

  test('タイトル画面が表示される', async ({ page }) => {
    // Assert: タイトルテキストが表示されること
    await expect(page.getByText('NON-BRAKE').first()).toBeVisible({ timeout: 30_000 });
    await expect(page.getByText('DESCENT').first()).toBeVisible();
    await expect(page.getByText('PRESS SPACE')).toBeVisible();
  });

  test('タイトル画面にキー操作説明が表示される', async ({ page }) => {
    // Assert: 操作説明が表示されること
    await expect(page.getByText('NON-BRAKE').first()).toBeVisible({ timeout: 30_000 });
    await expect(page.getByText('← → 移動 / Z 加速 / X ジャンプ').first()).toBeVisible();
  });

  test('Space キーでカウントダウンが開始される', async ({ page }) => {
    // Arrange: タイトル画面が表示されるまで待機
    await expect(page.getByText('NON-BRAKE').first()).toBeVisible({ timeout: 30_000 });

    // Act: Space キーを押す
    await page.keyboard.press('Space');

    // Assert: タイトル画面の「PRESS SPACE」が非表示になるか、
    // カウントダウン数字が表示されること
    await expect(
      page.getByText(/^[123]$/).first()
    ).toBeVisible({ timeout: 5_000 });
  });

  test('ポーズして遊び方を見て、再開できる', async ({ page }) => {
    await expect(page.getByText('NON-BRAKE').first()).toBeVisible({ timeout: 30_000 });
    await page.keyboard.press('Space');
    // 最初の3本の坂には障害物が無いので、始まってすぐに転ぶことはない
    await expect(page.getByRole('button', { name: 'ポーズ' })).toBeVisible({ timeout: 10_000 });
    await page.keyboard.press('p');

    const dialog = page.getByRole('dialog', { name: 'ポーズ中' });
    await expect(dialog.getByRole('region', { name: '遊び方' })).toBeVisible();
    await dialog.getByRole('button', { name: /再開/ }).click();
    await expect(dialog).toBeHidden();
  });

  test('カウントダウン後にプレイ画面に遷移する', async ({ page }) => {
    // Arrange: タイトル画面が表示されるまで待機
    await expect(page.getByText('NON-BRAKE').first()).toBeVisible({ timeout: 30_000 });

    // Act: Space キーを押してゲーム開始
    await page.keyboard.press('Space');

    // Assert: カウントダウンが終了してプレイ画面に遷移する
    // NON-BRAKE DESCENT のタイトルは h1 に常時表示されるため、
    // タイトルオーバーレイの「PRESS SPACE」が消えることで遷移を確認
    await expect(page.getByText('PRESS SPACE')).toBeHidden({ timeout: 10_000 });
  });

  /** カウントダウンが終わり、遊べるようになるまで進める */
  const startPlaying = async (page: Page) => {
    await expect(page.getByText('PRESS SPACE')).toBeVisible({ timeout: 30_000 });
    await page.keyboard.press('Space');
    await expect(page.getByRole('button', { name: 'ポーズ' })).toBeVisible({ timeout: 10_000 });
  };

  const readSpeed = async (page: Page): Promise<number> =>
    Number((await page.getByText(/^(LOW|MID|HIGH) [\d.]+$/).textContent())?.split(' ')[1]);

  test('坂を下る向きと逆の矢印で踏ん張ると、速度の表示が下がる', async ({ page }) => {
    await startPlaying(page);
    await page.keyboard.down('z');
    await expect.poll(() => readSpeed(page), { intervals: [20] }).toBeGreaterThan(4.5);
    await page.keyboard.up('z');
    // 最初の坂は右へ下る。速度の下がり方は決まっているので、最低の 3.5 に着くまで待つ
    await page.keyboard.down('ArrowLeft');
    await expect.poll(() => readSpeed(page), { intervals: [20], timeout: 3_000 }).toBe(3.5);
  });

  test('コンボの文字と、坂を下りた加点の文字が重ならない', async ({ page }) => {
    await startPlaying(page);
    await page.keyboard.down('z');
    await expect(page.getByText(/x COMBO!/)).toBeVisible({ timeout: 10_000 });
    /** 2つが同時に出ている瞬間を、1描画ごとに調べる */
    const { samples, overlaps } = await page.evaluate(async () => {
      const result = { samples: 0, overlaps: 0 };
      for (let i = 0; i < 40; i++) {
        await new Promise(resolve => requestAnimationFrame(resolve));
        const combo = [...document.querySelectorAll('div')].find(node => /^\dx COMBO!$/.test(node.textContent ?? ''));
        const popups = [...document.querySelectorAll('svg text')].filter(node => /^\+\d+ \(\dx\)$/.test(node.textContent ?? ''));
        if (!combo) continue;
        const { bottom } = combo.getBoundingClientRect();
        for (const popup of popups) {
          result.samples += 1;
          if (popup.getBoundingClientRect().top < bottom) result.overlaps += 1;
        }
      }
      return result;
    });
    expect(samples).toBeGreaterThan(0);
    expect(overlaps).toBe(0);
  });
});
