import { computeClues } from '../domain/clues';
import type { Puzzle } from '../domain/puzzles';
import { getMitate, hasRecopy, isPuzzleSolved } from '../domain/session';
import { createGameState, getVisibleBoard, reduceGame } from './game-reducer';
import type { GameAction, GameState } from './game-reducer';

const definePuzzle = (id: string, rows: ReadonlyArray<string>): Puzzle => {
  const solution = rows.map((row) => [...row].map((cell) => cell === '#'));
  return { id, name: id, hint: '', riddle: '', riddleOrder: '', solution, clues: computeClues(solution) };
};

/** 1問目は上の行の3マス、2問目は左上の1マスを塗ると完成する */
const PUZZLES = [definePuzzle('first', ['###', '...']), definePuzzle('second', ['#..', '...'])];

/** 自動×を切って始める。小さな盤面ではすぐ行・列が完成するので、自動×は専用の describe で確かめる */
const startWithoutAutoCross = (): GameState => createGameState(PUZZLES, { introSeen: false, puzzles: {}, autoCross: false });

const play = (actions: ReadonlyArray<GameAction>, from: GameState = startWithoutAutoCross()): GameState =>
  actions.reduce(reduceGame, from);

const toText = (state: GameState): ReadonlyArray<string> =>
  getVisibleBoard(state).map((cells) =>
    cells.map((mark) => ({ filled: '#', crossed: 'x', blank: '.' })[mark]).join(''),
  );

const STROKE_ACROSS: ReadonlyArray<GameAction> = [
  { type: 'strokeStarted', row: 0, col: 0, tool: 'filled' },
  { type: 'strokeMoved', row: 0, col: 2 },
];

describe('createGameState（始めかた）', () => {
  it('保存が無ければ、導入の画面から始まる', () => {
    expect(createGameState(PUZZLES).screen).toBe('intro');
  });

  it('導入を見終えた保存があれば、絵巻の画面から始まる', () => {
    expect(createGameState(PUZZLES, { introSeen: true, puzzles: {} }).screen).toBe('scroll');
  });

  it('保存してあった盤面から続きになる', () => {
    const state = createGameState(PUZZLES, { introSeen: true, puzzles: { first: { board: ['#x.', '...'], missCount: 0 } } });

    expect(toText(state)).toEqual(['#x.', '...']);
  });
});

describe('reduceGame の画面の移り変わり', () => {
  it('導入を閉じると、絵巻の画面へ移り、導入を見終えたことを覚える', () => {
    const state = play([{ type: 'introClosed' }]);

    expect([state.screen, state.introSeen]).toEqual(['scroll', true]);
  });

  it('絵巻で開いている枠を選ぶと、その問題の画面へ移る', () => {
    const state = play([{ type: 'introClosed' }, { type: 'puzzleSelected', index: 0 }]);

    expect([state.screen, state.session.currentIndex]).toEqual(['puzzle', 0]);
  });

  it('まだ開いていない問題を選んでも、画面は変わらない', () => {
    const state = play([{ type: 'introClosed' }, { type: 'puzzleSelected', index: 1 }]);

    expect(state.screen).toBe('scroll');
  });

  it('問題の画面から絵巻へ戻れる', () => {
    const state = play([{ type: 'introClosed' }, { type: 'puzzleSelected', index: 0 }, { type: 'scrollOpened' }]);

    expect(state.screen).toBe('scroll');
  });

  it('絵巻へ戻っても、置いた印は残る', () => {
    const state = play([
      { type: 'puzzleSelected', index: 0 },
      { type: 'cellMarked', row: 0, col: 0, mark: 'filled' },
      { type: 'scrollOpened' },
      { type: 'puzzleSelected', index: 0 },
    ]);

    expect(toText(state)).toEqual(['#..', '...']);
  });
});

describe('reduceGame のなぞり入力', () => {
  it('なぞっている間は、一筆の途中の盤面を見せる', () => {
    expect(toText(play(STROKE_ACROSS))).toEqual(['###', '...']);
  });

  it('なぞっている間は、まだ盤面を確定しない（完成にしない）', () => {
    expect(isPuzzleSolved(play(STROKE_ACROSS).session, 0)).toBe(false);
  });

  it('指を離すと、一筆を盤面に確定する', () => {
    expect(isPuzzleSolved(play([...STROKE_ACROSS, { type: 'strokeEnded' }]).session, 0)).toBe(true);
  });

  it('一筆は、元に戻す1回ぶんになる', () => {
    const state = play([
      { type: 'cellMarked', row: 1, col: 0, mark: 'crossed' },
      { type: 'strokeStarted', row: 1, col: 1, tool: 'filled' },
      { type: 'strokeMoved', row: 1, col: 2 },
      { type: 'strokeEnded' },
      { type: 'undone' },
    ]);

    expect(toText(state)).toEqual(['...', 'x..']);
  });

  it('前の一筆を離す前に次の一筆が始まったら、前の一筆を確定してから始める', () => {
    const state = play([
      { type: 'strokeStarted', row: 1, col: 0, tool: 'filled' },
      { type: 'strokeStarted', row: 1, col: 2, tool: 'crossed' },
      { type: 'strokeEnded' },
    ]);

    expect(toText(state)).toEqual(['...', '#.x']);
  });

  it('始まっていない一筆を動かしても、何も変わらない', () => {
    expect(toText(play([{ type: 'strokeMoved', row: 0, col: 2 }]))).toEqual(['...', '...']);
  });

  it('写し終えた問題では、一筆を始めない', () => {
    const solved = play([...STROKE_ACROSS, { type: 'strokeEnded' }]);

    expect(toText(play([{ type: 'strokeStarted', row: 1, col: 0, tool: 'filled' }], solved))).toEqual(['###', '...']);
  });
});

describe('reduceGame の元に戻す／やり直し', () => {
  it('元に戻すと直前の印が消え、やり直すと戻る', () => {
    const marked = play([{ type: 'cellMarked', row: 0, col: 0, mark: 'filled' }]);

    expect([toText(play([{ type: 'undone' }], marked)), toText(play([{ type: 'undone' }, { type: 'redone' }], marked))]).toEqual([
      ['...', '...'],
      ['#..', '...'],
    ]);
  });
});

describe('reduceGame の「矛盾を見る」', () => {
  const CONTRADICTED: ReadonlyArray<GameAction> = [
    { type: 'cellMarked', row: 0, col: 1, mark: 'crossed' },
    { type: 'contradictionsChecked' },
  ];

  it('押した時点の盤面で、数字と両立しない行・列を覚える', () => {
    expect(play(CONTRADICTED).check).toEqual({ checked: true, contradictions: { rows: [0], cols: [] } });
  });

  it.each([
    ['印を置く', { type: 'cellMarked', row: 1, col: 1, mark: 'filled' }],
    ['一筆を始める', { type: 'strokeStarted', row: 1, col: 1, tool: 'filled' }],
    ['元に戻す', { type: 'undone' }],
    ['問題を移る', { type: 'puzzleSelected', index: 0 }],
  ] as const)('%sと、矛盾の表示を消す', (_, action) => {
    expect(play([action], play(CONTRADICTED)).check.checked).toBe(false);
  });
});

describe('reduceGame の見立て', () => {
  /** 1マス塗ると、見立てが開く（塗るべきマスは3つ） */
  const OPEN_MITATE: GameAction = { type: 'cellMarked', row: 0, col: 0, mark: 'filled' };

  it('見立てが開く前は、何も起きない', () => {
    const state = play([{ type: 'guessed', yokaiId: 'second' }]);

    expect([state.lastGuess, getMitate(state.session, 0).missCount]).toEqual([undefined, 0]);
  });

  it('正解すると、当たりとして覚える', () => {
    expect(play([OPEN_MITATE, { type: 'guessed', yokaiId: 'first' }]).lastGuess).toBe('hit');
  });

  it('外すと、外れとして覚える', () => {
    expect(play([OPEN_MITATE, { type: 'guessed', yokaiId: 'second' }]).lastGuess).toBe('miss');
  });

  it('見立ての経過を進行に記録する', () => {
    expect(getMitate(play([OPEN_MITATE, { type: 'guessed', yokaiId: 'second' }]).session, 0).missCount).toBe(1);
  });

  it('受け付けない見立て（正解したあと）は、直前の結果を変えない', () => {
    const state = play([
      OPEN_MITATE,
      { type: 'guessed', yokaiId: 'first' },
      { type: 'guessed', yokaiId: 'second' },
    ]);

    expect(state.lastGuess).toBe('hit');
  });

  it('問題を移ると、直前の見立ての結果を消す', () => {
    const state = play([
      OPEN_MITATE,
      { type: 'guessed', yokaiId: 'first' },
      { type: 'cellMarked', row: 0, col: 1, mark: 'filled' },
      { type: 'cellMarked', row: 0, col: 2, mark: 'filled' },
      { type: 'puzzleSelected', index: 1 },
    ]);

    expect(state.lastGuess).toBeUndefined();
  });
});

describe('reduceGame の十字カーソル', () => {
  it('左上のマスを選んだ状態で始まる', () => {
    expect(createGameState(PUZZLES).cursor).toEqual({ row: 0, col: 0 });
  });

  it('カーソルを動かすと、その位置を覚える', () => {
    expect(play([{ type: 'cursorMoved', row: 1, col: 2 }]).cursor).toEqual({ row: 1, col: 2 });
  });

  it('盤面の外へは動かさない', () => {
    expect(play([{ type: 'cursorMoved', row: 5, col: -1 }]).cursor).toEqual({ row: 0, col: 0 });
  });

  it('なぞり入力は、指のあるマスを選ぶ', () => {
    expect(play(STROKE_ACROSS).cursor).toEqual({ row: 0, col: 2 });
  });

  it('印を置いたマスを選ぶ', () => {
    expect(play([{ type: 'cellMarked', row: 1, col: 1, mark: 'crossed' }]).cursor).toEqual({ row: 1, col: 1 });
  });

  it('問題を移ると、左上のマスに戻す', () => {
    const state = play([
      ...STROKE_ACROSS,
      { type: 'strokeEnded' },
      { type: 'puzzleSelected', index: 1 },
    ]);

    expect(state.cursor).toEqual({ row: 0, col: 0 });
  });
});

describe('reduceGame の自動×（完成した行・列）', () => {
  /** 上の行の2マスと、左の列の2マスを塗ると完成する */
  const CORNER = [definePuzzle('corner', ['##.', '#..', '...'])];
  const start = (autoCross?: boolean): GameState =>
    createGameState(CORNER, { introSeen: true, puzzles: {}, autoCross });
  const FILL_TOP_ROW: ReadonlyArray<GameAction> = [
    { type: 'cellMarked', row: 0, col: 0, mark: 'filled' },
    { type: 'cellMarked', row: 0, col: 1, mark: 'filled' },
  ];

  it('設定は、はじめは入になっている', () => {
    expect(createGameState(CORNER).autoCross).toBe(true);
  });

  it('保存してあった設定で始める', () => {
    expect(start(false).autoCross).toBe(false);
  });

  it('印を置いて行・列が完成すると、残りのマスに×を置く', () => {
    expect(toText(play(FILL_TOP_ROW, start()))).toEqual(['##x', '.xx', 'xxx']);
  });

  it('なぞり入力で完成したときも、指を離した時点で×を置く', () => {
    const state = play(
      [{ type: 'strokeStarted', row: 0, col: 0, tool: 'filled' }, { type: 'strokeMoved', row: 0, col: 1 }, { type: 'strokeEnded' }],
      start(),
    );

    expect(toText(state)).toEqual(['##x', '.xx', 'xxx']);
  });

  it('自動の×は、その一手と一緒に元に戻る', () => {
    expect(toText(play([...FILL_TOP_ROW, { type: 'undone' }], start()))).toEqual(['#.x', '..x', 'xxx']);
  });

  it('設定を切ると、×を置かない', () => {
    expect(toText(play(FILL_TOP_ROW, start(false)))).toEqual(['##.', '...', '...']);
  });

  it('設定は切り替えられる', () => {
    expect(play([{ type: 'autoCrossToggled' }], start()).autoCross).toBe(false);
  });
});

describe('reduceGame の結末', () => {
  const SOLVE_ALL: ReadonlyArray<GameAction> = [
    { type: 'introClosed' },
    { type: 'puzzleSelected', index: 0 },
    ...STROKE_ACROSS,
    { type: 'strokeEnded' },
    { type: 'puzzleSelected', index: 1 },
    { type: 'cellMarked', row: 0, col: 0, mark: 'filled' },
  ];
  const ALL_SOLVED = { first: { board: ['###', '...'], missCount: 0 }, second: { board: ['#..', '...'], missCount: 0 } };

  it('すべて解いてから絵巻へ戻ると、先に結末の画面を出す', () => {
    expect(play([...SOLVE_ALL, { type: 'scrollOpened' }]).screen).toBe('ending');
  });

  it('すべて解いたら、問題の画面から結末を開ける', () => {
    expect(play([...SOLVE_ALL, { type: 'endingOpened' }]).screen).toBe('ending');
  });

  it('まだ解いていない問題があるうちは、結末を開けない', () => {
    expect(play([{ type: 'introClosed' }, { type: 'endingOpened' }]).screen).toBe('scroll');
  });

  it('結末を閉じると絵巻の画面になり、見終えたことを覚える', () => {
    const state = play([...SOLVE_ALL, { type: 'scrollOpened' }, { type: 'endingClosed' }]);

    expect([state.screen, state.endingSeen]).toEqual(['scroll', true]);
  });

  it('結末を見終えたあとは、絵巻へ戻っても結末を出さない', () => {
    const state = play([
      ...SOLVE_ALL,
      { type: 'scrollOpened' },
      { type: 'endingClosed' },
      { type: 'puzzleSelected', index: 0 },
      { type: 'scrollOpened' },
    ]);

    expect(state.screen).toBe('scroll');
  });

  it('見終えたあとも、結末は読み返せる', () => {
    const state = play([...SOLVE_ALL, { type: 'scrollOpened' }, { type: 'endingClosed' }, { type: 'endingOpened' }]);

    expect(state.screen).toBe('ending');
  });

  it('すべて解いて結末を見ていない保存から始めると、結末の画面から始まる', () => {
    expect(createGameState(PUZZLES, { introSeen: true, puzzles: ALL_SOLVED }).screen).toBe('ending');
  });

  it('結末を見終えた保存から始めると、絵巻の画面から始まる', () => {
    expect(createGameState(PUZZLES, { introSeen: true, puzzles: ALL_SOLVED, endingSeen: true }).screen).toBe('scroll');
  });

  it('途中の保存から始めると、絵巻の画面から始まる', () => {
    expect(createGameState(PUZZLES, { introSeen: true, puzzles: {} }).screen).toBe('scroll');
  });
});

describe('reduceGame の護符の紋（日替わり）', () => {
  /** 左上と右上の2マスを塗ると完成する紋 */
  const TALISMAN = definePuzzle('talisman-2026-12-25', ['#.#', '...']);
  const start = (saved: Parameters<typeof createGameState>[1] = { introSeen: true, puzzles: {}, autoCross: false }) =>
    createGameState(PUZZLES, saved, undefined, TALISMAN);
  const OPEN: GameAction = { type: 'talismanOpened' };
  const PAINT_BOTH: ReadonlyArray<GameAction> = [
    { type: 'cellMarked', row: 0, col: 0, mark: 'filled' },
    { type: 'cellMarked', row: 0, col: 2, mark: 'filled' },
  ];

  it('絵巻から開くと、護符の紋の画面へ移る', () => {
    expect(play([OPEN], start()).screen).toBe('talisman');
  });

  it('紋を渡さずに始めたときは、開いても画面は変わらない', () => {
    expect(play([{ type: 'introClosed' }, OPEN]).screen).toBe('scroll');
  });

  it('護符の紋の画面では、紋の盤面を見せる', () => {
    expect(toText(play([OPEN], start()))).toEqual(['...', '...']);
  });

  it('塗ると紋の盤面だけが変わり、12問の盤面は変わらない', () => {
    const state = play([OPEN, { type: 'cellMarked', row: 0, col: 0, mark: 'filled' }], start());

    expect([toText(state), toText({ ...state, screen: 'puzzle' })]).toEqual([
      ['#..', '...'],
      ['...', '...'],
    ]);
  });

  it('なぞって塗れる', () => {
    const state = play(
      [OPEN, { type: 'strokeStarted', row: 1, col: 0, tool: 'crossed' }, { type: 'strokeMoved', row: 1, col: 2 }, { type: 'strokeEnded' }],
      start(),
    );

    expect(toText(state)).toEqual(['...', 'xxx']);
  });

  it('数字と一致すると、紋が完成する', () => {
    const state = play([OPEN, ...PAINT_BOTH], start());

    expect([isPuzzleSolved(state.talisman, 0), isPuzzleSolved(state.session, 0)]).toEqual([true, false]);
  });

  it('紋の一手を、元に戻せる・やり直せる', () => {
    const undone = play([OPEN, { type: 'cellMarked', row: 1, col: 1, mark: 'crossed' }, { type: 'undone' }], start());
    const redone = play([{ type: 'redone' }], undone);

    expect([toText(undone), toText(redone)]).toEqual([
      ['...', '...'],
      ['...', '.x.'],
    ]);
  });

  it('「矛盾を見る」は、紋の数字と比べる', () => {
    const state = play(
      [OPEN, { type: 'cellMarked', row: 1, col: 0, mark: 'filled' }, { type: 'contradictionsChecked' }],
      start(),
    );

    expect([state.check.checked, state.check.contradictions.rows]).toEqual([true, [1]]);
  });

  it('自動×が入なら、完成した行・列に×を置く', () => {
    const state = play(
      [OPEN, { type: 'cellMarked', row: 0, col: 0, mark: 'filled' }],
      start({ introSeen: true, puzzles: {}, autoCross: true }),
    );

    expect(toText(state)).toEqual(['#x.', 'xxx']);
  });

  it('紋には名前が無いので、見立てはできない', () => {
    const state = play([OPEN, { type: 'guessed', yokaiId: 'first' }], start());

    expect([state.lastGuess, getMitate(state.session, 0).missCount]).toEqual([undefined, 0]);
  });

  it('絵巻へ戻ると、なぞっている途中の一筆を紋に確定してから戻る', () => {
    const state = play([OPEN, { type: 'strokeStarted', row: 0, col: 0, tool: 'filled' }, { type: 'scrollOpened' }], start());

    expect([state.screen, toText({ ...state, screen: 'talisman' })]).toEqual(['scroll', ['#..', '...']]);
  });

  it('保存してあった紋の盤面から続きになる', () => {
    const saved = { introSeen: true, puzzles: {}, talisman: { 'talisman-2026-12-25': { board: ['#x.', '...'], missCount: 0 } } };

    expect(toText(play([OPEN], start(saved)))).toEqual(['#x.', '...']);
  });

  it('前の日の紋の保存は使わず、最初から始まる', () => {
    const saved = { introSeen: true, puzzles: {}, talisman: { 'talisman-2026-12-24': { board: ['#x.', '...'], missCount: 0 } } };

    expect(toText(play([OPEN], start(saved)))).toEqual(['...', '...']);
  });

  it('紋を写し終えても、12体がそろったことにはならない（結末は出ない）', () => {
    const state = play([OPEN, ...PAINT_BOTH, { type: 'scrollOpened' }], start());

    expect(state.screen).toBe('scroll');
  });
});

describe('reduceGame の写し終えた直後（finishing）', () => {
  const FILL_FIRST: ReadonlyArray<GameAction> = [0, 1, 2].map((col) => ({ type: 'cellMarked', row: 0, col, mark: 'filled' }));
  const OPEN_FIRST: GameAction = { type: 'puzzleSelected', index: 0 };

  it('写し終えるまでは、立たない', () => {
    expect(play([OPEN_FIRST, ...FILL_FIRST.slice(0, 2)]).finishing).toBe(false);
  });

  it('最後の1マスを塗った一手で立つ', () => {
    expect(play([OPEN_FIRST, ...FILL_FIRST]).finishing).toBe(true);
  });

  it('なぞり入力で写し終えたときは、指を離した時点で立つ', () => {
    const stroke: ReadonlyArray<GameAction> = [
      OPEN_FIRST,
      { type: 'strokeStarted', row: 0, col: 0, tool: 'filled' },
      { type: 'strokeMoved', row: 0, col: 2 },
    ];

    expect([play(stroke).finishing, play([...stroke, { type: 'strokeEnded' }]).finishing]).toEqual([false, true]);
  });

  it('落ち着いたという知らせで下りる', () => {
    expect(play([OPEN_FIRST, ...FILL_FIRST, { type: 'finishSettled' }]).finishing).toBe(false);
  });

  it('次の問題へ移ると下りる。写し終えた絵を見返しても、立たない', () => {
    const next = play([OPEN_FIRST, ...FILL_FIRST, { type: 'puzzleSelected', index: 1 }]);

    expect([next.finishing, play([OPEN_FIRST], next).finishing]).toEqual([false, false]);
  });
});

describe('reduceGame の物語', () => {
  /** どれも左上の1マスで完成する12問。十問めは、幕間「曲がった行」が話している送り狼 */
  const TWELVE = Array.from({ length: 12 }, (_, index) => definePuzzle(index === 9 ? 'okuriokami' : `p${index}`, ['#.', '..']));
  const PAINT: GameAction = { type: 'cellMarked', row: 0, col: 0, mark: 'filled' };
  const NEXT: GameAction = { type: 'nextRequested' };

  /** 先頭から solved 問を写し終えた保存で始める */
  const startWith = (solved: number, saved: Partial<Parameters<typeof createGameState>[1]> = {}): GameState =>
    createGameState(TWELVE, {
      introSeen: true,
      puzzles: Object.fromEntries(TWELVE.slice(0, solved).map(({ id }) => [id, { board: ['#.', '..'], missCount: 0 }])),
      autoCross: false,
      ...saved,
    });
  /** solved 問目を写し終えたところまで進める */
  const completeNth = (solved: number, saved?: Partial<Parameters<typeof createGameState>[1]>): GameState =>
    play([{ type: 'puzzleSelected', index: solved - 1 }, PAINT], startWith(solved - 1, saved));

  it.each([
    [3, 'yohaku'],
    [7, 'shi'],
    [10, 'kodomo'],
  ] as const)('%i体めを写し終えて「次へ」を押すと、幕間を出す', (solved, id) => {
    const state = play([NEXT], completeNth(solved));

    expect([state.screen, state.interlude, state.seenInterludes]).toEqual(['interlude', { id, nextIndex: solved }, [id]]);
  });

  it.each([1, 2, 4, 6, 8, 9, 11])('%i体めでは幕間を出さず、次の問題へ移る', (solved) => {
    const state = play([NEXT], completeNth(solved));

    expect([state.screen, state.session.currentIndex]).toEqual(['puzzle', solved]);
  });

  it('幕間を閉じると、次の問題へ移る', () => {
    const state = play([NEXT, { type: 'interludeClosed' }], completeNth(3));

    expect([state.screen, state.session.currentIndex, state.interlude]).toEqual(['puzzle', 3, undefined]);
  });

  it('一度見た幕間は、もう自動では出さない', () => {
    expect(play([NEXT], completeNth(3, { seenInterludes: ['yohaku'] })).screen).toBe('puzzle');
  });

  it('すでに数を超えている保存では、写した絵を見返して「次へ」を押しても出さない', () => {
    expect(play([{ type: 'puzzleSelected', index: 0 }, NEXT], startWith(5)).screen).toBe('puzzle');
  });

  it('絵巻から、届いた幕間を読み返せて、閉じると絵巻へ戻る', () => {
    const opened = play([{ type: 'interludeOpened', id: 'yohaku' }], startWith(5));

    expect([opened.screen, play([{ type: 'interludeClosed' }], opened).screen]).toEqual(['interlude', 'scroll']);
  });

  it('まだ数に届いていない幕間は開けない', () => {
    expect(play([{ type: 'interludeOpened', id: 'shi' }], startWith(5)).screen).toBe('scroll');
  });

  it('まだ写し終えていない問題では、「次へ」は何もしない', () => {
    const state = play([{ type: 'puzzleSelected', index: 2 }], startWith(2));

    expect(play([NEXT], state)).toBe(state);
  });

  it('絵巻から導入を読み返せて、閉じると絵巻へ戻る', () => {
    const opened = play([{ type: 'introOpened' }], startWith(1));

    expect([opened.screen, play([{ type: 'introClosed' }], opened).screen]).toEqual(['intro', 'scroll']);
  });

  it('結末で選んだ控えを覚え、選び直せる', () => {
    const chosen = play([{ type: 'ownNoteChosen', id: 'added' }], startWith(12));

    expect([chosen.ownNote, play([{ type: 'ownNoteChosen', id: 'watched' }], chosen).ownNote]).toEqual(['added', 'watched']);
  });

  it('保存してあった控えで始める', () => {
    expect(startWith(12, { endingSeen: true, ownNote: 'as-seen' }).ownNote).toBe('as-seen');
  });

  it('護符の紋を写し終えても、「次へ」も幕間も無い', () => {
    const talisman = definePuzzle('talisman', ['#.', '..']);
    const state = createGameState(TWELVE, { introSeen: true, puzzles: startSaved(3) }, undefined, talisman);

    expect(play([{ type: 'talismanOpened' }, PAINT, NEXT], state).screen).toBe('talisman');
  });

  const startSaved = (solved: number) =>
    Object.fromEntries(TWELVE.slice(0, solved).map(({ id }) => [id, { board: ['#.', '..'], missCount: 0 }]));
});

describe('もう一度写す', () => {
  const FINISHED = { board: ['###', '...'], missCount: 0, hitProgress: 0.3 };
  const SECOND = { board: ['#..', '...'], missCount: 0 };
  /** 2問とも写し終え、結末も見た状態で、1問目を写し直し始める */
  const startRecopying = (endingSeen = true): GameState =>
    play(
      [{ type: 'puzzleSelected', index: 0 }, { type: 'recopyStarted' }],
      createGameState(PUZZLES, { introSeen: true, puzzles: { first: FINISHED, second: SECOND }, autoCross: false, endingSeen }),
    );
  const PAINT_ONE: GameAction = { type: 'cellMarked', row: 0, col: 0, mark: 'filled' };

  it('白紙の盤になり、印を置ける', () => {
    expect([toText(startRecopying()), toText(play([PAINT_ONE], startRecopying()))]).toEqual([
      ['...', '...'],
      ['#..', '...'],
    ]);
  });

  it('途中で絵巻へ戻ると、元の絵のままで、結末は出ない。途中の盤は残る', () => {
    const state = play([PAINT_ONE, { type: 'scrollOpened' }], startRecopying());

    expect([state.screen, isPuzzleSolved(state.session, 0), state.session.recopying, hasRecopy(state.session, 0)]).toEqual([
      'scroll',
      true,
      false,
      true,
    ]);
  });

  it('途中では「次の問題へ」は効かない', () => {
    expect(play([{ type: 'nextRequested' }], startRecopying()).session.currentIndex).toBe(0);
  });

  it('結末を見たあとに写し直しを終えて絵巻へ戻っても、結末はもう一度出ない', () => {
    const state = play([...STROKE_ACROSS, { type: 'strokeEnded' }, { type: 'scrollOpened' }], startRecopying());

    expect([state.session.recopying, hasRecopy(state.session, 0), state.screen]).toEqual([false, false, 'scroll']);
  });

  it('写し終えていない問題では、何も起きない', () => {
    const state = play([{ type: 'introClosed' }, { type: 'puzzleSelected', index: 0 }]);

    expect(play([{ type: 'recopyStarted' }], state)).toBe(state);
  });
});

describe('そろった行・列に走る墨', () => {
  /** 左上のかぎ形の3マスで完成する。右端の列の「0」は、はじめからそろっている */
  const THREE = [definePuzzle('ink', ['##.', '#..'])];
  const begin = (): GameState => play([{ type: 'puzzleSelected', index: 0 }], createGameState(THREE, { introSeen: true, puzzles: {}, autoCross: false }));
  const paint = (row: number, col: number): GameAction => ({ type: 'cellMarked', row, col, mark: 'filled' });

  it('その一手で新しくそろった行・列だけを覚え、一手ごとに番号が変わる', () => {
    const first = play([paint(0, 1)], begin());
    const second = play([paint(0, 0)], first);

    expect([first.ink, second.ink]).toEqual([
      { id: 1, lines: [{ axis: 'col', index: 1 }] },
      { id: 2, lines: [{ axis: 'row', index: 0 }] },
    ]);
  });

  it('そろわない一手では、番号が変わらない（前の動きをやり直さない）', () => {
    const first = play([paint(0, 1)], begin());

    expect(play([paint(0, 1)], first).ink.id).toBe(1);
  });

  it('画面を移ると、消える', () => {
    expect(play([paint(0, 1), { type: 'scrollOpened' }], begin()).ink.lines).toEqual([]);
  });
});

describe('写した護符の紋', () => {
  const DATE = '2026-12-25';
  const crest = (id: string): Puzzle => definePuzzle(id, ['#.', '..']);
  const PAINT: GameAction = { type: 'cellMarked', row: 0, col: 0, mark: 'filled' };

  it('写し終えると日付を覚える。途中では覚えない', () => {
    const opened = play([{ type: 'talismanOpened' }], createGameState(PUZZLES, { introSeen: true, puzzles: {}, crestDates: ['2026-12-24'] }, undefined, crest(`talisman-${DATE}`)));

    expect([opened.crestDates, play([PAINT], opened).crestDates]).toEqual([['2026-12-24'], [DATE, '2026-12-24']]);
  });
});

describe('手がかり', () => {
  const ASK: GameAction = { type: 'hintAsked' };
  const PAINT: GameAction = { type: 'cellMarked', row: 0, col: 0, mark: 'filled' };
  const CHECK: GameAction = { type: 'contradictionsChecked' };
  const open = (): GameState => play([{ type: 'puzzleSelected', index: 0 }], createGameState(PUZZLES, { introSeen: true, puzzles: {}, autoCross: false }));

  it('1回目は線だけ、同じ盤でもう1回押すとマスも示す。盤には書かない', () => {
    const first = play([ASK], open());
    const second = play([ASK], first);

    expect([first.hint?.revealed, second.hint?.revealed, play([ASK], second).hint]).toEqual([false, true, second.hint]);
    expect(second.hint?.hint).toMatchObject({ kind: 'step', line: { axis: 'row', index: 0 }, cell: { row: 0, col: 0 }, mark: 'filled' });
    expect(toText(second)).toEqual(['...', '...']);
  });

  it('盤が変わると消え、次はまた線だけから始まる', () => {
    const painted = play([ASK, ASK, PAINT], open());

    expect([painted.hint, play([ASK], painted).hint?.revealed]).toEqual([undefined, false]);
  });

  it.each([
    ['なぞり始め', [{ type: 'strokeStarted', row: 0, col: 0, tool: 'filled' }]],
    ['問題を移ったとき', [{ type: 'scrollOpened' }, { type: 'puzzleSelected', index: 0 }]],
    ['矛盾を見たとき', [CHECK]],
  ] as ReadonlyArray<readonly [string, ReadonlyArray<GameAction>]>)('%sに消える', (_, actions) => {
    expect(play([ASK, ...actions], open()).hint).toBeUndefined();
  });

  it('手がかりを出すと、矛盾の表示は消える（一言の場所が1つなので）', () => {
    expect(play([CHECK, ASK], open()).check.checked).toBe(false);
  });

  it('写しちがいのある盤では、何度押しても、線もマスも示さない', () => {
    const wrong = play([{ type: 'cellMarked', row: 1, col: 1, mark: 'filled' }, ASK, ASK], open());

    expect(wrong.hint?.hint).toEqual({ kind: 'mistaken', contradicted: true });
  });

  it('護符の紋でも出る', () => {
    const state = createGameState(PUZZLES, { introSeen: true, puzzles: {} }, undefined, definePuzzle('talisman', ['#.', '..']));

    expect(play([{ type: 'talismanOpened' }, ASK], state).hint?.hint.kind).toBe('step');
  });
});

describe('音の合図', () => {
  const SOLVED = { introSeen: true, puzzles: {}, autoCross: false };
  const open = (saved: Parameters<typeof createGameState>[1] = SOLVED, puzzles = PUZZLES): GameState =>
    play([{ type: 'puzzleSelected', index: 0 }], createGameState(puzzles, saved));
  /** 動かす前からの、新しい合図。鳴らさなければ空 */
  const listen = (before: GameState, ...actions: ReadonlyArray<GameAction>) => {
    const after = play(actions, before);
    return after.cue.id === before.cue.id ? [] : after.cue.sounds;
  };
  /** 2マス塗っただけでは、どの行も列もそろわない */
  const LARGE = [definePuzzle('large', ['###', '##.', '###'])];

  it('始めたときは、何も鳴らさない', () => {
    expect(createGameState(PUZZLES, SOLVED).cue.id).toBe(0);
  });

  it('塗りは筆、×は小さな音。なぞって広げたときだけ続けて鳴り、止まっているあいだ・消すとき・離したときは鳴らない', () => {
    const start = open(SOLVED, LARGE);
    const stroke = play([{ type: 'strokeStarted', row: 0, col: 0, tool: 'filled' }], start);
    const moved: GameAction = { type: 'strokeMoved', row: 0, col: 1 };

    expect([
      listen(start, { type: 'strokeStarted', row: 0, col: 0, tool: 'filled' }),
      listen(start, { type: 'strokeStarted', row: 0, col: 0, tool: 'crossed' }),
      listen(stroke, moved),
      listen(play([moved], stroke), moved),
      listen(play([moved], stroke), { type: 'strokeEnded' }),
      listen(play([{ type: 'strokeEnded' }], stroke), { type: 'strokeStarted', row: 0, col: 0, tool: 'filled' }),
    ]).toEqual([['brush'], ['cross'], ['brush'], [], [], []]);
  });

  it('行か列がそろうと、墨の走る音だけになる。自動の×では、×の音を鳴らさない', () => {
    const start = open({ ...SOLVED, autoCross: true }, [definePuzzle('corner', ['##.', '#..', '..#'])]);

    expect(listen(start, { type: 'cellMarked', row: 0, col: 1, mark: 'filled' })).toEqual(['ink']);
  });

  it('控えの字が読めると、その音を足す。写し直しでは、もう読めているので鳴らさない', () => {
    const puzzle: Puzzle = { ...definePuzzle('riddle', ['###', '##.', '...']), riddle: 'あいう', riddleOrder: 'あいう' };
    const paint = (row: number, col: number): GameAction => ({ type: 'cellMarked', row, col, mark: 'filled' });
    const before = [paint(0, 0), paint(0, 1)];
    const finished = play([...before, paint(0, 2), paint(1, 0), paint(1, 1)], open(SOLVED, [puzzle]));

    expect(listen(play(before, open(SOLVED, [puzzle])), paint(0, 2))).toEqual(['ink', 'riddle']);
    expect(listen(play([{ type: 'recopyStarted' }, ...before], finished), paint(0, 2))).toEqual(['ink']);
  });

  it('写し終えた一手は、絵の浮かぶ音だけ。画面を移ると、絵巻を巻く音', () => {
    const before = play([{ type: 'strokeStarted', row: 0, col: 0, tool: 'filled' }, { type: 'strokeMoved', row: 0, col: 2 }], open());

    expect([listen(before, { type: 'strokeEnded' }), listen(before, { type: 'strokeEnded' }, { type: 'scrollOpened' })]).toEqual([['finish'], ['scroll']]);
  });

  it('見立ては、当たりと外れで鳴り分ける', () => {
    const before = play([{ type: 'cellMarked', row: 0, col: 0, mark: 'filled' }], open());

    expect([listen(before, { type: 'guessed', yokaiId: 'first' }), listen(before, { type: 'guessed', yokaiId: 'second' })]).toEqual([['hit'], ['miss']]);
  });

  it('手がかり・矛盾を見る・カーソルの移動では鳴らない', () => {
    expect(listen(open(), { type: 'hintAsked' }, { type: 'contradictionsChecked' }, { type: 'cursorMoved', row: 1, col: 1 })).toEqual([]);
  });
});
