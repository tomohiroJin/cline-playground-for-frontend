/**
 * タッチ端末で、ドリフトの加速とキャンペーンのステージ1のクリアができることの確認
 *
 * 車の位置と画面の文字は Canvas にしか無いので、Canvas への描画の呼び出しから読む。
 * 時間では待たず、画面に出たものを見て次へ進む。
 */
import { test, expect, type Page } from '@playwright/test';
import { COURSES } from '../../src/features/racing-game/domain/track/course';

interface CanvasLog {
  texts: string[];
  car: { x: number; y: number; angle: number } | null;
}
type RacingWindow = Window & { __racing: CanvasLog };

test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    const log: CanvasLog = { texts: [], car: null };
    (window as unknown as RacingWindow).__racing = log;
    const proto = CanvasRenderingContext2D.prototype;
    const { fillText, translate, rotate } = proto;
    let origin = { x: 0, y: 0 };
    proto.fillText = function (...args) {
      if (!log.texts.includes(args[0])) log.texts.push(args[0]);
      return fillText.apply(this, args);
    };
    // 車は「位置へ移動 → 向き + 90度の回転」の順に描かれる
    proto.translate = function (x: number, y: number) {
      origin = { x, y };
      return translate.call(this, x, y);
    };
    proto.rotate = function (angle: number) {
      log.car = { ...origin, angle: angle - Math.PI / 2 };
      return rotate.call(this, angle);
    };
  });
  await page.goto('/racing?e2e=1');
});

const waitForText = (page: Page, text: string, timeout: number) =>
  page.waitForFunction(t => (window as unknown as RacingWindow).__racing.texts.includes(t), text, { timeout });

test('曲がりながら DRIFT を押して離すと、加速する', async ({ page }) => {
  await page.getByRole('button', { name: '🏃ソロ' }).tap();
  await page.getByRole('button', { name: '🏁 スタート!' }).tap();
  await expect(page.getByRole('button', { name: 'ポーズ' })).toBeVisible();

  // 2本の指で同時に押す
  const drift = page.getByRole('button', { name: 'DRIFT' });
  await drift.scrollIntoViewIfNeeded();
  const center = async (name: string) => {
    const box = await page.getByRole('button', { name }).boundingBox();
    if (!box) throw new Error(`${name} が見えない`);
    return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
  };
  const steerPoint = { ...await center('▶'), id: 1 };
  const driftPoint = { ...await center('DRIFT'), id: 2 };
  const client = await page.context().newCDPSession(page);

  // 壁に当たるとドリフトが切れて加速しないので、加速するまでやり直す
  await expect(async () => {
    await page.evaluate(() => { (window as unknown as RacingWindow).__racing.texts.length = 0; });
    await client.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [steerPoint, driftPoint] });
    try {
      await waitForText(page, 'DRIFT!', 10_000);
    } finally {
      await client.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    }
    await waitForText(page, 'DRIFT BOOST!', 2000);
  }).toPass({ timeout: 60_000 });
});

test('タッチだけで、キャンペーンのステージ1をクリアできる', async ({ page }) => {
  await page.getByRole('button', { name: /CAMPAIGN/ }).tap();
  await page.getByLabel(/STAGE 1 FOREST/).tap();
  await expect(page.getByRole('button', { name: '◀' })).toBeVisible();

  // 次の角へ向くように、◀ と ▶ を押したり離したりする
  await page.evaluate((points) => {
    const { __racing: log } = window as unknown as RacingWindow;
    let held: Element | null = null;
    const touch = (type: string, target: Element) => {
      const point = new Touch({ identifier: 1, target });
      const touches = type === 'touchstart' ? [point] : [];
      target.dispatchEvent(new TouchEvent(type, { bubbles: true, cancelable: true, touches, changedTouches: [point] }));
    };
    const distanceToSegment = (i: number, x: number, y: number) => {
      const a = points[i];
      const b = points[(i + 1) % points.length];
      const [dx, dy] = [b.x - a.x, b.y - a.y];
      const t = Math.max(0, Math.min(1, ((x - a.x) * dx + (y - a.y) * dy) / (dx * dx + dy * dy)));
      return Math.hypot(a.x + dx * t - x, a.y + dy * t - y);
    };
    const drive = () => {
      const buttons = [...document.querySelectorAll('button')];
      const left = buttons.find(b => b.textContent === '◀');
      const right = buttons.find(b => b.textContent === '▶');
      if (log.car && left && right) {
        const { x, y, angle } = log.car;
        const segment = points.reduce((best, _, i) =>
          distanceToSegment(i, x, y) < distanceToSegment(best, x, y) ? i : best, 0);
        const target = points[(segment + 1) % points.length];
        const diff = Math.atan2(target.y - y, target.x - x) - angle;
        const turn = Math.atan2(Math.sin(diff), Math.cos(diff));
        const next = turn < -0.04 ? left : turn > 0.04 ? right : null;
        if (next !== held) {
          if (held) touch('touchend', held);
          if (next) touch('touchstart', next);
          held = next;
        }
      }
      requestAnimationFrame(drive);
    };
    drive();
  }, COURSES[0].points);

  await expect(page.getByRole('dialog', { name: 'ステージクリア' })).toBeVisible({ timeout: 90_000 });
  await page.getByRole('button', { name: 'CONTINUE' }).tap();
  await expect(page.getByLabel('STAGE 2 BEACHSIDE RALLY', { exact: true })).toBeVisible();
});
