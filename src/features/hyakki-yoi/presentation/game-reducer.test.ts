import { computeClues } from '../domain/clues';
import type { Puzzle } from '../domain/puzzles';
import { getMitate, isPuzzleSolved } from '../domain/session';
import { createGameState, getVisibleBoard, reduceGame } from './game-reducer';
import type { GameAction, GameState } from './game-reducer';

const definePuzzle = (id: string, rows: ReadonlyArray<string>): Puzzle => {
  const solution = rows.map((row) => [...row].map((cell) => cell === '#'));
  return { id, name: id, riddle: '', solution, clues: computeClues(solution) };
};

/** 1問目は上の行の3マス、2問目は左上の1マスを塗ると完成する */
const PUZZLES = [definePuzzle('first', ['###', '...']), definePuzzle('second', ['#..', '...'])];

const play = (actions: ReadonlyArray<GameAction>, from: GameState = createGameState(PUZZLES)): GameState =>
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
  it('正解すると、当たりとして覚える', () => {
    expect(play([{ type: 'guessed', yokaiId: 'first' }]).lastGuess).toBe('hit');
  });

  it('外すと、外れとして覚える', () => {
    expect(play([{ type: 'guessed', yokaiId: 'second' }]).lastGuess).toBe('miss');
  });

  it('見立ての経過を進行に記録する', () => {
    expect(getMitate(play([{ type: 'guessed', yokaiId: 'second' }]).session, 0).missCount).toBe(1);
  });

  it('受け付けない見立て（正解したあと）は、直前の結果を変えない', () => {
    const state = play([
      { type: 'guessed', yokaiId: 'first' },
      { type: 'guessed', yokaiId: 'second' },
    ]);

    expect(state.lastGuess).toBe('hit');
  });

  it('問題を移ると、直前の見立ての結果を消す', () => {
    const state = play([
      ...STROKE_ACROSS,
      { type: 'strokeEnded' },
      { type: 'guessed', yokaiId: 'first' },
      { type: 'puzzleSelected', index: 1 },
    ]);

    expect(state.lastGuess).toBeUndefined();
  });
});
