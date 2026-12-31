/**
 * ドット自動補正（純粋関数）
 *
 * コードスプライトの縁に、暗い輪郭線や明るい縁光を付ける。入力非破壊。
 */
import type { SpriteDefinition } from './sprite-data';

/** 輪郭線に使う暗色 */
const OUTLINE_COLOR = '#0a0a14';

const isOpaque = (pixels: number[][], x: number, y: number): boolean =>
  pixels[y]?.[x] !== undefined && pixels[y][x] !== 0;

/**
 * 透明かつキャラ縁（4近傍に不透明あり）のピクセルを輪郭色で埋めた新スプライトを返す。
 */
export function applyOutline(sprite: SpriteDefinition, color: string = OUTLINE_COLOR): SpriteDefinition {
  const { pixels, palette } = sprite;
  const existing = palette.indexOf(color);
  const nextPalette = existing >= 0 ? palette : [...palette, color];
  const outlineIndex = existing >= 0 ? existing : nextPalette.length - 1;

  const next = pixels.map((row) => [...row]);
  for (let y = 0; y < pixels.length; y++) {
    for (let x = 0; x < pixels[y].length; x++) {
      if (pixels[y][x] !== 0) continue;
      const edge =
        isOpaque(pixels, x, y - 1) ||
        isOpaque(pixels, x, y + 1) ||
        isOpaque(pixels, x - 1, y) ||
        isOpaque(pixels, x + 1, y);
      if (edge) next[y][x] = outlineIndex;
    }
  }
  return { ...sprite, palette: nextPalette, pixels: next };
}
