import { getInkSize, PICTURE_MAX_WIDTH_PX } from './picture-size';

describe('getInkSize（絵巻の枠に出す絵の、1マスの大きさ）', () => {
  it.each([10, 15])('%i 列の絵は、枠に収まる幅になる', (columns) => {
    expect(getInkSize(columns) * columns).toBeLessThanOrEqual(PICTURE_MAX_WIDTH_PX);
  });

  it('10 列の絵は、1マス 8px で出す', () => {
    expect(getInkSize(10)).toBe(8);
  });

  it('15 列の絵は、1マスを小さくして出す', () => {
    expect(getInkSize(15)).toBe(6);
  });

  it('列が無くても、0 で割らない', () => {
    expect(Number.isFinite(getInkSize(0))).toBe(true);
  });
});
