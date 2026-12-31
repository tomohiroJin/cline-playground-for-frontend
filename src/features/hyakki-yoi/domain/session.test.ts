import { computeClues } from './clues';
import type { Puzzle } from './puzzles';
import {
  canRedo,
  canUndo,
  commitCurrentBoard,
  createSession,
  getCurrentBoard,
  countSolved,
  getMitate,
  getMitateRemaining,
  getNextIndex,
  getReadCount,
  getResumeIndex,
  isAllSolved,
  getSeal,
  guessCurrent,
  isPuzzleSolved,
  isPuzzleUnlocked,
  getCurrentMitate,
  getCurrentMitateRemaining,
  getMissedIds,
  hasRecopy,
  isCurrentFinished,
  judgeGuess,
  leaveRecopy,
  markCurrentCell,
  redo,
  selectPuzzle,
  startRecopy,
  undo,
} from './session';
import type { Session } from './session';

const definePuzzle = (id: string, rows: ReadonlyArray<string>): Puzzle => {
  const solution = rows.map((row) => [...row].map((cell) => cell === '#'));
  return { id, name: id, hint: '', riddle: '', riddleOrder: '', solution, clues: computeClues(solution) };
};

/** 1問目は上の行の2マス、2問目は左上の1マスを塗ると完成する */
const PUZZLES = [definePuzzle('first', ['##', '..']), definePuzzle('second', ['#.', '..'])];

const start = (): Session => createSession(PUZZLES);
const paint = (session: Session, row: number, col: number): Session => markCurrentCell(session, row, col, 'filled');
const paintHalf = (session: Session): Session => paint(session, 0, 0);
const solveFirst = (session: Session): Session => paint(paintHalf(session), 0, 1);

describe('createSession', () => {
  it('1問目を選んだ状態で始まる', () => {
    expect(start().currentIndex).toBe(0);
  });

  it('どの問題も解いていない状態で始まる', () => {
    expect(PUZZLES.map((_, index) => isPuzzleSolved(start(), index))).toEqual([false, false]);
  });
});

describe('isPuzzleUnlocked（前の問題を解くと次が開く）', () => {
  it('はじめは1問目だけが開いている', () => {
    expect(PUZZLES.map((_, index) => isPuzzleUnlocked(start(), index))).toEqual([true, false]);
  });

  it('1問目を解くと2問目が開く', () => {
    expect(isPuzzleUnlocked(solveFirst(start()), 1)).toBe(true);
  });

  it('収録していない番号は開いていない', () => {
    expect(isPuzzleUnlocked(start(), 2)).toBe(false);
  });
});

describe('解く順番（収録の並びと別に決められる）', () => {
  /** 収録は first → second、解く順番は second → first */
  const startReversed = (): Session => createSession(PUZZLES, ['second', 'first']);
  const solveSecond = (session: Session): Session => paint(selectPuzzle(session, 1), 0, 0);

  it('はじめは、解く順番の先頭の問題を選び、それだけが開いている', () => {
    const session = startReversed();

    expect([session.currentIndex, ...PUZZLES.map((_, index) => isPuzzleUnlocked(session, index))]).toEqual([1, false, true]);
  });

  it('解く順番で前の問題を解くと、次の問題が開く', () => {
    expect(isPuzzleUnlocked(solveSecond(startReversed()), 0)).toBe(true);
  });

  it('getNextIndex は、解く順番で次の問題の番号を返す。収録していない番号では undefined', () => {
    const session = startReversed();

    expect([getNextIndex(session, 1), getNextIndex(session, 5)]).toEqual([0, undefined]);
  });

  it('getNextIndex は、最後の問題まで解き終えると undefined', () => {
    const session = paint(paint(selectPuzzle(solveSecond(startReversed()), 0), 0, 0), 0, 1);

    expect([isAllSolved(session), getNextIndex(session, 0)]).toEqual([true, undefined]);
  });

  it('順番を渡さなければ、収録の並びが解く順番になる', () => {
    expect([start().currentIndex, getNextIndex(start(), 0)]).toEqual([0, 1]);
  });

  it('順番に無い問題は末尾に回し、収録していない id は無視する', () => {
    const session = createSession(PUZZLES, ['unknown', 'second']);

    expect([session.currentIndex, getNextIndex(session, 1)]).toEqual([1, 0]);
  });
});

describe('markCurrentCell', () => {
  it('選んでいる問題の盤面に印を置く', () => {
    expect(getCurrentBoard(markCurrentCell(start(), 1, 1, 'crossed'))).toEqual([
      ['blank', 'blank'],
      ['blank', 'crossed'],
    ]);
  });

  it('数字のとおりに塗ると、その問題が解けたことになる', () => {
    expect(isPuzzleSolved(solveFirst(start()), 0)).toBe(true);
  });

  it('解き終えた問題の盤面は、もう変わらない', () => {
    const solved = solveFirst(start());

    expect(markCurrentCell(solved, 1, 1, 'filled')).toEqual(solved);
  });
});

describe('commitCurrentBoard（一筆の結果を盤面にする）', () => {
  it('渡した盤面を、選んでいる問題の盤面にする', () => {
    const board = [
      ['crossed', 'crossed'],
      ['blank', 'blank'],
    ] as const;

    expect(getCurrentBoard(commitCurrentBoard(start(), board))).toEqual(board);
  });

  it('盤面が変わっていなければ、元に戻す履歴を増やさない', () => {
    const session = start();

    expect(canUndo(commitCurrentBoard(session, getCurrentBoard(session)))).toBe(false);
  });
});

describe('undo／redo（元に戻す／やり直し）', () => {
  it('はじめは元に戻せず、やり直しもできない', () => {
    expect([canUndo(start()), canRedo(start())]).toEqual([false, false]);
  });

  it('元に戻すと、直前の印を置く前の盤面になる', () => {
    const session = paint(paintHalf(start()), 1, 1);

    expect(getCurrentBoard(undo(session))).toEqual(getCurrentBoard(paintHalf(start())));
  });

  it('何度でもさかのぼって、最初の盤面まで戻せる', () => {
    const session = paint(paint(paintHalf(start()), 1, 0), 1, 1);

    expect(getCurrentBoard(undo(undo(undo(session))))).toEqual(getCurrentBoard(start()));
  });

  it('やり直すと、元に戻す前の盤面になる', () => {
    const session = paint(paintHalf(start()), 1, 1);

    expect(getCurrentBoard(redo(undo(session)))).toEqual(getCurrentBoard(session));
  });

  it('元に戻したあとに新しい印を置くと、やり直しはできなくなる', () => {
    const session = paint(undo(paintHalf(start())), 1, 1);

    expect(canRedo(session)).toBe(false);
  });

  it('戻せる履歴が無いときに元に戻しても、何も変わらない', () => {
    expect(undo(start())).toEqual(start());
  });

  it('解き終えた問題は、元に戻せない', () => {
    expect(canUndo(solveFirst(start()))).toBe(false);
  });

  it('履歴は問題ごとに持つ', () => {
    const second = paint(selectPuzzle(solveFirst(start()), 1), 1, 1);

    expect(getCurrentBoard(undo(second))).toEqual([
      ['blank', 'blank'],
      ['blank', 'blank'],
    ]);
  });
});

describe('judgeGuess（見立ての判定）', () => {
  it('選んだ妖怪が問題の答えなら正解とし、その時点の塗り進み具合を添える', () => {
    expect(judgeGuess(paintHalf(start()), 'first')).toEqual({
      puzzleId: 'first',
      guessedId: 'first',
      correct: true,
      progress: 0.5,
    });
  });

  it('選んだ妖怪が違えば外れとする', () => {
    expect(judgeGuess(paintHalf(start()), 'second')?.correct).toBe(false);
  });

  it('すでに正解した問題では、見立てを受け付けない', () => {
    expect(judgeGuess(guessCurrent(paintHalf(start()), 'first'), 'first')).toBeUndefined();
  });

  it('写し終えた問題では、見立てを受け付けない', () => {
    expect(judgeGuess(solveFirst(start()), 'first')).toBeUndefined();
  });
});

describe('guessCurrent（見立て）', () => {
  it('正解すると、その時点の塗り進み具合を覚える', () => {
    expect(getMitate(guessCurrent(paintHalf(start()), 'first'), 0)).toEqual({ missCount: 0, hitProgress: 0.5 });
  });

  it('外すと、外した回数を数える', () => {
    expect(getMitate(guessCurrent(paintHalf(start()), 'second'), 0)).toEqual({ missCount: 1, hitProgress: undefined });
  });

  it('外しても罰はなく、盤面はそのままで、続けて見立てられる', () => {
    const session = guessCurrent(guessCurrent(paintHalf(start()), 'second'), 'first');

    expect([getCurrentBoard(session), getMitate(session, 0).hitProgress]).toEqual([
      getCurrentBoard(paintHalf(start())),
      0.5,
    ]);
  });

  it('正解したあとの見立ては、記録を変えない', () => {
    const hit = guessCurrent(paintHalf(start()), 'first');

    expect(guessCurrent(hit, 'second')).toEqual(hit);
  });
});

describe('getSeal（朱印）', () => {
  it('写し終えるまでは、朱印は決まらない', () => {
    expect(getSeal(guessCurrent(paintHalf(start()), 'first'), 0)).toBeUndefined();
  });

  it('半分より前に見立てに正解して写し終えると、金朱になる', () => {
    const four = createSession([definePuzzle('four', ['##', '##'])]);
    const guessed = guessCurrent(paint(four, 0, 0), 'four');

    expect(getSeal(paint(paint(paint(guessed, 0, 1), 1, 0), 1, 1), 0)).toBe('kinshu');
  });

  it('半分まで塗ってから見立てに正解して写し終えると、朱になる', () => {
    expect(getSeal(paint(guessCurrent(paintHalf(start()), 'first'), 0, 1), 0)).toBe('shu');
  });

  it('一度外してから正解して写し終えると、墨になる', () => {
    expect(getSeal(paint(guessCurrent(guessCurrent(paintHalf(start()), 'second'), 'first'), 0, 1), 0)).toBe('sumi');
  });

  it('見立てないまま写し終えると、墨になる', () => {
    expect(getSeal(solveFirst(start()), 0)).toBe('sumi');
  });
});

describe('selectPuzzle', () => {
  it('開いている問題へ移る', () => {
    expect(selectPuzzle(solveFirst(start()), 1).currentIndex).toBe(1);
  });

  it('まだ開いていない問題へは移らない', () => {
    expect(selectPuzzle(start(), 1).currentIndex).toBe(0);
  });

  it('別の問題へ移っても、置いた印は残る', () => {
    const marked = paint(selectPuzzle(solveFirst(start()), 1), 1, 1);

    const returned = selectPuzzle(selectPuzzle(marked, 0), 1);

    expect(getCurrentBoard(returned)).toEqual([
      ['blank', 'blank'],
      ['blank', 'filled'],
    ]);
  });
});

describe('isAllSolved（すべて解いたか）', () => {
  it('はじめは false', () => {
    expect(isAllSolved(start())).toBe(false);
  });

  it('一部だけ解いても false', () => {
    expect(isAllSolved(solveFirst(start()))).toBe(false);
  });

  it('すべて解くと true', () => {
    expect(isAllSolved(paint(selectPuzzle(solveFirst(start()), 1), 0, 0))).toBe(true);
  });

  it('問題が1つも無ければ false', () => {
    expect(isAllSolved(createSession([]))).toBe(false);
  });
});

describe('解く順番を変える前の保存から続けたとき', () => {
  const THREE = [
    definePuzzle('a', ['#.', '..']),
    definePuzzle('b', ['#.', '..']),
    definePuzzle('c', ['#.', '..']),
  ];
  /** 解く順番は a → b → c。index 番の問題の左上を塗って解く（開いていなくても、保存から戻した形にする） */
  const withBoard = (session: Session, index: number, rows: ReadonlyArray<string>): Session => ({
    ...session,
    entries: session.entries.map((entry, position) =>
      position === index
        ? { ...entry, board: rows.map((row) => [...row].map((cell) => (cell === '#' ? 'filled' : cell === 'x' ? 'crossed' : 'blank'))) }
        : entry,
    ),
  });
  const startThree = (): Session => createSession(THREE);

  it('解いてある問題は、解く順番で前の問題を解いていなくても開いている（写した絵を見返せる）', () => {
    const session = withBoard(startThree(), 2, ['#.', '..']);

    expect([isPuzzleSolved(session, 2), isPuzzleUnlocked(session, 2), isPuzzleUnlocked(session, 1)]).toEqual([true, true, false]);
  });

  it('手を付けた問題（印を1つでも置いた問題）は、前の問題を解いていなくても開いている', () => {
    const session = withBoard(startThree(), 2, ['.x', '..']);

    expect([isPuzzleSolved(session, 2), isPuzzleUnlocked(session, 2)]).toEqual([false, true]);
  });

  it('見立てだけをした問題も、開いている', () => {
    const base = startThree();
    const session: Session = {
      ...base,
      entries: base.entries.map((entry, index) => (index === 2 ? { ...entry, mitate: { missCount: 1, hitProgress: undefined } } : entry)),
    };

    expect(isPuzzleUnlocked(session, 2)).toBe(true);
  });

  it('手を付けていない問題は、これまでどおり、前の問題を解くまで開かない', () => {
    expect(THREE.map((_, index) => isPuzzleUnlocked(startThree(), index))).toEqual([true, false, false]);
  });

  it('「次の問題へ」は、すでに解いてある問題を飛ばす', () => {
    const session = paint(withBoard(startThree(), 1, ['#.', '..']), 0, 0);

    expect(getNextIndex(session, 0)).toBe(2);
  });

  it('「次の問題へ」は、後ろに残りが無ければ、前に残っている問題へ戻る', () => {
    const session = withBoard(withBoard(startThree(), 1, ['#.', '..']), 2, ['#.', '..']);

    expect(getNextIndex(session, 2)).toBe(0);
  });

  it('すべて解いていれば、「次の問題へ」は無い', () => {
    const session = withBoard(withBoard(withBoard(startThree(), 0, ['#.', '..']), 1, ['#.', '..']), 2, ['#.', '..']);

    expect([isAllSolved(session), getNextIndex(session, 1)]).toEqual([true, undefined]);
  });
});

describe('getResumeIndex（絵巻で続きになる問題）', () => {
  it('選んでいる問題がまだ途中なら、その問題', () => {
    expect(getResumeIndex(paintHalf(start()))).toBe(0);
  });

  it('選んでいる問題を解き終えていれば、次に解く問題', () => {
    expect(getResumeIndex(solveFirst(start()))).toBe(1);
  });

  it('すべて解いていれば、無い', () => {
    const session = paint(selectPuzzle(solveFirst(start()), 1), 0, 0);

    expect(getResumeIndex(session)).toBeUndefined();
  });
});

describe('見立てが開く条件', () => {
  /** 塗るべきマスは8つ。2マスで開く */
  const EIGHT = [definePuzzle('eight', ['####', '####', '....'])];
  const startEight = (): Session => createSession(EIGHT);

  it('はじめは閉じていて、あと何マスで開くかが分かる', () => {
    expect(getMitateRemaining(startEight(), 0)).toBe(2);
  });

  it('閉じているあいだは、見立てても何も起きない（外した回数も増えない）', () => {
    const session = paint(startEight(), 0, 0);

    expect([judgeGuess(session, 'eight'), guessCurrent(session, 'other')]).toEqual([undefined, session]);
  });

  it('答えと違うマスに塗っても、数が届けば開く', () => {
    const session = paint(paint(startEight(), 2, 0), 2, 1);

    expect([getMitateRemaining(session, 0), judgeGuess(session, 'eight')?.correct]).toEqual([0, true]);
  });

  it('一度開いたら、塗りを消しても、元に戻しても閉じない', () => {
    const opened = paint(paint(startEight(), 0, 0), 0, 1);

    expect([
      getMitateRemaining(paint(paint(opened, 0, 0), 0, 1), 0),
      getMitateRemaining(undo(undo(opened)), 0),
      judgeGuess(undo(undo(opened)), 'eight')?.correct,
    ]).toEqual([0, 0, true]);
  });
});

describe('countSolved（写し終えた数）', () => {
  it('解いた問題の数を数える', () => {
    expect([countSolved(start()), countSolved(paintHalf(start())), countSolved(solveFirst(start()))]).toEqual([0, 0, 1]);
  });
});

describe('見立ての札（候補の中からだけ選べる）', () => {
  const withCards = [{ ...definePuzzle('first', ['##', '..']), candidates: ['third', 'first', 'second'] }];
  const opened = (): Session => paintHalf(createSession(withCards));

  it('外した札は覚えておき、もう一度は受け付けない', () => {
    const missed = guessCurrent(opened(), 'second');
    const again = guessCurrent(missed, 'second');

    expect([getMissedIds(missed), judgeGuess(missed, 'second'), getMitate(again, 0).missCount]).toEqual([['second'], undefined, 1]);
  });

  it('札に無い妖怪は受け付けない', () => {
    expect(judgeGuess(opened(), 'fourth')).toBeUndefined();
  });

  it('外したあとも、残りの札で当てられる', () => {
    expect(getMitate(guessCurrent(guessCurrent(opened(), 'second'), 'first'), 0)).toEqual({ missCount: 1, hitProgress: 0.5 });
  });
});

describe('もう一度写す', () => {
  /** 半分塗ってあるところから、残りを塗って写し終える */
  const finish = (session: Session): Session => paint(session, 0, 1);
  /** 1問目を、半分塗ったところで当てて写し終えた（朱） */
  const finishedWithShu = (): Session => finish(guessCurrent(paintHalf(start()), 'first'));
  /** 1問目を、外して写し終えた（墨） */
  const finishedWithSumi = (): Session => finish(guessCurrent(paintHalf(start()), 'second'));

  it('白紙の盤から始まり、見立てもはじめからになる', () => {
    const session = startRecopy(finishedWithShu());

    expect([
      isCurrentFinished(session),
      getCurrentBoard(session).flat().every((mark) => mark === 'blank'),
      getCurrentMitate(session),
      getCurrentMitateRemaining(session),
    ]).toEqual([false, true, { missCount: 0, hitProgress: undefined }, 1]);
  });

  it('途中でも、元の完成と朱印は残り、次の問題は開いたままで、写した数も変わらない', () => {
    const session = guessCurrent(paintHalf(startRecopy(finishedWithShu())), 'second');

    expect([isPuzzleSolved(session, 0), getSeal(session, 0), isPuzzleUnlocked(session, 1), countSolved(session)]).toEqual([
      true,
      'shu',
      true,
      1,
    ]);
  });

  it('写し終えると、良くなった朱印に替わる', () => {
    const session = finish(guessCurrent(paintHalf(startRecopy(finishedWithSumi())), 'first'));

    expect([isCurrentFinished(session), getSeal(session, 0), hasRecopy(session, 0)]).toEqual([true, 'shu', false]);
  });

  it('写し終えても、悪くなった朱印には替わらない', () => {
    const session = finish(guessCurrent(paintHalf(startRecopy(finishedWithShu())), 'second'));

    expect([isCurrentFinished(session), getSeal(session, 0)]).toEqual([true, 'shu']);
  });

  it('離れると元の絵に戻り、もう一度始めると続きから写せる', () => {
    const left = leaveRecopy(paintHalf(startRecopy(finishedWithShu())));

    expect([isCurrentFinished(left), hasRecopy(left, 0), getCurrentBoard(startRecopy(left))[0]?.[0]]).toEqual([true, true, 'filled']);
  });

  it('ほかの問題へ移ると、写し直しから離れる', () => {
    const session = selectPuzzle(paintHalf(startRecopy(finishedWithShu())), 1);

    expect([session.recopying, getCurrentBoard(session).flat().every((mark) => mark === 'blank')]).toEqual([false, true]);
  });

  it('元に戻す・やり直しは、写し直しの盤に働く', () => {
    const undone = undo(paintHalf(startRecopy(finishedWithShu())));

    expect([getCurrentBoard(undone)[0]?.[0], getCurrentBoard(redo(undone))[0]?.[0], canUndo(undone)]).toEqual(['blank', 'filled', false]);
  });

  it('まだ写し終えていない問題では、何も変わらない', () => {
    const session = paintHalf(start());

    expect(startRecopy(session)).toBe(session);
  });
});

describe('控えの続きが、写している途中で読めるようになる', () => {
  /** 塗るべきマスは16。続きは5字で、途中で読めるのは4字 */
  const RIDDLE: Puzzle = { ...definePuzzle('riddle', ['####', '####', '####', '####']), riddle: 'あいうえお', riddleOrder: 'えあいう' };
  const begin = (): Session => createSession([RIDDLE]);
  const fillRow = (session: Session, row: number): Session => [0, 1, 2, 3].reduce((current, col) => paint(current, row, col), session);
  const half = (): Session => fillRow(fillRow(begin(), 0), 1);

  it('塗りがちょうど50%までは、行がそろっても現れない', () => {
    expect(getReadCount(half())).toBe(0);
  });

  it('50%を超えてから、行か列がそろうと1字現れる。塗っただけでは現れない', () => {
    const threeCells = [0, 1, 2].reduce((session, col) => paint(session, 2, col), half());

    expect([getReadCount(threeCells), getReadCount(paint(threeCells, 2, 3))]).toEqual([0, 1]);
  });

  it('消してそろわなくなっても、減らない。同じ行をそろえ直しても、増えない', () => {
    const read = fillRow(half(), 2);
    const erased = paint(read, 2, 3);

    expect([getReadCount(erased), getReadCount(paint(erased, 2, 3)), getReadCount(undo(read))]).toEqual([1, 1, 1]);
  });

  it('列がそろっても現れ、どれだけそろっても、最後の1字は写し終えるまで残る', () => {
    const almost = [0, 1, 2].reduce((session, col) => paint(session, 3, col), fillRow(half(), 2));

    expect([getReadCount(almost), isCurrentFinished(almost)]).toEqual([4, false]);
  });

  it('写し直しの盤では、はじめから数え直す', () => {
    const finished = fillRow(fillRow(half(), 2), 3);

    expect(getReadCount(startRecopy(finished))).toBe(0);
  });
});
