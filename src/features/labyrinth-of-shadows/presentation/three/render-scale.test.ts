import { chooseRenderScale } from './render-scale';

describe('chooseRenderScale', () => {
  test.each([
    ['スマートフォンの高精細な画面では 1.5 倍までにする', 390, 560, 3, 1.5],
    ['ふつうの画面では等倍で描く', 1280, 720, 1, 1],
    ['極端に広い画面でも半分より粗くしない', 7680, 4320, 1, 0.5],
  ])('%s', (_name, width, height, ratio, expected) => {
    expect(chooseRenderScale(width, height, ratio)).toBe(expected);
  });

  test('広い画面でも、塗る画素は 900×560 を 1.5 倍で描く量を超えない', () => {
    const scale = chooseRenderScale(1920, 1080, 2);
    expect(1920 * 1080 * scale ** 2).toBeCloseTo(900 * 560 * 1.5 ** 2);
  });
});
