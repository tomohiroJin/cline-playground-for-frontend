/**
 * 手がかり（ヒント）。次に進む行か列を1本と、その線で決まるマスを1つ求める。
 * 線は、数字と、いま盤にある印だけから決まるものを選ぶ。答えの絵は、盤にまちがいが無いかを確かめるためにだけ使う
 * （まちがった印を前提にすると、誤ったマスを教えてしまうため）。
 */
import { isSolved } from './board';
import type { Board, PlacedMark } from './board';
import type { LineClue } from './clues';
import { findContradictions, toCellStates } from './contradictions';
import { getColumn, isLineComplete } from './line-progress';
import type { BoardLine } from './line-progress';
import type { Puzzle } from './puzzles';
import { solveLine } from './solver';
import type { CellState } from './solver';

type Cell = { readonly row: number; readonly col: number };

/** 次に進む線と、そこで決まるマスと、そこに置く印 */
export type HintStep = {
  readonly kind: 'step';
  readonly line: BoardLine;
  readonly cell: Cell;
  readonly mark: PlacedMark;
};

/** 写しちがいがある。contradicted は、「矛盾を見る」でその線が見えるか */
export type HintMistake = { readonly kind: 'mistaken'; readonly contradicted: boolean };

export type Hint = HintStep | HintMistake;

/** 数字と印に矛盾しない置き方の数。少ないほど、考えることが少ない（やさしい）線とみなす */
const countPlacements = (clue: LineClue, line: ReadonlyArray<CellState>): number => {
  // ways[start] は「start 以降のマスに、いま見ている連なりより後ろを置く置き方の数」。後ろの連なりから順に作る
  const size = line.length;
  const ways: number[] = Array.from({ length: size + 2 }, () => 0);
  ways[size] = 1;
  ways[size + 1] = 1;
  for (let start = size - 1; start >= 0; start -= 1) ways[start] = line[start] === 'filled' ? 0 : (ways[start + 1] ?? 0);
  return [...clue]
    .reverse()
    .reduce<ReadonlyArray<number>>((after, length) => {
      const next: number[] = Array.from({ length: size + 2 }, () => 0);
      for (let start = size - length; start >= 0; start -= 1) {
        const end = start + length;
        const fits = line.slice(start, end).every((state) => state !== 'empty') && line[end] !== 'filled';
        const skipped = line[start] === 'filled' ? 0 : (next[start + 1] ?? 0);
        next[start] = skipped + (fits ? (after[end + 1] ?? 0) : 0);
      }
      return next;
    }, ways)[0] ?? 0;
};

/** 答えと食い違う印が、1つでもあるか */
const hasMistake = (board: Board, solution: Puzzle['solution']): boolean =>
  board.some((cells, row) => cells.some((mark, col) => mark !== 'blank' && (mark === 'filled') !== (solution[row]?.[col] === true)));

type Candidate = { readonly step: HintStep; readonly complete: boolean; readonly placements: number };

/** その線で決まるマスがあれば、手がかりの候補にする。塗るマスを先に選ぶ */
const toCandidates = (line: BoardLine, clue: LineClue, board: Board): ReadonlyArray<Candidate> => {
  const marks = line.axis === 'row' ? (board[line.index] ?? []) : getColumn(board, line.index);
  const states = toCellStates(marks);
  const solved = solveLine(clue, states) ?? [];
  const pick = (state: CellState): number => solved.findIndex((decided, index) => decided === state && marks[index] === 'blank');
  const [filled, empty] = [pick('filled'), pick('empty')];
  const position = filled >= 0 ? filled : empty;
  if (position < 0) return [];
  const cell = line.axis === 'row' ? { row: line.index, col: position } : { row: position, col: line.index };
  return [
    {
      step: { kind: 'step', line, cell, mark: filled >= 0 ? 'filled' : 'crossed' },
      complete: isLineComplete(clue, marks),
      placements: countPlacements(clue, states),
    },
  ];
};

/**
 * 次の一手の手がかり。写し終えた盤では無い。
 * 塗りがもうそろった線（残りは×だけ）は後に回し、残りは置き方の少ない順に選ぶ。同じなら、上の行から、左の列から。
 */
export const findHint = (board: Board, { clues, solution }: Pick<Puzzle, 'clues' | 'solution'>): Hint | undefined => {
  if (isSolved(board, clues)) return undefined;
  if (hasMistake(board, solution)) {
    const { rows, cols } = findContradictions(board, clues);
    return { kind: 'mistaken', contradicted: rows.length + cols.length > 0 };
  }
  const candidates = [
    ...clues.rows.flatMap((clue, index) => toCandidates({ axis: 'row', index }, clue, board)),
    ...clues.cols.flatMap((clue, index) => toCandidates({ axis: 'col', index }, clue, board)),
  ];
  return candidates.sort((a, b) => Number(a.complete) - Number(b.complete) || a.placements - b.placements)[0]?.step;
};
