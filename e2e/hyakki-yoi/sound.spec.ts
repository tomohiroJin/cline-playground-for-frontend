/**
 * 百鬼うつし・宵: 音。
 *
 * 音は耳で確かめられないので、書き出した波形（長さ・振れの大きさ・無音でないこと・重ねても割れないこと）と、
 * 画面の中で始まった音源の数で確かめる。音の実際の鳴り方（良い音か）は、ここでは分からない。
 */
import { readFileSync } from 'fs';
import { join } from 'path';
import { test, expect, type Page } from '@playwright/test';
import { ModuleKind, ScriptTarget, transpileModule } from 'typescript';
import type * as Recipes from '../../src/features/hyakki-yoi/infrastructure/sound/sound-recipes';

const RECIPES_PATH = join(__dirname, '../../src/features/hyakki-yoi/infrastructure/sound/sound-recipes.ts');

/** 画面の中で作られた音の入れ物と、始まった音源の数 */
type SoundSpy = { readonly contexts: AudioContext[]; started: number };
declare global {
  interface Window {
    soundSpy: SoundSpy;
    soundRecipes: typeof Recipes;
  }
}

/** 音源の始まりと、音の入れ物を数える。どのスクリプトよりも先に仕込む */
const spyOnSound = (page: Page) =>
  page.addInitScript(() => {
    const spy: SoundSpy = { contexts: [], started: 0 };
    window.soundSpy = spy;
    window.AudioContext = class extends AudioContext {
      constructor(options?: AudioContextOptions) {
        super(options);
        spy.contexts.push(this);
      }
    };
    for (const type of [AudioBufferSourceNode, OscillatorNode]) {
      const { start } = type.prototype;
      type.prototype.start = function (this: AudioScheduledSourceNode, ...args: []) {
        spy.started += 1;
        return start.apply(this, args);
      };
    }
  });

const countStarted = (page: Page) => page.evaluate(() => window.soundSpy.started);
const listStates = (page: Page) => page.evaluate(() => window.soundSpy.contexts.map(({ state }) => state));

const openScroll = async (page: Page) => {
  await page.route(/fonts\.googleapis\.com\/css2\?family=Shippori/, (route) => route.abort());
  await page.goto('/hyakki-yoi?e2e=1');
  await expect(page.getByRole('button', { name: 'とばす' })).toBeVisible();
};

const toggleOf = (page: Page) => page.getByRole('button', { name: '音', exact: true });

test.describe('百鬼うつし・宵 音の鳴り方', () => {
  test('最初の操作までは音の入れ物を作らず、操作すると鳴る。切にすると鳴らず、開き直しても切のまま', async ({ page }) => {
    await spyOnSound(page);
    await openScroll(page);
    expect(await listStates(page)).toEqual([]);

    await page.getByRole('button', { name: 'とばす' }).click();
    await expect.poll(() => countStarted(page)).toBeGreaterThan(0);

    await toggleOf(page).click();
    await expect(toggleOf(page)).toHaveAttribute('aria-pressed', 'false');
    const silent = await countStarted(page);
    await page.getByRole('button', { name: /を写す$/ }).click();
    await page.locator('button[data-row="1"][data-col="3"]').click();
    await expect(page.locator('button[data-row="1"][data-col="3"]')).toHaveAttribute('data-mark', 'filled');
    expect(await countStarted(page)).toBe(silent);

    await page.reload();
    await expect(toggleOf(page)).toHaveAttribute('aria-pressed', 'false');
    await page.getByRole('button', { name: /を写す$/ }).click();
    expect(await listStates(page)).toEqual([]);
  });

  test('別のタブへ移ると止まり、戻って操作するとまた鳴る。ホームへ戻ると閉じる', async ({ page }) => {
    await spyOnSound(page);
    await openScroll(page);
    await page.getByRole('button', { name: 'とばす' }).click();
    await expect.poll(() => listStates(page)).toEqual(['running']);

    const setVisibility = (state: DocumentVisibilityState) =>
      page.evaluate((value) => {
        Object.defineProperty(document, 'visibilityState', { value, configurable: true });
        document.dispatchEvent(new Event('visibilitychange'));
      }, state);
    await setVisibility('hidden');
    await expect.poll(() => listStates(page)).toEqual(['suspended']);

    await setVisibility('visible');
    await page.getByRole('button', { name: /を写す$/ }).click();
    await expect.poll(() => listStates(page)).toEqual(['running']);

    await page.getByRole('button', { name: 'ホームに戻る' }).click();
    // ホームへ戻ると、サイトの側が別の入れ物（Tone.js）を作ることがあるので、宵の入れ物（はじめの1つ）だけを見る
    await expect.poll(async () => (await listStates(page))[0]).toBe('closed');
  });

  test('音を使えない環境でも、遊べる', async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(error.message));
    await page.addInitScript(() => {
      window.AudioContext = class {
        constructor() {
          throw new Error('音は使えない');
        }
      } as unknown as typeof AudioContext;
    });
    await openScroll(page);
    await page.getByRole('button', { name: 'とばす' }).click();
    await page.getByRole('button', { name: /を写す$/ }).click();
    await page.locator('button[data-row="1"][data-col="3"]').click();

    await expect(page.locator('button[data-row="1"][data-col="3"]')).toHaveAttribute('data-mark', 'filled');
    expect(errors).toEqual([]);
  });
});

/** 1つの音の書き出し結果 */
type Measured = {
  readonly peak: number;
  /** はじめと終わりの、聞こえる大きさ（0.001）を超えた時刻（秒） */
  readonly from: number;
  readonly until: number;
  /** 波形の重心の高さ（Hz）。大きいほど甲高い */
  readonly centroid: number;
};

test.describe('百鬼うつし・宵 音の波形', () => {
  test('どの音も、短く小さく、甲高くない。無音でも切れっぱなしでもなく、全部を重ねても割れない', async ({ page }) => {
    await page.goto('about:blank');
    const { outputText } = transpileModule(readFileSync(RECIPES_PATH, 'utf8'), {
      compilerOptions: { module: ModuleKind.CommonJS, target: ScriptTarget.ES2022 },
    });
    await page.addScriptTag({ content: `window.soundRecipes = {}; ((exports) => { ${outputText} })(window.soundRecipes);` });

    const { sounds, seconds, together } = await page.evaluate(async () => {
      const { SOUND_SECONDS, createNoise, createOutlet, scheduleSound } = window.soundRecipes;
      const names = Object.keys(SOUND_SECONDS) as (keyof typeof SOUND_SECONDS)[];
      const RATE = 44100;
      const render = async (list: typeof names): Promise<Float32Array> => {
        const ctx = new OfflineAudioContext(1, RATE * 3, RATE);
        const [noise, out] = [createNoise(ctx), createOutlet(ctx)];
        list.forEach((name, turn) => scheduleSound(name, { ctx, noise, out, at: 0, turn }));
        return (await ctx.startRendering()).getChannelData(0);
      };
      const peakOf = (wave: Float32Array) => wave.reduce((peak, value) => Math.max(peak, Math.abs(value)), 0);
      /** 高さの重心。差分の大きさと波形の大きさの比から求める */
      const centroidOf = (wave: Float32Array) => {
        let [energy, slope] = [0, 0];
        for (let index = 1; index < wave.length; index += 1) {
          const [now, before] = [wave[index] ?? 0, wave[index - 1] ?? 0];
          energy += now * now;
          slope += (now - before) ** 2;
        }
        return (RATE / Math.PI) * Math.asin(Math.min(1, Math.sqrt(slope / energy) / 2));
      };
      const measure = (wave: Float32Array) => {
        const isHeard = (value: number) => Math.abs(value) > 0.001;
        return { peak: peakOf(wave), from: wave.findIndex(isHeard) / RATE, until: wave.findLastIndex(isHeard) / RATE, centroid: centroidOf(wave) };
      };
      const measured: Record<string, Measured> = {};
      for (const name of names) measured[name] = measure(await render([name]));
      return { sounds: measured, seconds: SOUND_SECONDS, together: peakOf(await render(names)) };
    });
    test.info().annotations.push({ type: '波形', description: JSON.stringify({ sounds, together }) });

    expect(Object.keys(sounds)).toHaveLength(8);
    for (const [name, { peak, from, until, centroid }] of Object.entries(sounds)) {
      expect(peak, `${name} の大きさ`).toBeGreaterThan(0.02);
      expect(peak, `${name} の大きさ`).toBeLessThan(0.2);
      expect(from, `${name} の始まり`).toBeLessThan(0.12);
      expect(until, `${name} の終わり`).toBeLessThanOrEqual(seconds[name as keyof typeof seconds]);
      expect(until, `${name} の長さ`).toBeGreaterThan(0.05);
      expect(centroid, `${name} の高さ`).toBeLessThan(2000);
    }
    expect(together).toBeLessThan(1);
  });
});
