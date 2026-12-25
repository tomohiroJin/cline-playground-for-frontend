import { crossCompletedLines } from './auto-cross';
import type { Board, Mark } from './board';
import type { Clues } from './clues';

const toBoard = (rows: ReadonlyArray<string>): Board =>
  rows.map((row) => [...row].map((cell): Mark => (cell === '#' ? 'filled' : cell === 'x' ? 'crossed' : 'blank')));

const toText = (board: Board): ReadonlyArray<string> =>
  board.map((cells) => cells.map((mark) => (mark === 'filled' ? '#' : mark === 'crossed' ? 'x' : '.')).join(''));

/** 答えは ['##.', '#..', '...'] */
const CLUES: Clues = { rows: [[2], [1], []], cols: [[2], [1], []] };

const cross = (before: ReadonlyArray<string>, after: ReadonlyArray<string>): ReadonlyArray<string> =>
  toText(crossCompletedLines(toBoard(before), toBoard(after), CLUES));

describe('crossCompletedLines（完成した行・列への自動×）', () => {
  it('この一手で完成した行の、何も置いていないマスに×を置く', () => {
    expect(cross(['#..', '...', '...'], ['##.', '...', '...'])[0]).toBe('##x');
  });

  it('この一手で完成した列にも×を置く', () => {
    expect(cross(['#..', '...', '...'], ['##.', '...', '...']).map((row) => row[1])).toEqual(['#', 'x', 'x']);
  });

  it('完成していない行・列には×を置かない', () => {
    expect(cross(['...', '...', '...'], ['#..', '...', '...'])).toEqual(['#..', '...', '...']);
  });

  it('前から完成していた行・列には、あらためて×を置かない（消した×を置き直さない）', () => {
    expect(cross(['##.', '...', '...'], ['##.', '...', '..x'])[0]).toBe('##.');
  });

  it('塗りと、すでにある×は変えない', () => {
    expect(cross(['#x.', '...', '...'], ['#x.', '#..', '...'])).toEqual(['#x.', '#xx', 'x..']);
  });

  it('この一手で全体が完成したときは、×を置かない（写し終えた絵をそのまま残す）', () => {
    expect(cross(['##.', '...', '...'], ['##.', '#..', '...'])).toEqual(['##.', '#..', '...']);
  });
});
