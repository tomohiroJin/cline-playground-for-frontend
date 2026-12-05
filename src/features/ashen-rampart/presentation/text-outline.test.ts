/**
 * 盤面の上の文字の縁取り（見た目の作り直し設計書 §10。本人「黒縁白や白縁黒みたいに」）
 */
import { TEXT_OUTLINE_SHADOW, OUTLINE_TEXT_COLOR } from './text-outline';
import { COLORS } from './theme';
import { contrastRatio } from './contrast';
import { BOARD_COLORS } from './board-colors';

describe('縁取り文字', () => {
  it('文字は白系（secondary）、縁は暗色（dominant）', () => {
    expect(OUTLINE_TEXT_COLOR).toBe(COLORS.secondary);
    expect(TEXT_OUTLINE_SHADOW).toContain(COLORS.dominant);
  });

  it('縁は8方向に付く（斜めも含めて切れ目が無い）', () => {
    expect(TEXT_OUTLINE_SHADOW.split(',').length).toBe(8);
  });

  it('白い文字は道（明るい地）の上では縁だけが頼りなので、縁と文字の比が 4.5:1 以上', () => {
    expect(contrastRatio(OUTLINE_TEXT_COLOR, COLORS.dominant)).toBeGreaterThanOrEqual(4.5);
    // 縁が無いと道の上の白は読めない（この検査が縁の必要を示す）
    expect(contrastRatio(OUTLINE_TEXT_COLOR, BOARD_COLORS.road)).toBeLessThan(3);
  });
});
