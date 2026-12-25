import { CONSTANTS } from './constants';
import { entityFactory } from './entities';
import { advancePuck, consumeShield, countDownInvisible, escapeToCenter, pullByMagnets } from './puck-motion';

const createGame = (is2v2 = false) => entityFactory.createGameState(() => 0.5, 0, CONSTANTS, undefined, is2v2);
const { WIDTH: W, HEIGHT: H } = CONSTANTS.CANVAS;

describe('パックの動き', () => {
  it('Speed を取った側の陣地では遅く、相手の陣地では速くなる', () => {
    const { effects } = createGame();
    effects.player.speed = { start: 0, duration: 1000 };
    const inOwnHalf = entityFactory.createPuck(300, H / 2 + 100, 0, 10);
    const inOtherHalf = entityFactory.createPuck(300, H / 2 - 100, 0, 10);
    advancePuck(inOwnHalf, effects, 500, CONSTANTS);
    advancePuck(inOtherHalf, effects, 500, CONSTANTS);
    expect(inOwnHalf.y).toBe(H / 2 + 105);
    expect(inOtherHalf.y).toBe(H / 2 - 85);
  });

  it('軌跡は16個まで残す', () => {
    const puck = entityFactory.createPuck(300, 300, 1, 0);
    for (let i = 0; i < 20; i++) advancePuck(puck, createGame().effects, 0, CONSTANTS);
    expect(puck.trail).toHaveLength(16);
    expect(puck.trail?.[15]).toEqual({ x: 319, y: 300 });
  });

  it('Magnet は、届く距離のパックだけを引き寄せる', () => {
    const game = createGame();
    game.effects.player.magnet = { start: 0, duration: 1000 };
    const near = entityFactory.createPuck(game.player.x, game.player.y - 100, 0, 0);
    const far = entityFactory.createPuck(game.player.x, game.player.y - 200, 0, 0);
    pullByMagnets(near, game, 500);
    pullByMagnets(far, game, 500);
    expect(near.vy).toBeGreaterThan(0);
    expect(far.vy).toBe(0);
  });

  it('見えないパックは、数え終わると見える', () => {
    const puck = { ...entityFactory.createPuck(0, 0), visible: false, invisibleCount: 2 };
    countDownInvisible(puck);
    expect(puck.visible).toBe(false);
    countDownInvisible(puck);
    expect(puck.visible).toBe(true);
  });

  it('止まったパックは中央へ向かい、中央にいれば横へ動く', () => {
    const atEdge = entityFactory.createPuck(W / 2, 100, 0, 0);
    const atCenter = entityFactory.createPuck(W / 2, H / 2, 0, 0);
    escapeToCenter(atEdge, CONSTANTS);
    escapeToCenter(atCenter, CONSTANTS);
    const speed = CONSTANTS.PHYSICS.MIN_SPEED * 2;
    expect([atEdge.vx, atEdge.vy]).toEqual([0, speed]);
    expect([atCenter.vx, atCenter.vy]).toEqual([speed, 0]);
  });
});

describe('シールド', () => {
  it.each([['cpu', 'enemy'], ['player', 'ally']] as const)('%s 側は %s の分から1枚ずつ使う', (side, mate) => {
    const { effects } = createGame(true);
    effects[side].shield = true;
    effects[mate]!.shield = true;
    expect(consumeShield(effects, side)).toBe(true);
    expect([effects[side].shield, effects[mate]!.shield]).toEqual([true, false]);
    expect(consumeShield(effects, side)).toBe(true);
    expect(consumeShield(effects, side)).toBe(false);
  });
});
