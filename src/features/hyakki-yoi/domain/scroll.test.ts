import { computeClues } from './clues';
import type { Puzzle } from './puzzles';
import type { Yokai } from './roster';
import { buildScrollFrames } from './scroll';
import { createSession, guessCurrent, markCurrentCell } from './session';

const ROSTER: ReadonlyArray<Yokai> = [
  { id: 'first', card: '一', name: 'いち', riddle: '一つめ' },
  { id: 'second', card: '二', name: 'に', riddle: '二つめ' },
  { id: 'third', card: '三', name: 'さん', riddle: '三つめ' },
];

const definePuzzle = (id: string, rows: ReadonlyArray<string>): Puzzle => {
  const solution = rows.map((row) => [...row].map((cell) => cell === '#'));
  return { id, name: id, riddle: '', solution, clues: computeClues(solution) };
};

/** 名簿3体のうち、問題があるのは先頭の2体だけ */
const PUZZLES = [definePuzzle('first', ['#.', '..']), definePuzzle('second', ['##', '..'])];

const start = () => createSession(PUZZLES);
const solveFirst = () => markCurrentCell(guessCurrent(start(), 'first'), 0, 0, 'filled');

describe('buildScrollFrames（絵巻の枠）', () => {
  it('名簿の順に、名簿の数だけ枠を並べる', () => {
    expect(buildScrollFrames(start(), ROSTER).map((frame) => frame.yokai.id)).toEqual(['first', 'second', 'third']);
  });

  it('はじめは、1問目だけが開いていて、次の問題は閉じ、問題の無い枠は写せない', () => {
    expect(buildScrollFrames(start(), ROSTER).map((frame) => frame.state)).toEqual(['open', 'locked', 'unavailable']);
  });

  it('1問目を解くと、その枠は解いた枠になり、次の枠が開く', () => {
    expect(buildScrollFrames(solveFirst(), ROSTER).map((frame) => frame.state)).toEqual(['solved', 'open', 'unavailable']);
  });

  it('解いた枠には、写した絵と朱印が付く', () => {
    const [frame] = buildScrollFrames(solveFirst(), ROSTER);

    expect([frame?.picture, frame?.seal]).toEqual([
      [
        [true, false],
        [false, false],
      ],
      'kinshu',
    ]);
  });

  it('解いていない枠には、絵も朱印も付かない', () => {
    const [frame] = buildScrollFrames(start(), ROSTER);

    expect([frame?.picture, frame?.seal]).toEqual([undefined, undefined]);
  });

  it('問題のある枠には、開く問題の番号が付く', () => {
    expect(buildScrollFrames(start(), ROSTER).map((frame) => frame.puzzleIndex)).toEqual([0, 1, undefined]);
  });
});
