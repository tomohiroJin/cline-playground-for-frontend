import { applyOutline } from './dot-enhance';
import type { SpriteDefinition } from './sprite-data';

/** 中央1ピクセルだけ不透明な 3x3 スプライト */
function dotSprite(): SpriteDefinition {
  return {
    width: 3,
    height: 3,
    pixels: [
      [0, 0, 0],
      [0, 1, 0],
      [0, 0, 0],
    ],
    palette: ['', '#ffffff'],
  };
}

describe('applyOutline', () => {
  it('は不透明ピクセルの上下左右に輪郭色を置く', () => {
    const out = applyOutline(dotSprite());
    const outlineIndex = out.palette.length - 1;
    expect(out.pixels[0][1]).toBe(outlineIndex);
    expect(out.pixels[2][1]).toBe(outlineIndex);
    expect(out.pixels[1][0]).toBe(outlineIndex);
    expect(out.pixels[1][2]).toBe(outlineIndex);
    expect(out.pixels[0][0]).toBe(0); // 斜めは対象外
    expect(out.pixels[1][1]).toBe(1); // 元の不透明は保持
  });

  it('は入力を破壊しない', () => {
    const src = dotSprite();
    const snapshot = JSON.stringify(src.pixels);
    applyOutline(src);
    expect(JSON.stringify(src.pixels)).toBe(snapshot);
  });

  it('は輪郭色をパレット末尾に1度だけ追加する', () => {
    const once = applyOutline(dotSprite());
    const twice = applyOutline(once);
    expect(twice.palette.length).toBe(once.palette.length);
  });

  it('は色を指定すると、輪郭線の外側にその色の縁を重ねられる', () => {
    const wide = { ...dotSprite(), width: 5, pixels: [[0, 0, 1, 0, 0]] };
    const out = applyOutline(applyOutline(wide), '#abcdef');
    expect(out.palette[out.pixels[0][0]]).toBe('#abcdef');
    expect(out.palette[out.pixels[0][1]]).not.toBe('#abcdef');
  });
});
