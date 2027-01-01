/**
 * 百鬼うつし・暁 E2E: 合成した音を OfflineAudioContext で書き出し、数で確かめる（耳の代わり。良い音かどうかは分からない）
 *
 * 実時間では鳴らさないので、機械の速さに左右されない。雑音の並びも決まっているので、毎回同じ結果になる。
 * ゲームのコードのうち、合成だけを持つ night-synth.ts を変換して、ブラウザの中で動かす。
 */
import { test, expect } from '@playwright/test';
import type { Page } from '@playwright/test';
import { readFileSync } from 'fs';
import path from 'path';
import ts from 'typescript';
import { MAX_VOICES } from '../../src/features/hyakki-akatsuki/infrastructure/sound-engine';
import type * as NightSynth from '../../src/features/hyakki-akatsuki/infrastructure/night-synth';

const SYNTH_FILE = path.resolve('src/features/hyakki-akatsuki/infrastructure/night-synth.ts');
const SAMPLE_RATE = 44100;

const CUES = ['step', 'rest', 'ink', 'sight', 'chant', 'song', 'guard', 'caught', 'hour', 'dawn'] as const;
const HOURS = ['boar', 'rat', 'ox', 'tiger'] as const;
type Cue = (typeof CUES)[number];
type Hour = (typeof HOURS)[number];

/** 書き出すもの。環境の音は、近さを2（隣）にして鳴らす */
type Plan = {
  readonly seconds: number;
  readonly cues: ReadonlyArray<readonly [cue: Cue, at: number]>;
  readonly ambience?: { readonly hour: Hour; readonly closeness: 0 | 2; readonly stopAt?: number };
};

type Measured = {
  /** いちばん大きな振れ（1 を超えると割れる） */
  readonly peak: number;
  readonly rms: number;
  /** 最後に 0.001（−60dB）を超えた時刻（秒） */
  readonly lastsUntil: number;
  /** 2kHz より上の成分が、全体のエネルギーに占める割合 */
  readonly highShare: number;
  /** 0.5秒ごとの rms */
  readonly contour: ReadonlyArray<number>;
};

declare global {
  interface Window {
    nightSynth?: typeof NightSynth;
  }
}

const openSynth = async (page: Page): Promise<void> => {
  const source = readFileSync(SYNTH_FILE, 'utf8');
  const { outputText } = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  });
  await page.goto('about:blank');
  await page.addScriptTag({ content: `window.nightSynth = ((exports) => { ${outputText}; return exports; })({});` });
};

const render = (page: Page, plan: Plan): Promise<Measured> =>
  page.evaluate(
    async ({ plan: { seconds, cues, ambience }, rate }) => {
      const synth = window.nightSynth;
      if (!synth) throw new Error('合成のコードを読み込めていない');
      const draw = async (isHighOnly: boolean): Promise<Float32Array> => {
        const context = new OfflineAudioContext(1, Math.ceil(seconds * rate), rate);
        const filter = context.createBiquadFilter();
        filter.type = 'highpass';
        filter.frequency.value = 2000;
        filter.connect(context.destination);
        const output = isHighOnly ? filter : context.destination;
        const noise = synth.createNoise(context);
        cues.forEach(([cue, at]) => synth.playCue(context, output, noise, cue, at));
        if (ambience) {
          const handle = synth.startAmbience(context, output, noise, ambience.hour);
          handle.setCloseness(ambience.closeness);
          if (ambience.stopAt !== undefined) {
            void context.suspend(ambience.stopAt).then(() => {
              handle.stop();
              return context.resume();
            });
          }
        }
        return (await context.startRendering()).getChannelData(0);
      };
      const energyOf = (samples: Float32Array): number => samples.reduce((sum, value) => sum + value * value, 0);
      const all = await draw(false);
      const half = rate / 2;
      return {
        peak: all.reduce((max, value) => Math.max(max, Math.abs(value)), 0),
        rms: Math.sqrt(energyOf(all) / all.length),
        lastsUntil: all.findLastIndex((value) => Math.abs(value) > 0.001) / rate,
        highShare: energyOf(await draw(true)) / energyOf(all),
        contour: Array.from({ length: Math.floor(all.length / half) }, (_, index) =>
          Math.sqrt(energyOf(all.subarray(index * half, (index + 1) * half)) / half)
        ),
      };
    },
    { plan, rate: SAMPLE_RATE }
  );

const describeMeasured = ({ peak, rms, lastsUntil, highShare }: Measured): string =>
  `最大 ${peak.toFixed(3)} / rms ${rms.toFixed(4)} / ${lastsUntil.toFixed(2)}秒まで / 2kHz より上 ${(highShare * 100).toFixed(1)}%`;

test.describe('百鬼うつし・暁 - 合成した音の大きさと長さ', () => {
  test.beforeEach(({ page }) => openSynth(page));

  test('場面の音は、どれも無音でなく、小さく、短く、甲高くない', async ({ page }) => {
    for (const cue of CUES) {
      const measured = await render(page, { seconds: 5, cues: [[cue, 0]] });
      console.log(`${cue}: ${describeMeasured(measured)}`);
      expect.soft(measured.peak, `${cue} の大きさ`).toBeGreaterThan(0.02);
      expect.soft(measured.peak, `${cue} の大きさ`).toBeLessThan(0.25);
      expect.soft(measured.lastsUntil, `${cue} の長さ`).toBeLessThan(3.6);
      expect.soft(measured.highShare, `${cue} の高い成分`).toBeLessThan(0.1);
    }
  });

  test('環境の音は、刻ごとに違い、場面の音より小さく、止めると消える', async ({ page }) => {
    const contours: string[] = [];
    for (const hour of HOURS) {
      const far = await render(page, { seconds: 14, cues: [], ambience: { hour, closeness: 0 } });
      const near = await render(page, { seconds: 14, cues: [], ambience: { hour, closeness: 2 } });
      const stopped = await render(page, { seconds: 6, cues: [], ambience: { hour, closeness: 2, stopAt: 4 } });
      console.log(`${hour}: ${describeMeasured(far)}\n  隣に妖怪: ${describeMeasured(near)}\n  4秒で止める: ${stopped.lastsUntil.toFixed(2)}秒まで`);
      expect.soft(far.rms, `${hour} の大きさ`).toBeGreaterThan(0.002);
      expect.soft(far.peak, `${hour} の大きさ`).toBeLessThan(0.08);
      expect.soft(near.rms, `${hour} の、妖怪が隣にいるとき`).toBeGreaterThan(far.rms * 1.3);
      expect.soft(near.peak, `${hour} の、妖怪が隣にいるとき`).toBeLessThan(0.12);
      expect.soft(stopped.lastsUntil, `${hour} を止めたあと`).toBeLessThan(4.5);
      expect.soft(far.highShare, `${hour} の高い成分`).toBeLessThan(0.1);
      contours.push(far.contour.map((value) => value.toFixed(4)).join(' '));
    }
    expect(new Set(contours).size).toBe(HOURS.length);
  });

  test('どの音を、重ねてよい数より1つ多く同時に鳴らしても、環境の音を足しても、割れない', async ({ page }) => {
    // 1つ多いのは、古い音を消しながら新しい音を鳴らすあいだのぶん
    const count = MAX_VOICES + 1;
    for (const cue of CUES) {
      const { peak } = await render(page, {
        seconds: 4,
        cues: Array.from({ length: count }, () => [cue, 2] as const),
        ambience: { hour: 'boar', closeness: 2 },
      });
      console.log(`${cue} × ${count}: 最大 ${peak.toFixed(3)}`);
      // 刻の替わりで、前の刻の環境の音が消えるまで重なるぶんを残しておく
      expect.soft(peak, `${cue} を重ねた大きさ`).toBeLessThan(0.95);
    }
  });
});
