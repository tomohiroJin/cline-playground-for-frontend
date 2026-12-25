import { CONSTANTS } from './constants';
import { entityFactory } from './entities';
import { advancePuck, consumeShield, countDownInvisible, escapeToCenter, pullByMagnets, releaseFromWall, separateMergedPucks } from './puck-motion';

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

describe('マレットと壁に挟まれたパック', () => {
  const RADIUS = CONSTANTS.SIZES.MALLET;
  const distance = (a: { x: number; y: number }, b: { x: number; y: number }) => Math.hypot(a.x - b.x, a.y - b.y);

  it('壁に沿って、マレットに触れない所まで逃げる', () => {
    const mallet = { x: 47, y: 900 };
    const puck = entityFactory.createPuck(-17, 905, -8, 0);
    releaseFromWall(puck, mallet, RADIUS, false, CONSTANTS);
    expect(puck.x).toBe(26);
    expect(puck.y).toBeGreaterThan(900);
    expect(distance(puck, mallet)).toBeCloseTo(64);
    expect([puck.vx, puck.vy]).toEqual([0, 8]);
  });

  it('隅では、フィールドの中へ向かう側へ逃げる', () => {
    const mallet = { x: 47, y: H - 47 };
    const puck = entityFactory.createPuck(2, H - 2, -5, 5);
    releaseFromWall(puck, mallet, RADIUS, false, CONSTANTS);
    expect(puck.x).toBe(26);
    expect(puck.y).toBeLessThan(mallet.y);
    expect(puck.vy).toBeLessThan(0);
  });

  it('挟まれていないパックと、ゴールへ入るパックは動かさない', () => {
    const away = entityFactory.createPuck(10, 300, -8, 0);
    const intoGoal = entityFactory.createPuck(W / 2, H + 17, 0, 8);
    releaseFromWall(away, { x: 100, y: 300 }, RADIUS, false, CONSTANTS);
    releaseFromWall(intoGoal, { x: W / 2, y: H - 47 }, RADIUS, true, CONSTANTS);
    expect(away).toMatchObject({ x: 10, y: 300, vx: -8 });
    expect(intoGoal).toMatchObject({ x: W / 2, y: H + 17, vy: 8 });
  });
});

describe('重なったパック', () => {
  it('位置と速さがそろったパックだけを離し、速さの大きさは変えない', () => {
    const pucks = [0, 1, 2].map(() => entityFactory.createPuck(300, 800, 0, -10));
    separateMergedPucks(pucks, CONSTANTS);
    expect(pucks[0]).toMatchObject({ x: 300, y: 800, vx: 0, vy: -10 });
    expect(new Set(pucks.map(p => p.x.toFixed(2))).size).toBe(3);
    for (const p of pucks) expect(Math.hypot(p.vx, p.vy)).toBeCloseTo(10);
  });

  it.each([
    ['左の壁ぎわを上へ', 26, 800, 0, -10, 1],
    ['左の壁ぎわを下へ', 26, 800, 0, 10, 1],
    ['右の壁ぎわを上へ', W - 26, 800, 0, -10, -1],
  ])('%s動くときは、中央の側へ離す', (_label, x, y, vx, vy, side) => {
    const pucks = [entityFactory.createPuck(x, y, vx, vy), entityFactory.createPuck(x, y, vx, vy)];
    separateMergedPucks(pucks, CONSTANTS);
    expect(Math.sign(pucks[1].x - x)).toBe(side);
    expect(Math.sign(pucks[1].vx)).toBe(side);
  });

  it('向きが同じで速さだけ違うパックも離す', () => {
    const pucks = [entityFactory.createPuck(26, 800, 0, -33), entityFactory.createPuck(26, 800, 0, -30)];
    separateMergedPucks(pucks, CONSTANTS);
    expect(pucks[1].x).toBeGreaterThan(26);
  });

  it('すれ違うだけのパックと、並んで飛ぶパックは動かさない', () => {
    const pucks = [
      entityFactory.createPuck(300, 800, 0, -10),
      entityFactory.createPuck(300, 800, 10, 0),
      entityFactory.createPuck(305, 800, 0, -10),
    ];
    const before = pucks.map(p => ({ ...p }));
    separateMergedPucks(pucks, CONSTANTS);
    expect(pucks).toEqual(before);
  });
});
