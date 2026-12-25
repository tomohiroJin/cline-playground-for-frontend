import {
  findDraftCardAt,
  getDraftCardPosition,
  selectDraftLayout,
  MEDIUM_DRAFT,
  NARROW_DRAFT,
  WIDE_DRAFT,
} from './draft-layout';
import { CANVAS } from './constants';

describe('draft-layout', () => {
  it('PC では3枚のカードを画面の中央に並べる', () => {
    expect([0, 1, 2].map(i => getDraftCardPosition(WIDE_DRAFT, i, 3))).toEqual([
      { x: 150, y: 220 },
      { x: 360, y: 220 },
      { x: 570, y: 220 },
    ]);
  });

  it.each([
    ['左の外', 149, 345],
    ['カードのすき間', 345, 345],
    ['右の外', 751, 345],
    ['上', 450, 219],
    ['下', 450, 471],
  ])('カードの%sは -1 を返す', (_, x, y) => {
    expect(findDraftCardAt(WIDE_DRAFT, x, y, 3)).toBe(-1);
  });

  // 表示幅は、画面の幅からページの左右の余白（64px）と枠線（2px）を引いたもの
  it.each([
    ['PC', 900, WIDE_DRAFT],
    ['タブレット 768', 702, WIDE_DRAFT],
    ['横持ち 667', 601, MEDIUM_DRAFT],
    ['横持ち 568', 502, MEDIUM_DRAFT],
    ['縦持ち 375', 309, NARROW_DRAFT],
    ['縦持ち 320', 254, NARROW_DRAFT],
    ['幅が分からない', 0, WIDE_DRAFT],
  ])('%s では、その幅に合う配置を選ぶ', (_, displayWidth, layout) => {
    expect(selectDraftLayout(displayWidth)).toBe(layout);
  });

  it.each([601, 502, 309, 254])('表示幅 %ipx のスマートフォンで、説明文が 11px 以上で見える', displayWidth => {
    const { font } = selectDraftLayout(displayWidth);
    expect(font.description * displayWidth / CANVAS.WIDTH).toBeGreaterThanOrEqual(11);
  });

  describe.each([
    ['PC', WIDE_DRAFT],
    ['横持ち', MEDIUM_DRAFT],
    ['縦持ち', NARROW_DRAFT],
  ])('%sの配置', (_, layout) => {
    const cards = [0, 1, 2].map(i => getDraftCardPosition(layout, i, 3));

    it('どのカードも、中央と四隅をタップするとその番号になる', () => {
      cards.forEach(({ x, y }, i) => {
        const { width, height } = layout;
        const points = [[x + width / 2, y + height / 2], [x, y], [x + width, y], [x, y + height], [x + width, y + height]];
        expect(points.map(([px, py]) => findDraftCardAt(layout, px, py, 3))).toEqual(points.map(() => i));
      });
    });

    it('カードが Canvas に収まる', () => {
      cards.forEach(({ x, y }) => {
        expect(Math.min(x, y)).toBeGreaterThanOrEqual(0);
        expect(x + layout.width).toBeLessThanOrEqual(CANVAS.WIDTH);
        expect(y + layout.height).toBeLessThanOrEqual(CANVAS.HEIGHT);
      });
    });
  });
});
