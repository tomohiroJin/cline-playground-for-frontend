/**
 * KEYS & ARMS — 乱数の順番と回数のテスト
 *
 * 種を固定した乱数での結果の記録。乱数を呼ぶ順番か回数が変わると、値がずれて失敗する。
 */
import { createSeededRandom } from '../../../../tests/seeded-random';
import { createRng } from '../../domain/math';
import { createTestEngine } from '../helpers/test-engine';

describe('乱数の順番と回数', () => {
  let random: () => number;

  beforeEach(() => {
    random = createSeededRandom(20261225);
    jest.spyOn(Math, 'random').mockImplementation(() => random());
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('乱数の補助関数', () => {
    const { rng, rngInt, rngSpread, shuffle } = createRng(Math.random);
    const rounds = Array.from({ length: 6 }, () => [
      rng(), rng(10, 20), rngInt(-2, 2), rngSpread(1.5), shuffle([1, 2, 3, 4, 5]).join(''),
    ]);
    expect({ rounds, next: random() }).toMatchSnapshot();
  });

  const KEYS = ['ArrowRight', 'z', 'ArrowDown', 'z', 'z', 'ArrowLeft', 'ArrowUp', 'z'];

  /** 決まった順にキーを押しながら進め、40ティックごとに記録する */
  const play = (stage: 'cave' | 'prairie' | 'boss', loop: number) => {
    const engine = createTestEngine();
    engine.startGame();
    const { game } = engine;
    game.loop = loop;
    game.maxHp = 99;
    game.hp = 99;
    engine.nav[stage]();
    if (stage === 'boss') game.bos.bossAnger = 5;

    return Array.from({ length: 30 }, (_, step) => {
      for (let i = 0; i < 40; i++) {
        if (i % 10 === 0) engine.pressKeyAndTick(KEYS[(step * 4 + i / 10) % KEYS.length]);
        else engine.gameTick();
        if (stage === 'cave' && game.state === 'cave') engine['cave'].draw();
      }
      const { cav, grs, bos } = game;
      return {
        state: `${game.state} hp${game.hp} score${game.score} beat${game.beatNum}`,
        cave: stage === 'cave' && JSON.stringify([cav.dust[0], cav.sparks[0] ?? null, cav.drips.length, cav.sparks.length, cav.smoke.length]),
        prairie: stage === 'prairie' && grs.ens.map(e => `${e.lane},${e.step},${e.beh},${e.shiftDir}`).join(' '),
        boss: stage === 'boss' && JSON.stringify([bos.armStage, bos.armSpeed, bos.armRestT, bos.rageWave]),
        next: random(),
      };
    });
  };

  it.each([
    ['cave', 1],
    ['prairie', 1],
    ['prairie', 3],
    ['boss', 1],
    ['boss', 3],
  ] as const)('%s（%d周目）を決まった操作で進める', (stage, loop) => {
    expect(play(stage, loop)).toMatchSnapshot();
  });
});
