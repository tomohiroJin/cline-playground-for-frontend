// e2e/ashen-rampart/layout-helpers.ts
/**
 * E2E: 画面の寸法の検査の補助（反復7 画面の寸法・設計書 §7.1）
 *
 * 「画面の中にある」は3つの条件をすべて満たすこと:
 * 1. toBeInViewport({ ratio: 1 })（祖先のクリップも見る）
 * 2. 中身が切れていない（実際に切り取る箱＝overflow が visible 以外は scroll ≤ client。
 *    文字は Range が、ルート自身・いちばん近いボタン/枠・いちばん近いクリップする祖先の
 *    箱のすべてに収まる。visible で高さ固定の箱からの文字のはみ出しは、ルートとの比較で拾う。
 *    インライン要素は client が 0 なので箱では測らない）
 * 3. 覆われていない（中心の点の elementFromPoint が自身か子孫）
 */
import { expect, type Locator, type Page } from '@playwright/test';
import * as fs from 'fs';
import * as path from 'path';

export const NOTICE_STORAGE_KEY = 'game-notice-accepted:/ashen-rampart';
export const WIDEST_HAND_SEED = '748559145';
const CLOCK_START = new Date('2026-01-01T00:00:00Z');
/** 止める時刻はページの今の時刻からの差にする（固定の時刻だと goto が長引いたとき「過去へは進めない」で落ちる） */
const CLOCK_PAUSE_AFTER_MS = 1_000;
/** 1 tick（useAshenRampartGame の TICK_INTERVAL_MS） */
export const TICK_MS = 100;

/**
 * React の描画が追い付くのを待つ。page.clock は requestAnimationFrame も止めるので rAF では待てない
 * （計画の検証2回目で実測: 永久に解決しない）。React の scheduler と同じ MessageChannel で1巡待つ
 */
const settle = async (page: Page): Promise<void> => {
  await page.evaluate(
    () =>
      new Promise((resolve) => {
        const channel = new MessageChannel();
        channel.port1.onmessage = () => resolve(null);
        channel.port2.postMessage(null);
      })
  );
};

/** 時計を n tick 進め、描画が追い付くのを待つ（installClock のときだけ使う） */
export const advanceTicks = async (page: Page, ticks: number): Promise<void> => {
  await page.clock.runFor(ticks * TICK_MS);
  await settle(page);
  await settle(page);
};

/** 手札にその名前の札が来るまで、1秒ずつ時計を進める（最大 maxSeconds 秒） */
export const waitForCardInHand = async (page: Page, cardName: string, maxSeconds: number): Promise<boolean> => {
  const card = page.getByRole('group', { name: '手札' }).getByRole('button', { name: new RegExp(`${cardName} コスト`) });
  for (let second = 0; second <= maxSeconds; second += 1) {
    if ((await card.count()) > 0) return true;
    await advanceTicks(page, 10);
  }
  return false;
};

/**
 * 盤面の敵の種類をその位置で押す（敵のマーカーは role="img"・pointer-events: none で、
 * セルの子ではなく盤面の直下にある。中心を押すと下のセルに当たる）
 */
export const clickEnemyOnBoard = async (page: Page, enemyName: string): Promise<void> => {
  const marker = page.getByTestId('board-wrapper').getByRole('img', { name: new RegExp(enemyName) }).first();
  const box = await marker.boundingBox();
  if (!box) throw new Error(`盤面に${enemyName}がいない`);
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
};

export interface Box {
  top: number;
  left: number;
  width: number;
  height: number;
  bottom: number;
}

export interface StartOptions {
  seed?: string;
  /** プリセットの名前（例: '速攻型'）。deck と同時に指定しない */
  preset?: string;
  /** 札の名前 → 枚数。空のデッキから ＋ で組む */
  deck?: Record<string, number>;
  /** 開始の前にデッキ構成を一番下までスクロールする（設計書 §4.3・§7.1） */
  scrollDeckToBottom?: boolean;
  /** page.clock を入れる（時間を runFor で進める） */
  installClock?: boolean;
}

export const startExpedition = async (page: Page, options: StartOptions = {}): Promise<void> => {
  await page.addInitScript((noticeKey) => {
    localStorage.setItem(noticeKey, 'true');
    localStorage.removeItem('ashen-rampart:play-log-v7');
    localStorage.removeItem('ashen-rampart:briefing-seen-v1');
  }, NOTICE_STORAGE_KEY);
  // install だけでは時計は実時間で流れ続ける（計画の検証で実測）。描画を待ってから止め、runFor で進める。
  // goto の前に止めると画面が描画されない（検証2回目で実測）
  if (options.installClock) await page.clock.install({ time: CLOCK_START });
  await page.goto('/ashen-rampart', { waitUntil: 'domcontentloaded', timeout: 90_000 });
  if (options.installClock) {
    const now = await page.evaluate(() => Date.now());
    await page.clock.pauseAt(now + CLOCK_PAUSE_AFTER_MS);
  }
  const presetName = options.deck ? undefined : (options.preset ?? '速攻型');
  if (presetName) {
    const presetButton = page.getByRole('button', { name: new RegExp(`${presetName} を読み込む`) });
    await expect(presetButton).toBeVisible({ timeout: 30_000 });
    await presetButton.click();
  }
  for (const [name, count] of Object.entries(options.deck ?? {})) {
    for (let i = 0; i < count; i += 1) {
      await page.getByRole('button', { name: `${name} を1枚増やす` }).click();
    }
  }
  if (options.seed !== undefined) {
    await page.getByLabel('シード（空欄なら毎回ランダム）').fill(options.seed);
  }
  if (options.scrollDeckToBottom) {
    await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
  }
  await page.getByRole('button', { name: 'この構成で始める' }).click();
  await page.getByRole('button', { name: '開始' }).click();
  await expect(page.getByTestId('board-wrapper')).toBeVisible();
};

export const boxOf = async (page: Page, selector: string): Promise<Box> =>
  page.evaluate((sel) => {
    const el = document.querySelector(sel);
    if (!el) throw new Error(`boxOf: セレクタに一致する要素が無い: ${sel}`);
    const r = el.getBoundingClientRect();
    return { top: r.top, left: r.left, width: r.width, height: r.height, bottom: r.bottom };
  }, selector);

/** 条件2・3 を1要素について測る。問題があれば理由の文字列を返す（無ければ空配列） */
const problemsOf = async (locator: Locator): Promise<string[]> =>
  locator.evaluate((root) => {
    const problems: string[] = [];
    const TOLERANCE = 1;
    const isInline = (el: Element): boolean => {
      const display = getComputedStyle(el).display;
      return display === 'inline' || display === 'contents';
    };
    // 省略記号付きで意図して切る箱（設計書 §3.2: 上の帯の文字）。中の文字と箱の検査から外す
    const isEllipsisBox = (el: Element): boolean => {
      const style = getComputedStyle(el);
      return style.textOverflow === 'ellipsis' && style.overflowX !== 'visible';
    };
    const clipsOf = (el: Element): Element | null => {
      let current = el.parentElement;
      while (current) {
        const style = getComputedStyle(current);
        if (style.overflowX !== 'visible' || style.overflowY !== 'visible') return current;
        current = current.parentElement;
      }
      return null;
    };
    // 実際に中身を切り取る箱（overflow が visible 以外）だけを測る。visible の箱で
    // scroll > client になるのは、はみ出しを許した飾り（魔力炉の CooldownBar の bottom:-3px など）で、
    // 切れていない（計画の検証で実測: 43/40）
    const elements = [root, ...Array.from(root.querySelectorAll('*'))];
    for (const el of elements) {
      if (isInline(el) || !(el instanceof HTMLElement)) continue;
      if (el.dataset.scrollAllowed === 'true') continue;
      if (isEllipsisBox(el)) continue;
      // 箱の検査は、実際に中身を切り取る箱（overflow が visible 以外）だけに行う。visible の箱は
      // absolute の飾りの子まで scroll に含めてしまい、飾りのはみ出しを誤検出する（自己検査のケース2で実測: 43>40）。
      // visible の箱からの文字のはみ出しは、下の文字の検査（ルート・ボタン・枠との比較）で拾う
      const style = getComputedStyle(el);
      if (style.overflowX === 'visible' && style.overflowY === 'visible') continue;
      // はみ出しを許した飾り（魔力炉の CooldownBar の bottom:-3px など）は data-overflow-decoration で外す。
      // 箱の検査を overflow で絞ると、button（overflow: visible）の中身のはみ出しを見逃す（検証2回目で実測）
      if (el.dataset.overflowDecoration === 'true') continue;
      if (el.closest('[data-overflow-decoration="true"]')) continue;
      if (el.scrollWidth > el.clientWidth + TOLERANCE) problems.push(`横に切れている: ${el.outerHTML.slice(0, 80)}`);
      if (el.scrollHeight > el.clientHeight + TOLERANCE) problems.push(`縦に切れている: ${el.outerHTML.slice(0, 80)}`);
    }
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      if (!node.textContent || node.textContent.trim() === '') continue;
      const parent = node.parentElement;
      if (!parent || getComputedStyle(parent).visibility === 'hidden') continue;
      const range = document.createRange();
      range.selectNodeContents(node);
      const text = range.getBoundingClientRect();
      if (text.width === 0) continue;
      // 文字は、いちばん近いクリップする祖先に加え、いちばん近いボタン（札など）の箱とも比べる。
      // 横並びではどの祖先もクリップしないので、祖先だけでは札の外へ折れた名前を見逃す
      const ownerBox = parent.closest('button, [role="group"] > *');
      // data-scroll-allowed の中の文字（枠内スクロールを許した所）は、ルートとの比較から除く
      if (parent.closest('[data-scroll-allowed="true"]')) continue;
      // 省略記号付きの箱（意図した省略）の中の文字は、切れていても誤りにしない
      let ellipsisAncestor: Element | null = parent;
      while (ellipsisAncestor && isEllipsisBox(ellipsisAncestor) === false) {
        if (ellipsisAncestor === root) { ellipsisAncestor = null; break; }
        ellipsisAncestor = ellipsisAncestor.parentElement;
      }
      if (ellipsisAncestor) continue;
      // まずルート自身の矩形と比べる。overflow: visible で高さが固定された箱（帯・固定高の欄）から
      // 文字が下へはみ出しても、箱の検査もクリップ祖先の検査も通り抜けるため
      const rootBox = root.getBoundingClientRect();
      const insideRoot =
        text.left >= rootBox.left - TOLERANCE && text.right <= rootBox.right + TOLERANCE &&
        text.top >= rootBox.top - TOLERANCE && text.bottom <= rootBox.bottom + TOLERANCE;
      if (!insideRoot) problems.push(`文字がルートの外にはみ出している: ${node.textContent.slice(0, 30)}`);
      // 文字の親がボタン自身の場合も、そのボタンの箱と比べる（縦に折れた名前を拾うため）
      if (ownerBox && root.contains(ownerBox)) {
        const o = ownerBox.getBoundingClientRect();
        const insideOwner =
          text.left >= o.left - TOLERANCE && text.right <= o.right + TOLERANCE &&
          text.top >= o.top - TOLERANCE && text.bottom <= o.bottom + TOLERANCE;
        if (!insideOwner) problems.push(`文字がボタン・枠の外にはみ出している: ${node.textContent.slice(0, 30)}`);
      }
      const clip = clipsOf(parent);
      if (!clip) continue;
      const c = clip.getBoundingClientRect();
      const inside =
        text.left >= c.left - TOLERANCE &&
        text.right <= c.right + TOLERANCE &&
        text.top >= c.top - TOLERANCE &&
        text.bottom <= c.bottom + TOLERANCE;
      if (!inside && !(clip instanceof HTMLElement && clip.dataset.scrollAllowed === 'true')) {
        problems.push(`文字が切れている: ${node.textContent.slice(0, 30)}`);
      }
    }
    const r = root.getBoundingClientRect();
    const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
    if (!hit || !(hit === root || root.contains(hit))) problems.push('中心の点が他の要素に覆われている');
    return problems;
  });

export const expectFullyVisible = async (page: Page, locator: Locator): Promise<void> => {
  await expect(locator).toBeInViewport({ ratio: 1 });
  expect(await problemsOf(locator)).toEqual([]);
};

export const expectEachFullyVisible = async (page: Page, locator: Locator): Promise<void> => {
  const count = await locator.count();
  expect(count).toBeGreaterThan(0);
  for (let i = 0; i < count; i += 1) {
    await expectFullyVisible(page, locator.nth(i));
  }
};

/** 押せるボタンを trial でクリックする。位置と 0px の測定をすべて終えた後に呼ぶ（設計書 §7.1 の3） */
export const expectClickable = async (locator: Locator): Promise<void> => {
  await locator.click({ trial: true, timeout: 2_000 });
};

export const writeArtifact = (name: string, data: unknown): void => {
  const dir = process.env.ASHEN_LAYOUT_OUT;
  if (!dir) return;
  fs.writeFileSync(path.join(dir, name), JSON.stringify(data, null, 2) + '\n');
};

export const screenshotPath = (name: string): string | undefined => {
  const dir = process.env.ASHEN_LAYOUT_OUT;
  return dir ? path.join(dir, name) : undefined;
};
