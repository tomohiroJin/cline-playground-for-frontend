/**
 * 小地図の置き場所のテスト
 */
import { calculateMiniMapLayout, MiniMapSpace } from './mini-map-layout';

/** 縦に「戦場の入る枠」「操作ボタン」が並ぶ画面を作る */
const space = (width: number, height: number, controlsSize: number): MiniMapSpace => {
  const stageHeight = height - controlsSize - 16;
  const tile = Math.min(width / 15, stageHeight / 11);
  const field = { width: tile * 15, height: tile * 11 };
  return {
    width,
    height,
    field: { left: (width - field.width) / 2, top: (stageHeight - field.height) / 2, ...field },
    controls: { left: (width - controlsSize) / 2, top: height - controlsSize, width: controlsSize, height: controlsSize },
  };
};
const isOverlapping = (a: { left: number; top: number; size: number }, b: MiniMapSpace['field']) =>
  a.left < b.left + b.width && a.left + a.size > b.left && a.top < b.top + b.height && a.top + a.size > b.top;

describe('小地図の置き場所', () => {
  it.each([
    ['スマホの縦画面', 390, 844, 140],
    ['小さめのスマホ', 375, 667, 140],
    ['PC', 1280, 900, 200],
    ['背の低い PC', 1366, 680, 171],
    ['スマホの横画面', 844, 390, 140],
  ])('%s では、戦場とも操作ボタンとも重ならない', (_name, width, height, controlsSize) => {
    const area = space(width, height, controlsSize);
    const layout = calculateMiniMapLayout(area);
    expect(layout.coversField).toBe(false);
    expect(layout.size).toBeGreaterThanOrEqual(96);
    expect(isOverlapping(layout, area.field)).toBe(false);
    expect(isOverlapping(layout, area.controls)).toBe(false);
    expect(layout.left).toBeGreaterThanOrEqual(0);
    expect(layout.left + layout.size).toBeLessThanOrEqual(width);
    expect(layout.top + layout.size).toBeLessThanOrEqual(height);
  });

  it('縦画面では、戦場と操作ボタンの間の帯に置く', () => {
    const area = space(390, 844, 140);
    const { top, size } = calculateMiniMapLayout(area);
    expect(top).toBeGreaterThanOrEqual(area.field.top + area.field.height);
    expect(top + size).toBeLessThanOrEqual(area.controls.top);
  });

  it.each([[1280, 900], [1366, 680], [1920, 1080]])('操作ボタンを出さない %i×%i の画面では、戦場の右に置く', (width, height) => {
    const tile = Math.min((width - 240) / 15, height / 11);
    const field = { left: 0, top: 0, width: tile * 15, height: tile * 11 };
    const layout = calculateMiniMapLayout({ width, height, field, controls: { left: 0, top: 0, width: 0, height: 0 } });
    expect(layout.coversField).toBe(false);
    expect(isOverlapping(layout, field)).toBe(false);
    expect(layout.left + layout.size).toBeLessThanOrEqual(width);
    expect(layout.size).toBeGreaterThanOrEqual(180);
  });

  it('置ける場所がなければ、戦場に重なることを知らせる', () => {
    expect(calculateMiniMapLayout(space(320, 480, 140)).coversField).toBe(true);
  });
});
