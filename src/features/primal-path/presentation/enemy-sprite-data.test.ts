/**
 * enemy-sprite-data のテスト
 */
import { ENEMY_COLORS, ENEMY_DETAILS, ENEMY_SMALL_DETAILS } from './enemy-sprite-data';

describe('ENEMY_COLORS（敵カラー）', () => {
  it('敵名に対するカラーが定義されている', () => {
    expect(ENEMY_COLORS).toHaveProperty('野ウサギ');
    expect(ENEMY_COLORS).toHaveProperty('マンモス');
  });
});

describe('ENEMY_DETAILS / ENEMY_SMALL_DETAILS', () => {
  it('敵詳細パーツが配列として定義されている', () => {
    expect(Array.isArray(ENEMY_DETAILS)).toBe(true);
    expect(Array.isArray(ENEMY_SMALL_DETAILS)).toBe(true);
  });
});
