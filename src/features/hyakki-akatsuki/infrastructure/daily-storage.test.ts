import { DAILY_KEY, dailyStorage } from './daily-storage';
import { RECORD_KEY } from './record-storage';

describe('daily-storage（日替わりの記録の保存）', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('保存キーは、ゲームの保存キー hyakki-akatsuki:v1 の配下にある', () => {
    expect(DAILY_KEY).toBe('hyakki-akatsuki:v1:daily');
    expect(DAILY_KEY.startsWith(`${RECORD_KEY}:`)).toBe(true);
  });

  it('何も保存していなければ、空の記録を返す', () => {
    expect(dailyStorage.load()).toEqual({});
  });

  it('保存した記録を読み戻せる', () => {
    dailyStorage.save({ '2026-12-25': { score: 410, result: 'survived' } });

    expect(dailyStorage.load()).toEqual({ '2026-12-25': { score: 410, result: 'survived' } });
  });

  it.each([
    ['JSON として読めない', '{"2026-12-25":'],
    ['形が違う', JSON.stringify(['2026-12-25'])],
    ['日付でないキーがある', JSON.stringify({ あした: { score: 1, result: 'caught' } })],
    ['得点が数でない', JSON.stringify({ '2026-12-25': { score: '410', result: 'survived' } })],
  ])('壊れた値（%s）は捨てて、空の記録に戻す', (_name, raw) => {
    localStorage.setItem(DAILY_KEY, raw);

    expect(dailyStorage.load()).toEqual({});
    expect(localStorage.getItem(DAILY_KEY)).toBeNull();
  });

  it('壊れた値を捨てても、図鑑と記録は消さない', () => {
    localStorage.setItem(DAILY_KEY, 'こわれた');
    localStorage.setItem(RECORD_KEY, '{"seen":[],"highScore":1}');

    dailyStorage.load();

    expect(localStorage.getItem(RECORD_KEY)).toBe('{"seen":[],"highScore":1}');
  });

  it('読めない環境では、空の記録を返す', () => {
    jest.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('読めない');
    });

    expect(dailyStorage.load()).toEqual({});
  });

  it('書けない環境でも、例外を投げない', () => {
    jest.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('書けない');
    });

    expect(() => dailyStorage.save({ '2026-12-25': { score: 1, result: 'caught' } })).not.toThrow();
  });
});
