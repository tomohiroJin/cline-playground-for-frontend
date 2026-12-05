import {
  HAND_BAND_PX,
  HAND_SLOT_COUNT,
  MEDIA_LOW,
  MEDIA_SIDE_BY_SIDE,
  STACKED_HAND_LAYOUT,
  handBandPx,
} from './layout-constants';
import { HAND_LIMIT } from '../domain/cards/deck';

describe('画面の寸法の定数（画面の寸法の設計書 §3.2・§3.4）', () => {
  it('横並びの手札の帯は 145px（1行）', () => {
    expect(HAND_BAND_PX).toBe(145);
    expect(handBandPx(1)).toBe(145);
  });

  it('縦1列の手札の帯は段の数で決まり、枚数では変わらない', () => {
    expect(handBandPx(2)).toBe(145 + 50 + 8);
    expect(handBandPx(3)).toBe(145 + 2 * (50 + 8));
  });

  it('手札の枠は魔力炉が上限を超えて入る分まで数える（deck.ts の drawOne）', () => {
    expect(HAND_SLOT_COUNT).toBe(HAND_LIMIT + 1);
  });

  it('縦1列の手札の格子は6枚ぶんの枠を持つ', () => {
    const { narrow, wide } = STACKED_HAND_LAYOUT;
    expect(narrow.columns * narrow.rows).toBeGreaterThanOrEqual(HAND_SLOT_COUNT);
    expect(wide.columns * wide.rows).toBeGreaterThanOrEqual(HAND_SLOT_COUNT);
  });

  it('横並びと低い画面の条件は重ならず、隙間も無い（高さ 500 を境にする）', () => {
    expect(MEDIA_SIDE_BY_SIDE).toContain('min-height: 500px');
    expect(MEDIA_LOW).toContain('max-height: 499.98px');
  });
});
