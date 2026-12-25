/**
 * ゲーム開始時の配置が、乱数の順番と回数まで変わらないことのテスト
 */
import { createSeededRandom } from '../../../tests/seeded-random';
import type { Difficulty } from '../domain/types';
import { gameStateFactory } from './entity-factory';

afterEach(() => { jest.restoreAllMocks(); });

describe('乱数の順番と回数', () => {
  // HARD は乱数で迷路の作り方が変わるので、両方の作り方を通るよう種を複数にする
  it.each<[Difficulty, number]>([['EASY', 1], ['NORMAL', 1], ['HARD', 1], ['HARD', 2], ['HARD', 3]])(
    '%s・種 %i で始めた時の迷路と配置',
    (difficulty, seed) => {
      const random = createSeededRandom(seed);
      const hardUsesPrim = createSeededRandom(seed)() < 0.5;
      jest.spyOn(Math, 'random').mockImplementation(random);

      const g = gameStateFactory.create(difficulty);

      expect({
        hardUsesPrim,
        maze: g.maze.map(row => row.map(c => (c === 1 ? '#' : '.')).join('')),
        player: g.player,
        exit: g.exit,
        items: g.items.map(i => `${i.type}:${i.x},${i.y}`),
        enemies: g.enemies.map(e => `${e.type}:${e.x},${e.y},${e.dir}`),
        next: random(),
      }).toMatchSnapshot();
    },
  );
});
