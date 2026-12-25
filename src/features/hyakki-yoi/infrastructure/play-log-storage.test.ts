import { appendMitateLog, readMitateLog } from './play-log-storage';
import { STORAGE_KEY } from './storage-root';
import type { MitateLogEntry } from './play-log-storage';

const ENTRY: MitateLogEntry = {
  puzzleId: 'oni',
  guessedId: 'oni',
  correct: true,
  progress: 0.42,
  at: '2026-12-25T09:00:00.000Z',
};

describe('プレイログの保存', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('保存キーは hyakki-yoi:v1', () => {
    expect(STORAGE_KEY).toBe('hyakki-yoi:v1');
  });

  it('何も保存していなければ、空のログを返す', () => {
    expect(readMitateLog()).toEqual([]);
  });

  it('見立ての記録を追記して、読み出せる', () => {
    appendMitateLog(ENTRY);

    expect(readMitateLog()).toEqual([ENTRY]);
  });

  it('追記した順に並ぶ', () => {
    appendMitateLog(ENTRY);
    appendMitateLog({ ...ENTRY, puzzleId: 'onibi', correct: false });

    expect(readMitateLog().map((entry) => entry.puzzleId)).toEqual(['oni', 'onibi']);
  });

  it('保存キーの配下の playLog.mitate に置く', () => {
    appendMitateLog(ENTRY);

    expect(JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '{}')).toEqual({ playLog: { mitate: [ENTRY] } });
  });

  it('同じ保存キーの配下にある、ほかの項目を消さない', () => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ progress: { solved: ['oni'] } }));

    appendMitateLog(ENTRY);

    expect(JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '{}').progress).toEqual({ solved: ['oni'] });
  });

  it('保存した内容が JSON として壊れていれば、空のログとして扱う', () => {
    localStorage.setItem(STORAGE_KEY, '{壊れている');

    expect(readMitateLog()).toEqual([]);
  });

  it('保存に失敗しても、例外を外へ出さない', () => {
    const fullStorage: Storage = {
      ...localStorage,
      getItem: () => null,
      setItem: () => {
        throw new Error('QuotaExceededError');
      },
    };

    expect(() => appendMitateLog(ENTRY, fullStorage)).not.toThrow();
  });

  it('形の合わない記録は読み飛ばす', () => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ playLog: { mitate: [ENTRY, { puzzleId: 1 }, 'x'] } }));

    expect(readMitateLog()).toEqual([ENTRY]);
  });
});
