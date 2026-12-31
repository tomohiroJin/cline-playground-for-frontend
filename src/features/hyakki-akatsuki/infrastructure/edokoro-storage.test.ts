import { EDOKORO_KEY, edokoroStorage } from './edokoro-storage';

describe('edokoroStorage（絵所の場面の印）', () => {
  beforeEach(() => localStorage.clear());
  afterEach(() => jest.restoreAllMocks());

  it('残していなければ undefined、残せばその数を読める', () => {
    expect(edokoroStorage.load()).toBeUndefined();

    edokoroStorage.save(6);

    expect(edokoroStorage.load()).toBe(6);
    expect(localStorage.getItem(EDOKORO_KEY)).toBe('{"told":6}');
  });

  it.each(['こわれた', '{"told":5}', '6'])('壊れた値（%s）は undefined として読む', (raw) => {
    localStorage.setItem(EDOKORO_KEY, raw);

    expect(edokoroStorage.load()).toBeUndefined();
  });

  it('読めない・書けない環境でも、例外を投げない', () => {
    jest.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('禁止');
    });
    jest.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('容量切れ');
    });

    expect(edokoroStorage.load()).toBeUndefined();
    expect(() => edokoroStorage.save(3)).not.toThrow();
  });
});
