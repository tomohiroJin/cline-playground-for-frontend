/**
 * 盤面セルの色（反復7 段階2・設計書 §4.0 b）
 *
 * 段階1 の試遊で「道と置ける場所の区別が付かない」と言われた。
 * 経路 #2a2320 と経路外 #211c19 の比は約 1.1:1 だった。
 */
import { compositeOver, contrastRatio } from './contrast';
import {
  BLOCKED_SHADE_OPACITY,
  BOARD_COLORS,
  CELL_ARROW_OPACITY,
  LANE_MARK_OPACITY,
  WCAG_NON_TEXT_CONTRAST_MIN,
  blockedShadeOver,
  cellBackgroundOf,
} from './board-colors';
import { COLORS } from './theme';

describe('盤面の色', () => {
  it('経路と経路外のコントラスト比が 3:1 以上（WCAG 1.4.11）', () => {
    expect(contrastRatio(BOARD_COLORS.path, BOARD_COLORS.slot)).toBeGreaterThanOrEqual(
      WCAG_NON_TEXT_CONTRAST_MIN
    );
  });

  /*
   * 不透明の COLORS.secondary と経路をそのまま比べても実際の見た目を測れない。
   * LaneMark・CellArrow は opacity 付きで描かれるため、実際に効く不透明度の
   * 定数（LANE_MARK_OPACITY / CELL_ARROW_OPACITY）で合成した色を比べる
   * （コントローラ追加指示）。
   */
  it('経路の上のレーン印（LaneMark）が、実際の不透明度で合成した色でも経路に対して 3:1 以上', () => {
    const composited = compositeOver(COLORS.secondary, BOARD_COLORS.path, LANE_MARK_OPACITY);
    expect(contrastRatio(composited, BOARD_COLORS.path)).toBeGreaterThanOrEqual(
      WCAG_NON_TEXT_CONTRAST_MIN
    );
  });

  it('経路の上の矢印（CellArrow）が、実際の不透明度で合成した色でも経路に対して 3:1 以上', () => {
    const composited = compositeOver(COLORS.secondary, BOARD_COLORS.path, CELL_ARROW_OPACITY);
    expect(contrastRatio(composited, BOARD_COLORS.path)).toBeGreaterThanOrEqual(
      WCAG_NON_TEXT_CONTRAST_MIN
    );
  });

  describe('置けないセルの網目（画面の寸法の設計書 §3.5）', () => {
    const shadedGrounds = {
      道: blockedShadeOver(BOARD_COLORS.path),
      経路外: blockedShadeOver(BOARD_COLORS.slot),
    };

    it.each(Object.entries(shadedGrounds))('網目の点は、覆いを重ねた%sに対して 3:1 以上', (_name, ground) => {
      expect(contrastRatio(BOARD_COLORS.meshDot, ground)).toBeGreaterThanOrEqual(WCAG_NON_TEXT_CONTRAST_MIN);
    });

    it('覆いは暗い地の色を不透明度 0.6 で重ねたもの', () => {
      expect(BLOCKED_SHADE_OPACITY).toBe(0.6);
      expect(blockedShadeOver(BOARD_COLORS.path)).toBe(compositeOver(COLORS.dominant, BOARD_COLORS.path, 0.6));
    });
  });
});

describe('cellBackgroundOf', () => {
  it('経路は経路の色、経路外は経路外の色（射程の斜線は描かない。画面の寸法 §3.5.2）', () => {
    expect(cellBackgroundOf({ isPath: true })).toBe(BOARD_COLORS.path);
    expect(cellBackgroundOf({ isPath: false })).toBe(BOARD_COLORS.slot);
  });
});
