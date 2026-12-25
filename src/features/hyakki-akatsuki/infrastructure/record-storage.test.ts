import { RECORD_KEY, recordStorage } from './record-storage';
import { PLAY_LOG_KEY } from './play-log-storage';
import { INITIAL_RECORD } from '../application/record';

describe('record-storage（図鑑と記録の保存）', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('保存キーは hyakki-akatsuki:v1 で、判定用のログはその配下にある', () => {
    expect(RECORD_KEY).toBe('hyakki-akatsuki:v1');
    expect(PLAY_LOG_KEY.startsWith(`${RECORD_KEY}:`)).toBe(true);
  });

  it('何も保存していなければ、初期状態を返す', () => {
    expect(recordStorage.load()).toEqual(INITIAL_RECORD);
  });

  it('保存した記録を読み戻せる', () => {
    recordStorage.save({ seen: ['oni', 'kasa'], highScore: 410 });

    expect(recordStorage.load()).toEqual({ seen: ['oni', 'kasa'], highScore: 410 });
    expect(JSON.parse(localStorage.getItem(RECORD_KEY) ?? '')).toEqual({ seen: ['oni', 'kasa'], highScore: 410 });
  });

  it.each([
    ['JSON として読めない', '{seen:'],
    ['形が違う', JSON.stringify({ seen: 'oni', highScore: 1 })],
    ['名簿にない妖怪がいる', JSON.stringify({ seen: ['kappa'], highScore: 1 })],
    ['得点が数でない', JSON.stringify({ seen: [], highScore: 'たくさん' })],
  ])('壊れた値（%s）は捨てて、初期状態に戻す', (_name, raw) => {
    localStorage.setItem(RECORD_KEY, raw);

    expect(recordStorage.load()).toEqual(INITIAL_RECORD);
    expect(localStorage.getItem(RECORD_KEY)).toBeNull();
  });

  it('壊れた値を捨てても、判定用のログは消さない', () => {
    localStorage.setItem(RECORD_KEY, '壊れた値');
    localStorage.setItem(PLAY_LOG_KEY, '[]');

    recordStorage.load();

    expect(localStorage.getItem(PLAY_LOG_KEY)).toBe('[]');
  });

  it('読めない環境では、初期状態を返す', () => {
    jest.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('読めない');
    });

    expect(recordStorage.load()).toEqual(INITIAL_RECORD);
  });

  it('書けない環境でも、例外を投げない', () => {
    jest.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('書けない');
    });

    expect(() => recordStorage.save({ seen: [], highScore: 1 })).not.toThrow();
  });
});
