import { readProgress, writeProgress } from './progress-storage';
import type { SavedProgress } from './progress-storage';
import { STORAGE_KEY } from './storage-root';

const PROGRESS: SavedProgress = {
  introSeen: true,
  puzzles: {
    oni: { board: ['#.', '.x'], missCount: 1, hitProgress: 0.5 },
    onibi: { board: ['..', '..'], missCount: 0 },
  },
  autoCross: true,
  endingSeen: false,
  talisman: {},
};

const saveRaw = (progress: unknown) => localStorage.setItem(STORAGE_KEY, JSON.stringify({ progress }));

describe('進行の保存', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('何も保存していなければ、最初の状態（導入を見ていない・問題の保存なし）を返す', () => {
    expect(readProgress()).toEqual({ introSeen: false, puzzles: {}, autoCross: true, endingSeen: false, talisman: {} });
  });

  it('保存した進行を読み出せる', () => {
    writeProgress(PROGRESS);

    expect(readProgress()).toEqual(PROGRESS);
  });

  it('保存キー hyakki-yoi:v1 の配下の progress に置く', () => {
    writeProgress(PROGRESS);

    expect(JSON.parse(localStorage.getItem('hyakki-yoi:v1') ?? '{}')).toEqual({ progress: PROGRESS });
  });

  it('同じ保存キーの配下にある判定用のログを消さない', () => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ playLog: { mitate: [] } }));

    writeProgress(PROGRESS);

    expect(JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '{}').playLog).toEqual({ mitate: [] });
  });

  it('保存した内容が JSON として壊れていれば、最初の状態を返す', () => {
    localStorage.setItem(STORAGE_KEY, '{壊れている');

    expect(readProgress()).toEqual({ introSeen: false, puzzles: {}, autoCross: true, endingSeen: false, talisman: {} });
  });

  it.each([
    ['進行がオブジェクトでない', 'x'],
    ['問題の保存がオブジェクトでない', { introSeen: true, puzzles: [] }],
  ])('形の合わない保存（%s）は、問題の保存なしとして扱う', (_, broken) => {
    saveRaw(broken);

    expect(readProgress().puzzles).toEqual({});
  });

  it.each([
    ['盤面が配列でない', { board: '#.', missCount: 0 }],
    ['盤面の行が文字列でない', { board: [1, 2], missCount: 0 }],
    ['外した回数が数でない', { board: ['#.'], missCount: '1' }],
    ['塗り進み具合が数でない', { board: ['#.'], missCount: 0, hitProgress: 'half' }],
  ])('形の合わない問題の保存（%s）は捨て、ほかの問題は残す', (_, broken) => {
    saveRaw({ introSeen: true, puzzles: { oni: broken, onibi: PROGRESS.puzzles.onibi } });

    expect(readProgress().puzzles).toEqual({ onibi: PROGRESS.puzzles.onibi });
  });

  it('導入を見たかどうかが真偽値でなければ、見ていないものとして扱う', () => {
    saveRaw({ introSeen: 'yes', puzzles: {} });

    expect(readProgress().introSeen).toBe(false);
  });

  it('自動×の設定を保存し、読み出せる', () => {
    writeProgress({ introSeen: true, puzzles: {}, autoCross: false, endingSeen: false, talisman: {} });

    expect(readProgress().autoCross).toBe(false);
  });

  it('自動×の設定が無い・真偽値でない保存は、入として扱う', () => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ progress: { introSeen: true, puzzles: {}, autoCross: 'no' } }));

    expect(readProgress().autoCross).toBe(true);
  });

  it('結末を見終えたことを保存し、読み出せる', () => {
    writeProgress({ introSeen: true, puzzles: {}, autoCross: true, endingSeen: true, talisman: {} });

    expect(readProgress().endingSeen).toBe(true);
  });

  it('結末を見たかどうかが無い・真偽値でない保存は、見ていないものとして扱う', () => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ progress: { introSeen: true, puzzles: {}, endingSeen: 1 } }));

    expect(readProgress().endingSeen).toBe(false);
  });

  it('護符の紋の盤面を保存し、読み出せる', () => {
    const talisman = { 'talisman-2026-12-25': { board: ['#.', '.x'], missCount: 0 } };
    writeProgress({ introSeen: true, puzzles: {}, autoCross: true, endingSeen: false, talisman });

    expect(readProgress().talisman).toEqual(talisman);
  });

  it('護符の紋の保存が無い・壊れているときは、空として扱う', () => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ progress: { introSeen: true, puzzles: {}, talisman: { a: 1 } } }));

    expect(readProgress().talisman).toEqual({});
  });

  it('見た幕間と、選んだ自分の控えを保存し、読み出せる', () => {
    const progress: SavedProgress = { ...PROGRESS, seenInterludes: ['yohaku', 'shi'], ownNote: 'added' };
    writeProgress(progress);

    expect(readProgress()).toEqual(progress);
  });

  it('見た幕間と自分の控えは、知らない値を捨てる', () => {
    saveRaw({ ...PROGRESS, seenInterludes: ['yohaku', 'x', 3], ownNote: 'x' });

    expect(readProgress()).toEqual({ ...PROGRESS, seenInterludes: ['yohaku'] });
  });

  it('見立てが開いたことを保存し、読み出せる', () => {
    const puzzles = { oni: { board: ['..', '..'], missCount: 0, mitateOpened: true } };
    writeProgress({ ...PROGRESS, puzzles });

    expect(readProgress().puzzles).toEqual(puzzles);
  });

  it('見立てが開いたかどうかだけがおかしくても、盤面は残す', () => {
    saveRaw({ ...PROGRESS, puzzles: { oni: { board: ['#.', '..'], missCount: 0, mitateOpened: 'x' } } });

    expect(readProgress().puzzles).toEqual({ oni: { board: ['#.', '..'], missCount: 0 } });
  });

  it('外した札・絵の版・写し直しの途中を保存し、読み出せる', () => {
    const recopy = { board: ['#.', '..'], missCount: 1, mitateOpened: true, missedIds: ['kitsune'] };
    const puzzles = { oni: { board: ['##', '..'], missCount: 0, edition: 2, renewed: true, missedIds: ['kitsune'], recopy } };
    writeProgress({ ...PROGRESS, puzzles });

    expect(readProgress().puzzles).toEqual(puzzles);
  });

  it.each([
    ['外した札', { missedIds: 'x' }],
    ['絵の版', { edition: 'x' }],
    ['写し直しの途中', { recopy: { board: 'x', missCount: 0 } }],
  ])('%s だけがおかしくても、写し終えた盤は残す', (_, broken) => {
    saveRaw({ ...PROGRESS, puzzles: { oni: { board: ['##', '..'], missCount: 0, ...broken } } });

    expect(readProgress().puzzles).toEqual({ oni: { board: ['##', '..'], missCount: 0 } });
  });

  it('解く順番の版・写した紋の日付・開いたままの枠・読めた字の数を保存し、読み出せる', () => {
    const puzzles = { oni: { board: ['..', '..'], missCount: 0, keptOpen: true, readCount: 2 } };
    const progress: SavedProgress = { ...PROGRESS, puzzles, solveOrder: 2, crestDates: ['2026-12-26', '2026-12-25'] };
    writeProgress(progress);

    expect(readProgress()).toEqual(progress);
  });

  it('日付として読めない紋・おかしな版は捨て、ほかは残す', () => {
    saveRaw({ ...PROGRESS, solveOrder: 'x', crestDates: ['2026-12-25', 'x', 3, '2027-02-30', '2026-12-25'] });

    expect(readProgress()).toEqual({ ...PROGRESS, crestDates: ['2026-12-25'] });
  });
});
