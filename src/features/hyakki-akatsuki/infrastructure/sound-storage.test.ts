import { SOUND_KEY, soundStorage } from './sound-storage';

describe('soundStorage（音の入・切）', () => {
  beforeEach(() => localStorage.clear());
  afterEach(() => jest.restoreAllMocks());

  it('選んでいなければ undefined、選べばその値を読める', () => {
    expect(soundStorage.load()).toBeUndefined();

    soundStorage.save(false);

    expect(soundStorage.load()).toBe(false);
    expect(localStorage.getItem(SOUND_KEY)).toBe('{"on":false}');
  });

  it.each(['こわれた', '{"on":1}', 'true'])('壊れた値（%s）は undefined として読む', (raw) => {
    localStorage.setItem(SOUND_KEY, raw);

    expect(soundStorage.load()).toBeUndefined();
  });

  it('読めない・書けない環境でも、例外を投げない', () => {
    jest.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('禁止');
    });
    jest.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('容量切れ');
    });

    expect(soundStorage.load()).toBeUndefined();
    expect(() => soundStorage.save(true)).not.toThrow();
  });
});
