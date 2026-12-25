import { PLAY_LOG_KEY, playLogStorage } from './play-log-storage';
import type { PlayLog } from '../application/play-log';

const LOG: PlayLog = {
  id: 'a',
  status: 'caught',
  score: 100,
  turns: [{ step: 1, action: 'up', safeMoves: 5, memorizeMoves: 1, sighted: ['kitsune'] }],
};

describe('playLogStorage（プレイログの保存）', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('保存キーは hyakki-akatsuki:v1 の配下である', () => {
    expect(PLAY_LOG_KEY).toBe('hyakki-akatsuki:v1:play-log');
  });

  it('保存したログを、そのまま読み出せる', () => {
    playLogStorage.save([LOG]);

    expect(playLogStorage.load()).toEqual([LOG]);
  });

  it('まだ保存していなければ、空の一覧を返す', () => {
    expect(playLogStorage.load()).toEqual([]);
  });

  it.each([
    ['JSON として読めない', '{壊れている'],
    ['配列でない', '{"id":"a"}'],
    ['null', 'null'],
  ])('保存されている内容が %s ときは、空の一覧を返す', (_name, raw) => {
    localStorage.setItem(PLAY_LOG_KEY, raw);

    expect(playLogStorage.load()).toEqual([]);
  });

  it('形の合わない要素は捨てる', () => {
    localStorage.setItem(PLAY_LOG_KEY, JSON.stringify([LOG, { id: 1 }, 'x', { ...LOG, turns: 'none' }]));

    expect(playLogStorage.load()).toEqual([LOG]);
  });

  it('保存できない環境でも、例外を投げない', () => {
    const setItem = jest.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('QuotaExceededError');
    });

    expect(() => playLogStorage.save([LOG])).not.toThrow();

    setItem.mockRestore();
  });
});
