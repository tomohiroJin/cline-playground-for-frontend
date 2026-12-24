/**
 * save のテスト
 */
import { FRESH_SAVE } from './save';

describe('FRESH_SAVE（初期セーブデータ）', () => {
  it('初期値が正しく設定されている', () => {
    expect(FRESH_SAVE.bones).toBe(0);
    expect(FRESH_SAVE.clears).toBe(0);
    expect(FRESH_SAVE.runs).toBe(0);
    expect(FRESH_SAVE.loopCount).toBe(0);
  });
});
