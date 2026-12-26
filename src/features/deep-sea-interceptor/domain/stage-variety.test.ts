import { BIOLUMINESCENCE_COLOR, BIOLUMINESCENCE_DURATION_MS, CONFIG, MINE_MAX_COUNT, MINE_SAFE_DISTANCE } from './constants';
import { createSeededRandom } from '../../../tests/seeded-random';
import { distance } from './collision';
import { entityFactory } from './entity-factory';
import { updateFrame } from './game-logic';
import { buildGameState, buildParticle, buildUiState } from '../test-factories';

const NOW = 1_000_000;
const noSound = () => {};
/** 敵の出現や粒子が混ざらない乱数 */
const quiet = () => 0.99;

describe('撃つ敵の弾の形', () => {
  /** 真下の自機に向けて撃たせ、弾の数と向きと速さを返す */
  const shoot = (stage: number) => {
    const gd = buildGameState({
      player: { x: 400, y: 700 },
      gameStartTime: NOW,
      enemies: [{ ...entityFactory.enemy(quiet, 'shooter', 400, 200), speed: 0 }],
    });
    updateFrame(quiet, gd, buildUiState({ stage }), NOW, noSound);
    return gd.enemyBullets.map(({ vx, vy }) => ({ vx, vy }));
  };

  it('ステージ3は3方向、4は全方向、5は両脇の2発で、互いに違うこと', () => {
    const [three, four, five] = [3, 4, 5].map(shoot);
    expect(three).toHaveLength(3);
    expect(four).toHaveLength(6);
    expect(four.some(b => b.vy < 0)).toBe(true);
    expect(five).toHaveLength(2);
    // 真ん中が空いていて、動かなければ両脇を抜ける
    expect(five[0].vx * five[1].vx).toBeLessThan(0);
  });

  it('ステージ2は自機狙いの1発のままであること', () => {
    const [bullet, ...rest] = shoot(2);
    expect(rest).toHaveLength(0);
    expect(Math.abs(bullet.vx)).toBeLessThan(0.1);
    expect(Math.hypot(bullet.vx, bullet.vy)).toBeCloseTo(4.5);
  });
});

describe('機雷', () => {
  it('長く放っておいても画面の外へ出ず、上限の数を超えないこと', () => {
    const random = createSeededRandom(269);
    const gd = buildGameState({ gameStartTime: NOW });
    const first = entityFactory.enemy(random, 'mine', 90, 150);
    gd.enemies.push(first);
    let ui = buildUiState({ stage: 2, lives: 9999 });
    for (let frame = 0; frame < 60 * 60; frame++) {
      ui = updateFrame(random, gd, ui, NOW + frame * 16, noSound).uiState;
    }
    const mines = gd.enemies.filter(e => e.enemyType === 'mine');
    expect(mines).toHaveLength(MINE_MAX_COUNT);
    expect(mines[0]).toMatchObject({ id: first.id, x: 90, y: 150 });
    for (const { x, y } of mines) {
      expect(x).toBeGreaterThan(0);
      expect(x).toBeLessThan(CONFIG.canvas.width);
      expect(y).toBeGreaterThan(0);
      expect(y).toBeLessThan(CONFIG.canvas.height);
    }
  });

  it('自機のすぐそばには出ないこと', () => {
    const random = createSeededRandom(1);
    const player = { x: 400, y: 350 };
    let spawned = 0;
    for (let i = 0; i < 100; i++) {
      const gd = buildGameState({ player: { ...player }, gameStartTime: NOW });
      updateFrame(random, gd, buildUiState({ stage: 2 }), 3000 * 400, noSound);
      for (const mine of gd.enemies) {
        spawned++;
        expect(distance(mine, player)).toBeGreaterThanOrEqual(MINE_SAFE_DISTANCE);
      }
    }
    expect(spawned).toBeGreaterThan(0);
  });
});

describe('発光プランクトン', () => {
  it('触れると暗闇が晴れ、触れ直すと延び、時間がたつと暗闇に戻ること', () => {
    const gd = buildGameState({ gameStartTime: NOW });
    const touch = (now: number) => {
      gd.particles = [buildParticle({ ...gd.player, color: BIOLUMINESCENCE_COLOR })];
      updateFrame(quiet, gd, buildUiState({ stage: 4 }), now, noSound);
      gd.particles = [];
    };
    const wait = (now: number) => updateFrame(quiet, gd, buildUiState({ stage: 4 }), now, noSound);

    wait(NOW);
    expect(gd.luminescence).toBe(false);
    touch(NOW + 100);
    expect(gd.luminescence).toBe(true);
    touch(NOW + 3000);
    wait(NOW + 3000 + BIOLUMINESCENCE_DURATION_MS);
    expect(gd.luminescence).toBe(true);
    wait(NOW + 3001 + BIOLUMINESCENCE_DURATION_MS);
    expect(gd.luminescence).toBe(false);
  });
});
