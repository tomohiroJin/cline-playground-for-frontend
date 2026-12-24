/**
 * civilization のテスト
 */
import { CIV_TYPES, CIV_KEYS, TC, TN } from './civilization';

describe('CIV_TYPES', () => {
  it('3つの文明タイプが定義されている', () => {
    expect(CIV_TYPES).toEqual(['tech', 'life', 'rit']);
  });
});

describe('CIV_KEYS', () => {
  it('文明タイプとキーのマッピングが定義されている', () => {
    expect(CIV_KEYS.tech).toBe('cT');
    expect(CIV_KEYS.life).toBe('cL');
    expect(CIV_KEYS.rit).toBe('cR');
  });
});

describe('TC / TN（文明カラー / 文明名）', () => {
  it('4つの文明タイプ拡張のカラーと名前が定義されている', () => {
    expect(Object.keys(TC)).toHaveLength(4);
    expect(Object.keys(TN)).toHaveLength(4);
  });
});
