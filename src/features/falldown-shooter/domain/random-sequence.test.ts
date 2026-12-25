import { createSeededRandom } from '../../../tests/seeded-random';
import { createBlock, createGrid } from '../__tests__/helpers/factories';
import { blockDomain } from './block';
import { bulletDomain } from './bullet';
import { gameLogic } from './game-logic';
import type { BlockData } from './types';
import { pick, uid } from './utils';

// 種を固定した乱数での結果の記録。乱数を呼ぶ順番か回数が変わると、値がずれて失敗する
describe('乱数の順番と回数', () => {
  let random: () => number;

  beforeEach(() => {
    random = createSeededRandom(20261225);
    jest.spyOn(Math, 'random').mockImplementation(() => random());
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  const summarize = ({ id, x, y, shape, color, power }: BlockData): string =>
    [id, x, y, JSON.stringify(shape), color, power].join(' ');

  test('ブロックを続けて生成する（置き場所が無くなるまで）', () => {
    const blocks: BlockData[] = [];
    for (let i = 0; i < 16; i++) {
      blocks.push(blockDomain.create(Math.random, 12, blocks, 0.5));
    }
    expect({ blocks: blocks.map(summarize), next: random() }).toMatchSnapshot();
  });

  test('既定の確率で生成する', () => {
    const blocks = Array.from({ length: 10 }, () => blockDomain.create(Math.random, 12));
    expect({ blocks: blocks.map(summarize), next: random() }).toMatchSnapshot();
  });

  test('弾を作る', () => {
    const bullets = [
      bulletDomain.create(Math.random, 5, 10),
      ...bulletDomain.createSpread(Math.random, 5, 10, true),
      ...bulletDomain.createWithDownshot(Math.random, 5, 10, false),
      ...bulletDomain.createSpreadWithDownshot(Math.random, 5, 10, false),
    ];
    expect({ bullets, next: random() }).toMatchSnapshot();
  });

  test('弾・爆発・レーザーでブロックを分解する', () => {
    const block = createBlock({ x: 4, y: 5, shape: [[1, 1, 1], [0, 1, 0]], power: 'triple' });
    const bullet = { id: 'b', x: 5, y: 7, dx: 0, dy: -1, pierce: true };
    const shot = gameLogic.processBullets(Math.random, [bullet], [block], createGrid(), 12, 18, jest.fn());
    const exploded = gameLogic.applyExplosion(Math.random, 3, 5, [block], createGrid(), 12, 18);
    const lasered = gameLogic.applyLaserColumn(Math.random, 5, [block], createGrid());
    expect({
      shot: shot.blocks.map(summarize),
      exploded: exploded.blocks.map(summarize),
      lasered: lasered.blocks.map(summarize),
      next: random(),
    }).toMatchSnapshot();
  });

  test('ID と要素を選ぶ', () => {
    expect([uid(Math.random), pick(Math.random, [1, 2, 3, 4, 5]), uid(Math.random), pick(Math.random, ['a', 'b', 'c']), random()]).toMatchSnapshot();
  });
});
