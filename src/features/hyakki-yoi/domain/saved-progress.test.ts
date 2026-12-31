import { computeClues } from './clues';
import type { Puzzle } from './puzzles';
import { restoreSession, snapshotSession } from './saved-progress';
import type { SavedPuzzles } from './saved-progress';
import {
  createSession,
  getCurrentBoard,
  getMitate,
  getMitateRemaining,
  getReadCount,
  getSeal,
  guessCurrent,
  hasRecopy,
  isPuzzleSolved,
  isPuzzleUnlocked,
  markCurrentCell,
  selectPuzzle,
  startRecopy,
} from './session';

const definePuzzle = (id: string, rows: ReadonlyArray<string>): Puzzle => {
  const solution = rows.map((row) => [...row].map((cell) => cell === '#'));
  return { id, name: id, hint: '', riddle: '', riddleOrder: '', solution, clues: computeClues(solution) };
};

/** 1問目は上の行の2マス、2問目は左上の1マスを塗ると完成する */
const PUZZLES = [definePuzzle('first', ['##', '..']), definePuzzle('second', ['#.', '..'])];

describe('snapshotSession（保存する形にする）', () => {
  it('問題ごとの盤面を、1行1文字列（# 塗り・x ×・. 無し）で書き出す', () => {
    const session = markCurrentCell(markCurrentCell(createSession(PUZZLES), 0, 0, 'filled'), 1, 1, 'crossed');

    expect(snapshotSession(session).first?.board).toEqual(['#.', '.x']);
  });

  it('見立ての経過（外した回数と札、正解した時点の塗り進み具合）を書き出す', () => {
    const session = guessCurrent(guessCurrent(markCurrentCell(createSession(PUZZLES), 0, 0, 'filled'), 'second'), 'first');

    expect(snapshotSession(session).first).toEqual({ board: ['#.', '..'], missCount: 1, hitProgress: 0.5, mitateOpened: true, missedIds: ['second'] });
  });

  it('まだ正解していない問題には、塗り進み具合の項目を付けない', () => {
    expect(snapshotSession(createSession(PUZZLES)).first).toEqual({ board: ['..', '..'], missCount: 0 });
  });
});

describe('restoreSession（保存から続きにする）', () => {
  const SAVED: SavedPuzzles = {
    first: { board: ['##', '.x'], missCount: 0, hitProgress: 0.5 },
    second: { board: ['.x', '..'], missCount: 2 },
  };

  it('保存が空なら、最初の状態になる', () => {
    expect(restoreSession(PUZZLES, {})).toEqual(createSession(PUZZLES));
  });

  it('途中の盤面を戻す', () => {
    const session = selectPuzzle(restoreSession(PUZZLES, SAVED), 1);

    expect(getCurrentBoard(session)).toEqual([
      ['blank', 'crossed'],
      ['blank', 'blank'],
    ]);
  });

  it('解いた問題は解いたままになり、次の問題が開いている', () => {
    const session = restoreSession(PUZZLES, SAVED);

    expect([isPuzzleSolved(session, 0), isPuzzleUnlocked(session, 1)]).toEqual([true, true]);
  });

  it('朱印を戻す', () => {
    expect(getSeal(restoreSession(PUZZLES, SAVED), 0)).toBe('shu');
  });

  it('見立てで外した回数を戻す', () => {
    expect(getMitate(restoreSession(PUZZLES, SAVED), 1).missCount).toBe(2);
  });

  it('書き出したものを戻すと、同じ盤面と見立ての経過になる', () => {
    const session = guessCurrent(markCurrentCell(createSession(PUZZLES), 0, 0, 'filled'), 'second');

    expect(snapshotSession(restoreSession(PUZZLES, snapshotSession(session)))).toEqual(snapshotSession(session));
  });

  it.each([
    ['行の数が盤面と違う', { board: ['##'], missCount: 0 }],
    ['列の数が盤面と違う', { board: ['###', '...'], missCount: 0 }],
    ['知らない記号がある', { board: ['#?', '..'], missCount: 0 }],
    ['外した回数が負の数', { board: ['#.', '..'], missCount: -1 }],
    ['外した回数が整数でない', { board: ['#.', '..'], missCount: 0.5 }],
    ['塗り進み具合が 0〜1 の外', { board: ['#.', '..'], missCount: 0, hitProgress: 1.5 }],
  ])('壊れた保存（%s）は捨てて、その問題を最初の状態にする', (_, broken) => {
    const session = restoreSession(PUZZLES, { first: broken });

    expect(snapshotSession(session).first).toEqual({ board: ['..', '..'], missCount: 0 });
  });

  it('1問の保存が壊れていても、ほかの問題は戻す', () => {
    const session = restoreSession(PUZZLES, { first: { board: ['?'], missCount: 0 }, second: SAVED.second });

    expect(snapshotSession(session).second).toEqual({ ...SAVED.second, mitateOpened: true });
  });

  it('収録していない問題の保存は無視する', () => {
    expect(restoreSession(PUZZLES, { unknown: { board: ['#'], missCount: 0 } })).toEqual(createSession(PUZZLES));
  });
});

describe('写し直しの途中の保存', () => {
  const FINISHED = { board: ['##', 'xx'], missCount: 0, hitProgress: 0.3 };
  const RECOPY = { board: ['#.', '..'], missCount: 1 };

  it('開き直しても、元の完成と朱印が残り、次の問題は開いたままで、続きから写せる', () => {
    const session = restoreSession(PUZZLES, { first: { ...FINISHED, recopy: RECOPY } });

    expect([
      isPuzzleSolved(session, 0),
      getSeal(session, 0),
      isPuzzleUnlocked(session, 1),
      session.recopying,
      getCurrentBoard(startRecopy(session)),
    ]).toEqual([true, 'kinshu', true, false, [['filled', 'blank'], ['blank', 'blank']]]);
  });

  it('書き出したものを戻すと、同じものになる', () => {
    const saved = snapshotSession(restoreSession(PUZZLES, { first: { ...FINISHED, recopy: RECOPY } }));

    expect(snapshotSession(restoreSession(PUZZLES, saved))).toEqual(saved);
  });

  it('写し直しだけが壊れていれば、写し直しだけを捨てる', () => {
    const session = restoreSession(PUZZLES, { first: { ...FINISHED, recopy: { board: ['?'], missCount: 0 } } });

    expect([isPuzzleSolved(session, 0), hasRecopy(session, 0)]).toEqual([true, false]);
  });
});

describe('restoreSession（解く順番）', () => {
  it('渡した解く順番で始める', () => {
    const session = restoreSession(PUZZLES, {}, ['second', 'first']);

    expect([session.currentIndex, isPuzzleUnlocked(session, 0)]).toEqual([1, false]);
  });
});

describe('見立てが開いたかどうかの保存', () => {
  /** 塗るべきマスは8つ。2マスで開く */
  const EIGHT = [definePuzzle('eight', ['####', '####', '....'])];
  const restore = (saved: SavedPuzzles[string]) => restoreSession(EIGHT, { eight: saved });
  const EMPTY_BOARD = ['....', '....', '....'];

  it('開いたあとに塗りを消した盤面でも、続きで開いている', () => {
    const opened = [0, 1, 0, 1].reduce((session, col) => markCurrentCell(session, 0, col, 'filled'), createSession(EIGHT));
    const saved = snapshotSession(opened);

    expect([saved.eight?.board, getMitateRemaining(restoreSession(EIGHT, saved), 0)]).toEqual([EMPTY_BOARD, 0]);
  });

  it.each([
    ['1マスだけ塗った途中の盤', { board: ['#...', '....', '....'], missCount: 0 }, 1],
    ['境目まで塗った途中の盤', { board: ['##..', '....', '....'], missCount: 0 }, 0],
    ['何も塗らずに当ててある', { board: EMPTY_BOARD, missCount: 0, hitProgress: 0 }, 0],
    ['何も塗らずに外したことがある', { board: EMPTY_BOARD, missCount: 1 }, 0],
  ])('項目の無い前の保存（%s）も読める', (_, saved, remaining) => {
    expect(getMitateRemaining(restore(saved), 0)).toBe(remaining);
  });

  it('何も塗らずに当ててあった前の保存は、写し終えると金朱のまま', () => {
    expect(getSeal(restore({ board: ['####', '####', '....'], missCount: 0, hitProgress: 0 }), 0)).toBe('kinshu');
  });
});

describe('控えの続きの、読めた字の数の保存', () => {
  const RIDDLE: Puzzle = { ...definePuzzle('riddle', ['##', '..']), riddle: 'あいう', riddleOrder: 'いあ' };
  const restore = (readCount?: number) =>
    getReadCount(restoreSession([RIDDLE], { riddle: { board: ['#.', '..'], missCount: 0, ...(readCount === undefined ? {} : { readCount }) } }));

  it('塗りを消した盤でも、読めていた字は読めたままになる', () => {
    const saved = snapshotSession(restoreSession([RIDDLE], { riddle: { board: ['..', '..'], missCount: 0, readCount: 1 } }));

    expect([saved.riddle?.readCount, getReadCount(restoreSession([RIDDLE], saved))]).toEqual([1, 1]);
  });

  it('項目の無い前の保存は、まだ読めていないものとする。多すぎる数・おかしな数は直す', () => {
    expect([restore(), restore(99), restore(-1), restore(0.5)]).toEqual([0, 2, 0, 0]);
  });
});
