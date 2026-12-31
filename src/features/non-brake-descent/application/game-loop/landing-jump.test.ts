import { CONFIG } from '../../domain/config';
import { OBSTACLE_TYPE } from '../../domain/constants';
import { physics } from '../../domain/services/physics-service';
import { speedDomain } from '../../domain/services/speed-service';
import { buildInputState, buildObstacle, buildPlayer, buildRamp } from '../../__tests__/helpers/test-factories';
import type { Obstacle, Player } from '../../domain/types';
import { collidePlayer } from './collide-player';
import { movePlayer } from './move-player';

const WIDTH = CONFIG.screen.width;
const IGNORE = { onDie: jest.fn(), onScore: jest.fn(), onEffect: jest.fn(), onEnemyKill: jest.fn(), onBounce: jest.fn(), onNearMiss: jest.fn() };

/** 坂の端に着地する直前から、指定したフレームだけジャンプを押して進める。次の坂の最も手前の障害物を越えたか */
const clearsFirstObstacle = (type: Obstacle['t'], speed: number, pressAt: number): boolean => {
  const ramps = [buildRamp(), buildRamp({ dir: -1, obs: [buildObstacle({ t: type, pos: 0.2 })] }), buildRamp()];
  const passedObstacles = new Set<string>();
  const nearObstacles = new Set<string>();
  // 次のフレーム（0）で、坂の端に着地する
  let player: Player = buildPlayer({ x: WIDTH - CONFIG.player.moveMargin, y: -1, vy: 7, jumping: true, onGround: false });
  for (let frame = 0; frame < 200 && player.ramp < 2; frame++) {
    const input = buildInputState({ jump: frame === pressAt, jumpPressed: frame === pressAt });
    const ramp = ramps[player.ramp];
    player = movePlayer(player, ramp, { input, speed, effect: { timer: 0 }, ramps, screenWidth: WIDTH }).player;
    if (frame === 0) expect(player).toMatchObject({ ramp: 1, jumping: false });
    const context = { rank: speedDomain.getRank(speed), godMode: false, frame, screenWidth: WIDTH, passedObstacles, nearObstacles };
    const next = collidePlayer(player, ramps[player.ramp], context, IGNORE);
    if (!next) return false;
    player = next;
  }
  return player.ramp === 2;
};

describe('坂の端に着地した直後のジャンプ', () => {
  const speeds = Array.from({ length: 22 }, (_, i) => CONFIG.speed.min + i * 0.5);

  it.each([OBSTACLE_TYPE.ROCK, OBSTACLE_TYPE.HOLE_L])('速度 3.5〜14 のどれでも、次の坂の最も手前にある %s を越えられること', type => {
    expect(speeds.at(-1)).toBe(CONFIG.speed.max);
    // 着地の直前に押したジャンプと、着地した次のフレームに押したジャンプのどちらでも
    for (const pressAt of [0, 1]) {
      expect(speeds.filter(speed => !clearsFirstObstacle(type, speed, pressAt))).toEqual([]);
    }
  });

  it('跳ばなければ当たる配置であること', () => {
    expect(speeds.filter(speed => clearsFirstObstacle(OBSTACLE_TYPE.ROCK, speed, -1))).toEqual([]);
  });
});

describe('ジャンプの先行入力', () => {
  /** 着地の指定フレーム前の、空中にいるプレイヤー */
  const airborne = (framesToLand: number): Player => {
    let player = buildPlayer({ x: 60 });
    player = physics.applyJump(player, buildInputState({ jump: true, jumpPressed: true }), undefined, 0).player;
    let landing = 0;
    for (let p = player; p.jumping; landing++) p = physics.applyJump(p, buildInputState(), undefined, 0).player;
    for (let i = 0; i < landing - framesToLand; i++) player = physics.applyJump(player, buildInputState(), undefined, 0).player;
    return player;
  };

  /** 着地の指定フレーム前に押して、着地した次のフレームに跳ぶか */
  const jumpsAfterLanding = (pressBefore: number, held: boolean): boolean => {
    let player = airborne(pressBefore);
    for (let i = 0; i < pressBefore; i++) {
      player = physics.applyJump(player, buildInputState({ jump: held || i === 0, jumpPressed: i === 0 && !held }), undefined, 0).player;
    }
    expect(player.jumping).toBe(false);
    return physics.applyJump(player, buildInputState({ jump: held }), undefined, 0).didJump;
  };

  it('着地の少し前に押したジャンプは、着地してすぐ跳ぶこと', () => {
    expect(jumpsAfterLanding(CONFIG.jump.bufferFrames - 1, false)).toBe(true);
  });

  it('早すぎるジャンプは、覚えておかないこと', () => {
    expect(jumpsAfterLanding(CONFIG.jump.bufferFrames + 2, false)).toBe(false);
  });

  it('押しっぱなしは、着地してすぐには跳ばないこと', () => {
    expect(jumpsAfterLanding(5, true)).toBe(false);
  });

  it('着地したフレームで接地に戻ること', () => {
    expect(physics.applyJump(airborne(1), buildInputState(), undefined, 0).player).toMatchObject({ jumping: false, onGround: true });
  });
});
