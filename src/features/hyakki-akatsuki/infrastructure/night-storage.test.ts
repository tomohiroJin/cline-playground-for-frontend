import { NIGHT_KEY, nightStorage } from './night-storage';
import { RECORD_KEY } from './record-storage';
import type { SavedNight } from '../application/night-save';

const NIGHT: SavedNight = { date: '2026-12-25', mode: 'tonight', seed: 20261225, playId: 'a-1', seenBefore: ['kasa'], inputs: 'ddr', score: 0 };

describe('night-storage（途中の夜の保存先）', () => {
  beforeEach(() => localStorage.clear());
  afterEach(() => jest.restoreAllMocks());

  it('保存キーは、ゲームの保存キーの配下にある', () => {
    expect(NIGHT_KEY).toBe(`${RECORD_KEY}:night`);
  });

  it('残した夜を読み戻せて、消せる', () => {
    expect(nightStorage.load()).toBeUndefined();
    nightStorage.save(NIGHT);
    expect(nightStorage.load()).toEqual(NIGHT);
    nightStorage.clear();
    expect(localStorage.getItem(NIGHT_KEY)).toBeNull();
  });

  it.each([['JSON として読めない', '{"date":'], ['形が違う', '[1]']])('壊れた値（%s）は、ほかの記録に触れずに捨てる', (_name, raw) => {
    localStorage.setItem(RECORD_KEY, '{"seen":[],"highScore":10}');
    localStorage.setItem(NIGHT_KEY, raw);

    expect(nightStorage.load()).toBeUndefined();
    expect(localStorage.getItem(NIGHT_KEY)).toBeNull();
    expect(localStorage.getItem(RECORD_KEY)).toBe('{"seen":[],"highScore":10}');
  });

  it('読めない・書けない・消せない環境でも、止まらない', () => {
    ['getItem', 'setItem', 'removeItem'].forEach((method) =>
      jest.spyOn(Storage.prototype, method as 'getItem').mockImplementation(() => {
        throw new Error('使えない');
      })
    );

    expect(nightStorage.load()).toBeUndefined();
    expect(() => nightStorage.save(NIGHT)).not.toThrow();
    expect(() => nightStorage.clear()).not.toThrow();
  });
});
