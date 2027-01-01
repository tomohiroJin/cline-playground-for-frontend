import type { Board, Mark, PlacedMark } from './board';
import { createEmptyBoard, isSolved, placeMark } from './board';
import { crossCompletedLines } from './auto-cross';
import { computeClues } from './clues';
import { findContradictions } from './contradictions';
import { findHint } from './hint';
import type { Hint } from './hint';
import { getColumn } from './line-progress';
import { PUZZLES } from './puzzles';
import type { Puzzle } from './puzzles';
import { solveLine } from './solver';
import { createTalismanPuzzle, listReserveTalismans } from './talisman';

const definePuzzle = (rows: ReadonlyArray<string>): Pick<Puzzle, 'clues' | 'solution'> => {
  const solution = rows.map((row) => [...row].map((cell) => cell === '#'));
  return { solution, clues: computeClues(solution) };
};

const toBoard = (rows: ReadonlyArray<string>): Board =>
  rows.map((row) => [...row].map((cell): Mark => (cell === '#' ? 'filled' : cell === 'x' ? 'crossed' : 'blank')));

const markOf = (filled: boolean | undefined): PlacedMark => (filled === true ? 'filled' : 'crossed');

/** 種の決まった乱数（0以上1未満）。毎回同じ盤で確かめるため、Math.random は使わない */
const createRandom = (seed: number) => {
  let state = seed;
  return (): number => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 2 ** 32;
  };
};

/** 答えのとおりの印を、rate の割合だけ置いた盤 */
const fillCorrectly = (solution: Puzzle['solution'], rate: number, random: () => number): Board =>
  solution.map((cells) => cells.map((filled): Mark => (random() < rate ? markOf(filled) : 'blank')));

const asStep = (hint: Hint | undefined) => (hint?.kind === 'step' ? hint : undefined);

describe('findHint（次の一手の手がかり）', () => {
  it('数字だけから決まる線と、その線で決まるマスを1つ返す', () => {
    const puzzle = definePuzzle(['###', '#..', '#.#']);

    expect(findHint(createEmptyBoard(puzzle.clues), puzzle)).toEqual({
      kind: 'step',
      line: { axis: 'row', index: 0 },
      cell: { row: 0, col: 0 },
      mark: 'filled',
    });
  });

  it('置き方の候補が少ない（やさしい）線を先に選ぶ', () => {
    // 1行目の 4 は置き方が2通り、3行目の 2 2 は1通り
    const puzzle = definePuzzle(['####.', '.....', '##.##', '#....', '#....']);
    const board = toBoard(['.....', 'xxxxx', '.....', '.....', '.....']);

    expect(asStep(findHint(board, puzzle))?.line).toEqual({ axis: 'row', index: 2 });
  });

  it('塗りがもうそろった線は後に回し、ほかに進む線が無いときだけ、残りの×を示す', () => {
    const puzzle = definePuzzle(['#..', '.#.', '..#']);

    // 1行目はそろっている。1列目もそろっている。ほかの線は、まだ×が無いので決まらない
    expect(findHint(toBoard(['#..', '...', '...']), puzzle)).toMatchObject({ kind: 'step', line: { axis: 'row', index: 0 }, mark: 'crossed' });
  });

  it('写し終えた盤では、何も返さない', () => {
    const puzzle = definePuzzle(['##', '#.']);

    expect(findHint(toBoard(['##', '#x']), puzzle)).toBeUndefined();
  });

  it('まちがいが数字と食い違っていれば「矛盾を見る」で見えると伝え、食い違っていなければ、まだ見えないと伝える', () => {
    const puzzle = definePuzzle(['#....', '#####', '.....', '.....', '#####']);

    expect([
      findHint(toBoard(['##...', '.....', '.....', '.....', '.....']), puzzle),
      findHint(toBoard(['.#...', '.....', '.....', '.....', '.....']), puzzle),
      findHint(toBoard(['x....', '.....', '.....', '.....', '.....']), puzzle),
    ]).toEqual([
      { kind: 'mistaken', contradicted: true },
      { kind: 'mistaken', contradicted: false },
      { kind: 'mistaken', contradicted: false },
    ]);
  });
});

/** 手がかりのとおりにだけ印を置いて進める。手がかりが尽きたら止まる */
const followHints = (puzzle: Puzzle, autoCross: boolean): { readonly solved: boolean; readonly wrong: number } => {
  let board = createEmptyBoard(puzzle.clues);
  let wrong = 0;
  for (let step = asStep(findHint(board, puzzle)); step !== undefined; step = asStep(findHint(board, puzzle))) {
    const { row, col } = step.cell;
    wrong += step.mark === markOf(puzzle.solution[row]?.[col]) && board[row]?.[col] === 'blank' ? 0 : 1;
    if (wrong > 0) break;
    const next = placeMark(board, row, col, step.mark);
    board = autoCross ? crossCompletedLines(board, next, puzzle.clues) : next;
  }
  return { solved: isSolved(board, puzzle.clues), wrong };
};

describe('手がかりだけを頼りに、最後まで解ける', () => {
  it.each(PUZZLES.map((puzzle) => [puzzle.name, puzzle] as const))('%s（自動×の入・切とも）', (_, puzzle) => {
    expect([followHints(puzzle, true), followHints(puzzle, false)]).toEqual([
      { solved: true, wrong: 0 },
      { solved: true, wrong: 0 },
    ]);
  });

  it('護符の紋（60日ぶんと、控えの30紋）', () => {
    const daily = Array.from({ length: 60 }, (_, day) => createTalismanPuzzle(`2027-${String(1 + (day % 12)).padStart(2, '0')}-${String(1 + (day % 28)).padStart(2, '0')}`));
    const reserve = listReserveTalismans().map((solution) => ({ ...daily[0], solution, clues: computeClues(solution) }) as Puzzle);

    expect([...daily, ...reserve].filter((puzzle) => !followHints(puzzle, true).solved)).toEqual([]);
  });
});

describe('手がかりの正しさ', () => {
  it('正しい印がどう置いてあっても、示す線はいまの印と数字だけで決まり、マスは答えと合う', () => {
    const bad = PUZZLES.flatMap((puzzle, seed) => {
      const random = createRandom(seed + 1);
      return Array.from({ length: 12 }, (_, step) => fillCorrectly(puzzle.solution, step / 12, random)).filter((board) => {
        if (isSolved(board, puzzle.clues)) return false;
        const hint = asStep(findHint(board, puzzle));
        if (hint === undefined) return true;
        const { line, cell, mark } = hint;
        const marks = line.axis === 'row' ? (board[line.index] ?? []) : getColumn(board, line.index);
        const clue = (line.axis === 'row' ? puzzle.clues.rows : puzzle.clues.cols)[line.index] ?? [];
        const solved = solveLine(clue, marks.map((each) => (each === 'blank' ? 'unknown' : each === 'crossed' ? 'empty' : 'filled')));
        const decided = solved?.[line.axis === 'row' ? cell.col : cell.row];
        const onLine = (line.axis === 'row' ? cell.row : cell.col) === line.index;
        return !onLine || board[cell.row]?.[cell.col] !== 'blank' || decided !== (mark === 'filled' ? 'filled' : 'empty') || mark !== markOf(puzzle.solution[cell.row]?.[cell.col]);
      });
    });

    expect(bad).toEqual([]);
  });

  it('1マスでも写しちがいがあれば、どのマスのちがいでも、線もマスも教えない', () => {
    const leaked = PUZZLES.flatMap((puzzle, seed) => {
      const random = createRandom(seed + 101);
      const base = fillCorrectly(puzzle.solution, 0.4, random);
      return puzzle.solution.flatMap((cells, row) =>
        cells.flatMap((filled, col) => {
          const board = base.map((line, r) => line.map((mark, c) => (r === row && c === col ? markOf(!filled) : mark)));
          const { rows, cols } = findContradictions(board, puzzle.clues);
          const hint = findHint(board, puzzle);
          const honest = hint?.kind === 'mistaken' && hint.contradicted === (rows.length + cols.length > 0);
          return honest ? [] : [`${puzzle.id} ${row}-${col}`];
        }),
      );
    });

    expect(leaked).toEqual([]);
  });
});
