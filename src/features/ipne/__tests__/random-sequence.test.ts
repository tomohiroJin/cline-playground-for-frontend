/**
 * 種を固定した乱数での結果の記録。乱数を呼ぶ順番か回数が変わると、値がずれて失敗する
 */
import { createSeededRandom } from '../../../tests/seeded-random';
import { tickGameState } from '../application/engine/tick-game-state';
import {
  createChargeEnemy,
  createEnemy,
  createPatrolEnemy,
  createRangedEnemy,
  createSpecimenEnemy,
} from '../domain/entities/enemy';
import { createTrap } from '../domain/entities/trap';
import { EnemyType } from '../domain/types/enemy';
import { TrapType } from '../domain/types/gimmicks';
import { SequentialIdGenerator } from '../infrastructure/id/sequential-id-generator';
import { MathRandomProvider } from '../infrastructure/random/random-provider';
import { aMap } from './builders/map-builder';
import { aPlayer } from './builders/player-builder';
import { createTestTickInput } from './helpers/scenario-helpers';

describe('乱数の順番と回数', () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('敵の動きとテレポート罠を、ゲームと同じ乱数で200msごとに進める', () => {
    const random = createSeededRandom(20261225);
    jest.spyOn(Math, 'random').mockImplementation(() => random());
    const idGen = new SequentialIdGenerator();
    // プレイヤーの近くを通る敵（追跡・突進）と、離れた敵（巡回のランダム移動）を混ぜる
    let input = createTestTickInput({
      map: aMap(30, 30).build(),
      player: { ...aPlayer().at(8, 8).build(), hp: 999, maxHp: 999 },
      enemies: [
        createPatrolEnemy(6, 6, idGen),
        createPatrolEnemy(24, 24, idGen),
        createPatrolEnemy(20, 22, idGen),
        createChargeEnemy(12, 8, idGen),
        createEnemy(EnemyType.BOSS, 8, 13, idGen),
        createRangedEnemy(14, 14, idGen),
        createSpecimenEnemy(5, 9, idGen),
      ],
      traps: [createTrap(TrapType.TELEPORT, 8, 8, idGen)],
      random: new MathRandomProvider(),
    });

    const log = Array.from({ length: 60 }, (_, i) => {
      const currentTime = 1000 + i * 200;
      const result = tickGameState({ ...input, currentTime });
      // 追跡を途切れさせるため、プレイヤーを行き来させる
      const player = i % 10 === 9 ? { ...result.player, x: i % 20 === 9 ? 27 : 8, y: 8 } : result.player;
      input = { ...input, ...result, player, currentTime };
      return `${player.x},${player.y} | ${result.enemies.map(e => `${e.x},${e.y},${e.state}`).join(' ')}`;
    });

    expect({ log, next: random() }).toMatchSnapshot();
  });
});
