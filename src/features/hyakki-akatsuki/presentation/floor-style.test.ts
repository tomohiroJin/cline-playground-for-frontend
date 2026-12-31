import { CALMED_SHU, VEIL, floorCellLayers } from './floor-style';
import type { FloorCell } from './floor-style';
import { COLORS } from './colors';
import { BRIDGE_ART, RIVER_ART } from './floor-art';

const cell = (part: Partial<FloorCell>): string =>
  floorCellLayers({ position: { x: 2, y: 3 }, terrain: 'ground', ground: 'plain', isDanger: false, isCalmed: false, isSunlit: false, ...part });

describe('floor-style（盤の地の絵に重ねる層）', () => {
  it('何もない地面は、絵をそのまま見せる', () => {
    expect(cell({})).toBe('transparent');
  });

  it('危険なマスは、道・橋・朝日の上でも、いちばん上に朱の斜線、そのすぐ下に絵を沈める暗い層を置く', () => {
    const top = `repeating-linear-gradient(45deg, ${COLORS.shu} 0 3px, transparent 3px 10px), linear-gradient(rgb(13 0 21 / ${VEIL.danger})`;

    ([{}, { ground: 'koji' }, { ground: 'off-road' }, { terrain: 'bridge' }, { isSunlit: true }] as const).forEach((place) => {
      expect(cell({ ...place, isDanger: true }).startsWith(top)).toBe(true);
    });
  });

  it('歌を構えているあいだは、危険の斜線の朱だけを薄くする', () => {
    expect(cell({ isDanger: true, isCalmed: true })).toBe(cell({ isDanger: true }).replace(COLORS.shu, CALMED_SHU));
    expect(cell({ isCalmed: true })).toBe(cell({}));
  });

  it('川は、同じ列の隣のマスと水面がつながるように、1枚の絵から切り出す', () => {
    expect(cell({ terrain: 'river', position: { x: 2, y: 0 } })).toContain(`url(${RIVER_ART}) 33.33% 0.00% / 700% 700%`);
    expect(cell({ terrain: 'river', position: { x: 2, y: 6 } })).toContain('33.33% 100.00% / 700% 700%');
    expect(cell({ terrain: 'bridge' })).toContain(BRIDGE_ART);
  });

  it('朝日のマスは、縦線に加えて地を明るくする。松は、明るい地の上に暗い層を残す', () => {
    const light = `linear-gradient(${COLORS.oudo}4d`;
    const pine = cell({ terrain: 'pine', isSunlit: true });

    expect(cell({ isSunlit: true })).toContain(light);
    expect(pine.indexOf('rgb(13 0 21')).toBeLessThan(pine.indexOf(light));
  });
});
