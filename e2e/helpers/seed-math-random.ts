import type { Page } from '@playwright/test';

/**
 * ページの Math.random を、種を固定した乱数（mulberry32）に差し替える。ページを開く前に呼ぶ。
 * ゲームごとの種の入口は、本番のビルドでは無視されることがある。CI は本番のビルドで走るので、大元を固定する。
 * 演出も同じ乱数を引くので、引く順は処理の速さで変わりうる。結果がいつも同じとは限らない前提で表明を書くこと。
 */
export const seedMathRandom = async (page: Page, seed: number): Promise<void> => {
  await page.addInitScript((initial) => {
    let state = initial >>> 0;
    Math.random = () => {
      state = (state + 0x6d2b79f5) >>> 0;
      let t = state;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }, seed);
};
