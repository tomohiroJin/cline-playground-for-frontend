import { createSeededRandom } from '../../../tests/seeded-random';
import { enemyAi } from './enemy-ai';
import { entityFactory } from './entity-factory';
import { createInitialGameState, createInitialUiState } from './initial-state';
import { updateFrame } from './game-logic';
import { createBulletsForWeapon, createChargedShot } from './weapon';
import type { EnemyType, WeaponType } from './types';

const START = new Date('2026-12-25T01:02:03.456Z').getTime();
const WEAPONS: readonly WeaponType[] = ['torpedo', 'sonarWave', 'bioMissile'];

// 種を固定した乱数と時計での結果の記録。乱数を呼ぶ順番か回数が変わると、値がずれて失敗する
describe('乱数の順番と回数', () => {
  let random: () => number;

  beforeEach(() => {
    random = createSeededRandom(20261225);
    jest.spyOn(Math, 'random').mockImplementation(() => random());
    jest.useFakeTimers({ now: START });
  });

  afterEach(() => {
    jest.useRealTimers();
    jest.restoreAllMocks();
  });

  /** 位置を短く書く */
  const at = ({ x, y }: { x: number; y: number }): string => `${x.toFixed(3)},${y.toFixed(3)}`;

  it.each([1, 2, 3, 4, 5])('ステージ%d を遊ぶ（ボスまで）', stage => {
    const gd = createInitialGameState();
    let ui = { ...createInitialUiState(), stage, score: 100000, lives: 999, power: 5, weaponType: WEAPONS[stage % 3] };
    const log: string[] = [];

    for (let frame = 0; frame < 2400; frame++) {
      const now = START + frame * 16;
      jest.setSystemTime(now);
      if (frame % 20 === 0) gd.bullets.push(...createBulletsForWeapon(Math.random, gd.player.x, gd.player.y, ui.weaponType, ui.power, false));
      if (frame % 300 === 0) gd.bullets.push(...createChargedShot(Math.random, gd.player.x, gd.player.y, ui.weaponType));
      const result = updateFrame(Math.random, gd, ui, now, () => {});
      ui = { ...ui, ...result.uiState };
      if (frame % 60 === 0 || result.event !== 'none') {
        log.push([
          `${frame} ${result.event} stage${ui.stage} score${ui.score} lives${ui.lives} next${random().toFixed(6)}`,
          `敵 ${gd.enemies.slice(0, 4).map(e => `${e.enemyType}${e.bossPhase}@${at(e)}`).join(' ')}`,
          `弾${gd.enemyBullets.length} ${gd.enemyBullets.slice(-2).map(at).join(' ')}`,
          `物 ${gd.items.map(i => i.itemType).join(' ')} 泡${gd.bubbles.length} 粒${gd.particles.length} 柱${gd.thermalVents.map(v => v.x.toFixed(3)).join(' ')}`,
        ].join(' | '));
      }
    }

    expect(log).toMatchSnapshot();
  });

  it('ボスと中ボスの弾', () => {
    const bosses = ['boss', 'boss1', 'boss2', 'boss3', 'boss4', 'boss5', 'midboss1', 'midboss2', 'midboss3', 'midboss4', 'midboss5'] as const;
    const log = bosses.flatMap((type: EnemyType) => [1, 2, 3].flatMap(bossPhase => [0, 3000, 6000, 9000].map(offset => {
      jest.setSystemTime(START + offset);
      const boss = { ...entityFactory.enemy(Math.random, type, 300, 120), bossPhase };
      const bullets = enemyAi.createBullets(Math.random, boss, { x: 420, y: 800 }, Date.now());
      return `${type} ${bossPhase} ${bullets.map(b => `${(b.id % 1).toFixed(3)}:${b.x},${b.y},${b.vx.toFixed(3)},${b.vy.toFixed(3)}`).join(' ')}`.slice(0, 200);
    })));

    expect({ log, next: random() }).toMatchSnapshot();
  });

  it('弾・敵・アイテム・粒子・泡を作る', () => {
    const { id: enemyId, movementPattern } = entityFactory.enemy(Math.random, 'basic', 1, 2);
    const particle = entityFactory.particle(Math.random, 1, 2);
    const fixed = entityFactory.particle(Math.random, 1, 2, { color: '#000', velocity: { x: 1, y: 2 } });
    const bubble = entityFactory.bubble(Math.random);
    const item = entityFactory.item(Math.random, 1, 2, 'power');
    const pick = ({ id, x, y }: { id: number; x: number; y: number }) => [id % 1, x, y];

    expect({
      enemy: [enemyId % 1, movementPattern],
      particle: [...pick(particle), particle.vx, particle.vy, particle.size],
      fixed: [...pick(fixed), fixed.size],
      bubble: [...pick(bubble), bubble.size, bubble.speed, bubble.opacity],
      item: pick(item),
      next: random(),
    }).toMatchSnapshot();
  });
});
