/**
 * 盤面の地面の色（見た目の作り直し・設計書 2026-12-04 §6）
 *
 * 草原・土の道・HP バーの縁（dominant）・レーン印・矢印・網目の点が、
 * 互いに 3:1 以上（WCAG 1.4.11）で見分けられることを計算で守る。
 * 草原は回復の緑（COLORS.heal）と明度で区別できるようにする（緑＝回復の決まりを残す）。
 */
import { compositeOver, contrastRatio } from './contrast';
import {
  BLOCKED_SHADE_OPACITY,
  BOARD_COLORS,
  CELL_ARROW_OPACITY,
  LANE_MARK_OPACITY,
  WCAG_NON_TEXT_CONTRAST_MIN,
  blockedShadeOver,
} from './board-colors';
import { COLORS } from './theme';

/** 草原と回復の緑の明度の比の下限（設計書 §6） */
const GRASS_HEAL_MIN_RATIO = 1.5;

describe('盤面の地面の色', () => {
  it('道と草原は 3:1 以上', () =>
    expect(contrastRatio(BOARD_COLORS.road, BOARD_COLORS.grass)).toBeGreaterThanOrEqual(WCAG_NON_TEXT_CONTRAST_MIN));

  it('草原は回復の緑と区別できる（明度の比 1.5:1 以上）', () =>
    expect(contrastRatio(BOARD_COLORS.grass, COLORS.heal)).toBeGreaterThanOrEqual(GRASS_HEAL_MIN_RATIO));

  it('HP バーの縁（dominant）は草原と道の両方に 3:1 以上', () => {
    expect(contrastRatio(COLORS.dominant, BOARD_COLORS.grass)).toBeGreaterThanOrEqual(WCAG_NON_TEXT_CONTRAST_MIN);
    expect(contrastRatio(COLORS.dominant, BOARD_COLORS.road)).toBeGreaterThanOrEqual(WCAG_NON_TEXT_CONTRAST_MIN);
  });

  /*
   * LaneMark・CellArrow は opacity 付きで描かれるため、実際に効く不透明度の
   * 定数（LANE_MARK_OPACITY / CELL_ARROW_OPACITY）で dominant を道に合成した色を比べる。
   */
  it('道の上のレーン印（LaneMark）が、実際の不透明度で合成した色でも道に対して 3:1 以上', () => {
    const composited = compositeOver(COLORS.dominant, BOARD_COLORS.road, LANE_MARK_OPACITY);
    expect(contrastRatio(composited, BOARD_COLORS.road)).toBeGreaterThanOrEqual(WCAG_NON_TEXT_CONTRAST_MIN);
  });

  it('道の上の矢印（CellArrow）が、実際の不透明度で合成した色でも道に対して 3:1 以上', () => {
    const composited = compositeOver(COLORS.dominant, BOARD_COLORS.road, CELL_ARROW_OPACITY);
    expect(contrastRatio(composited, BOARD_COLORS.road)).toBeGreaterThanOrEqual(WCAG_NON_TEXT_CONTRAST_MIN);
  });

  it('経路の色の古い名前（path・pathEdge・slot）は残っていない', () => {
    expect(Object.keys(BOARD_COLORS).sort()).toEqual(
      ['grass', 'grassBlade', 'meshDot', 'mud', 'road', 'roadEdge', 'rock'].sort()
    );
  });

  describe('置けないセルの網目（画面の寸法の設計書 §3.5）', () => {
    const shadedGrounds = {
      草原: blockedShadeOver(BOARD_COLORS.grass),
      道: blockedShadeOver(BOARD_COLORS.road),
    };

    it.each(Object.entries(shadedGrounds))('網目の点は、覆いを重ねた%sに対して 3:1 以上', (_name, ground) => {
      expect(contrastRatio(BOARD_COLORS.meshDot, ground)).toBeGreaterThanOrEqual(WCAG_NON_TEXT_CONTRAST_MIN);
    });

    it('覆いは暗い地の色を不透明度 0.6 で重ねたもの', () => {
      expect(BLOCKED_SHADE_OPACITY).toBe(0.6);
      expect(blockedShadeOver(BOARD_COLORS.road)).toBe(compositeOver(COLORS.dominant, BOARD_COLORS.road, 0.6));
    });
  });
});
