import { getGlowSprite, mirror, sculpt } from './sprite-sculptor';
import type { Part, Ramp } from './sprite-sculptor';

const STONE: Ramp = ['#111111', '#333333', '#666666', '#999999', '#cccccc'];
const FIRE: Ramp = ['#330000', '#660000', '#aa2200', '#ff6600', '#ffffff'];
const ramps = { stone: STONE, fire: FIRE };

describe('ドット絵の彫刻器', () => {
  it('球は左上が明るく、右下が暗い', () => {
    const { pixels } = sculpt({ size: 16, ramps, parts: [{ kind: 'ball', ramp: 'stone', x: 8, y: 8, rx: 7, ry: 7 }] });
    expect(pixels[4][5]).toBeGreaterThan(pixels[12][11]);
    expect(pixels[0][0]).toBe(0);
  });

  it('光る点だけを抜き出せて、手前の部品に隠れた所は光らない', () => {
    const glow: Part = { kind: 'glow', ramp: 'fire', x: 8, y: 8, rx: 4, ry: 4 };
    const sprite = sculpt({ size: 16, ramps, parts: [glow, { kind: 'ball', ramp: 'stone', x: 11, y: 8, rx: 3, ry: 6 }] });
    const glowSprite = getGlowSprite(sprite);
    expect(glowSprite?.pixels[8][5]).toBeGreaterThan(STONE.length);
    expect(glowSprite?.pixels[8][11]).toBe(0);
  });

  it('光る部品がなければ、光の絵は無い', () => {
    const sprite = sculpt({ size: 8, ramps, parts: [{ kind: 'ball', ramp: 'stone', x: 4, y: 4, rx: 3, ry: 3 }] });
    expect(getGlowSprite(sprite)).toBeUndefined();
  });

  it('左右を反転した部品を作る', () => {
    const [limb] = mirror([{ kind: 'limb', ramp: 'stone', from: { x: 2, y: 1 }, to: { x: 5, y: 9 }, r1: 1, r2: 1 }], 8);
    expect(limb).toMatchObject({ from: { x: 14, y: 1 }, to: { x: 11, y: 9 } });
  });
});
