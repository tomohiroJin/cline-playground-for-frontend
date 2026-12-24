/**
 * storage-constants のテスト
 */
import { SAVE_KEY, STATS_KEY, ACHIEVEMENTS_KEY, AGGREGATE_KEY, MAX_RUN_STATS } from './storage-constants';

describe('ストレージキー', () => {
  it('各キーが文字列として定義されている', () => {
    expect(typeof SAVE_KEY).toBe('string');
    expect(typeof STATS_KEY).toBe('string');
    expect(typeof ACHIEVEMENTS_KEY).toBe('string');
    expect(typeof AGGREGATE_KEY).toBe('string');
  });
});

describe('MAX_RUN_STATS', () => {
  it('ラン統計保持上限が50である', () => {
    expect(MAX_RUN_STATS).toBe(50);
  });
});
