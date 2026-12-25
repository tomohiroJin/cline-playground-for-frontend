/**
 * 乱数の順番と回数のテスト
 *
 * 種を固定した乱数で、迷路と「次に出る乱数」を記録する。
 * 乱数を呼ぶ順番か回数が変わると、迷路や配置が変わるので落ちる。
 */
import { createSeededRandom } from '../../../../tests/seeded-random';
import { mazeService } from './maze-service';

const SEED = 20251225;
const toLines = (maze: number[][]) => maze.map(row => row.map(c => (c === 1 ? '#' : '.')).join(''));
let random: () => number;
beforeEach(() => { random = createSeededRandom(SEED); });

describe('乱数の順番と回数', () => {
  it('掘り進める方式で迷路を作る', () => {
    expect({ maze: toLines(mazeService.create(15, random)), next: random() }).toMatchSnapshot();
  });

  it('Prim 法で迷路を作る', () => {
    expect({ maze: toLines(mazeService.createPrim(15, random)), next: random() }).toMatchSnapshot();
  });

  it('空きセルを並べ替える', () => {
    const cells = mazeService.getEmptyCells(mazeService.create(9, random), random);
    expect({ cells: cells.map(c => `${c.x},${c.y}`).join(' '), next: random() }).toMatchSnapshot();
  });
});
