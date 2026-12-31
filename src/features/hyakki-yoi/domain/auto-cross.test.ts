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
  it('数字が 0 の行・列には、最初の一手で×を置く', () => {
    expect(cross(['...', '...', '...'], ['#..', '...', '...'])).toEqual(['#.x', '..x', 'xxx']);
  });

  it('0 の列にまちがえて塗ったままのときは、その列に×を置かない', () => {
    expect(cross(['...', '...', '...'], ['..#', '...', '...']).map((row) => row[2])).toEqual(['#', '.', 'x']);
  });

  it('0 の行・列でも、×を消した一手では置き直さない', () => {
    expect(cross(['..x', '..x', 'xxx'], ['..x', '..x', 'xx.'])[2]).toBe('xx.');
  });

  it('この一手で完成した行の、何も置いていないマスに×を置く', () => {
    expect(cross(['#..', '...', '...'], ['##.', '...', '...'])[0]).toBe('##x');
  });

  it('この一手で完成した列にも×を置く', () => {
    expect(cross(['#..', '...', '...'], ['##.', '...', '...']).map((row) => row[1])).toEqual(['#', 'x', 'x']);
  });

  it('完成していない行・列には×を置かない', () => {
    expect(cross(['...', '...', '...'], ['#..', '...', '...'])[0]?.slice(0, 2)).toBe('#.');
  });

  it('前から完成していた行・列には、あらためて×を置かない（消した×を置き直さない）', () => {
    expect(cross(['##.', '..x', '...'], ['##.', '..x', '.x.'])[0]).toBe('##.');
  });

  it('塗りと、すでにある×は変えない', () => {
    expect(cross(['#x.', '...', '...'], ['#x.', '#..', '...'])).toEqual(['#xx', '#xx', 'xxx']);
  });

  it('この一手で全体が完成したときは、×を置かない（写し終えた絵をそのまま残す）', () => {
    expect(cross(['##.', '...', '...'], ['##.', '#..', '...'])).toEqual(['##.', '#..', '...']);
  });
});
