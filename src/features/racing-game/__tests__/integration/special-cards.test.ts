// 説明に書かれた特殊な効果が、レースの進行の中で働くことのテスト

import { ALL_CARDS } from '../../domain/card/card-catalog';
import { computeAllCardEffects, isSlipstreaming } from '../../domain/card/card-effect';
import { handleCollision } from '../../domain/race/collision';
import { movePlayer, toMoveInput } from '../../domain/player/player';
import { DRIFT, PLAYER_PHYSICS } from '../../domain/player/constants';
import { GAME } from '../../domain/race/constants';
import type { Player } from '../../domain/player/types';
import { createTestPlayer } from '../helpers/test-factories';

const BASE_SPEED = 3;
/** 長い直線を持つコース（x 軸の正の向きへ走る） */
const track = [{ x: 0, y: 0 }, { x: 4000, y: 0 }, { x: 4000, y: 1000 }, { x: 0, y: 1000 }];

const cardEffect = (id: string) => {
  const card = ALL_CARDS.find(c => c.id === id);
  if (!card) throw new Error(`カード ${id} がありません`);
  return { ...card.effect };
};

/** ゲームのループと同じ順で、カードの効果を計算して1フレーム進める */
const step = (p: Player, control: { handbrake?: boolean; steering?: number } = {}, rival?: Player) => {
  const effects = computeAllCardEffects(p.activeCards, {
    elapsedSec: p.cardElapsed,
    slipstreaming: rival !== undefined && isSlipstreaming(p, rival),
  });
  return movePlayer(p, BASE_SPEED * effects.speedMul, track, GAME.TRACK_WIDTH,
    toMoveInput(control.handbrake ?? false, control.steering ?? 0, effects));
};

const run = (p: Player, frames: number, control?: { handbrake?: boolean; steering?: number }): Player => {
  let current = p;
  for (let i = 0; i < frames; i++) current = step(current, control).player;
  return current;
};

const withCard = (id: string, overrides: Partial<Player> = {}) =>
  createTestPlayer({ x: 500, y: 0, activeCards: [cardEffect(id)], ...overrides });

describe('ロケットスタート', () => {
  it('カードを使ってから3秒間だけ速度が 30% 上がる', () => {
    const start = withCard('SPD_04');
    expect(step(start).velocity).toBeCloseTo(BASE_SPEED * 1.3);
    expect(step(run(start, 175)).velocity).toBeCloseTo(BASE_SPEED * 1.3);
    expect(step(run(start, 185)).velocity).toBeCloseTo(BASE_SPEED);
  });
});

describe('スリップストリーム', () => {
  const me = withCard('SPD_03');

  it.each<[string, Partial<Player>, number]>([
    ['相手のすぐ後ろでは 10% 速くなる', { x: 550, y: 0 }, 1.1],
    ['相手の前では速くならない', { x: 450, y: 0 }, 1],
    ['相手の真横では速くならない', { x: 500, y: 40 }, 1],
    ['離れた相手の後ろでは速くならない', { x: 600, y: 0 }, 1],
  ])('%s', (_name, rival, expected) => {
    expect(step(me, {}, createTestPlayer(rival)).velocity).toBeCloseTo(BASE_SPEED * expected);
  });

  it('相手がいないソロでは速くならない', () => {
    expect(step(me).velocity).toBeCloseTo(BASE_SPEED);
  });
});

describe('ドリフトマスター', () => {
  const slow = DRIFT.MIN_SPEED * 0.85;
  const control = { handbrake: true, steering: 1 };

  it('最低速度の 80% からドリフトを始められる', () => {
    expect(step(withCard('HDL_02', { speed: slow }), control).player.drift.active).toBe(true);
    expect(step(withCard('HDL_02', { speed: DRIFT.MIN_SPEED * 0.75 }), control).player.drift.active).toBe(false);
  });

  it('カードが無ければ、同じ速度では始められない', () => {
    expect(step(createTestPlayer({ x: 500, y: 0, speed: slow }), control).player.drift.active).toBe(false);
  });
});

describe('エアロパーツ', () => {
  it('ドリフトで曲がっている間の減速が 30% 小さくなる', () => {
    const control = { handbrake: true, steering: 1 };
    const normalLoss = 1 - step(createTestPlayer({ x: 500, y: 0 }), control).player.speed;
    const aeroLoss = 1 - step(withCard('HDL_03'), control).player.speed;
    expect(normalLoss).toBeGreaterThan(0);
    expect(aeroLoss).toBeCloseTo(normalLoss * 0.7);
  });
});

describe('リカバリーブースト', () => {
  /** 壁の外へ出る直前の位置から、壁へ向かって1フレーム進める */
  const hitWall = (activeCards: Player['activeCards']) =>
    step(createTestPlayer({ x: 500, y: GAME.TRACK_WIDTH - 1, angle: Math.PI / 2, activeCards }));

  it('壁に当たったあと、0.3秒だけ加速する', () => {
    const boosted = hitWall([cardEffect('DEF_03')]);
    const normal = hitWall([]);
    expect(boosted.wallHit).toBe(true);

    const first = step(boosted.player).velocity - step(normal.player).velocity;
    expect(first).toBeCloseTo(BASE_SPEED * 0.15);

    const after = Math.ceil(0.3 / PLAYER_PHYSICS.FRAME_DT) + 1;
    expect(step(run(boosted.player, after)).velocity).toBeCloseTo(step(run(normal.player, after)).velocity);
  });

  it('壁に当たっていなければ加速しない', () => {
    expect(step(withCard('DEF_03')).velocity).toBeCloseTo(BASE_SPEED);
  });
});

describe('シールド（車との衝突）', () => {
  const drift = { active: true, duration: 1, slipAngle: 0.3, boostRemaining: 0, boostPower: 0 };

  it('シールドを1つ使い、押されずドリフトも切れない。相手だけが押される', () => {
    const me = createTestPlayer({ x: 100, y: 0, shieldCount: 1, drift });
    const rival = createTestPlayer({ x: 115, y: 0, drift });

    const result = handleCollision(me, rival, GAME.COLLISION_DIST)!;

    expect(result.player1).toMatchObject({ x: 100, y: 0, shieldCount: 0, drift });
    expect(result.player2.x).toBeCloseTo(125);
    expect(result.player2.drift.active).toBe(false);
  });

  it('シールドが無ければ、これまでどおり半分ずつ押される', () => {
    const result = handleCollision(
      createTestPlayer({ x: 100, y: 0 }), createTestPlayer({ x: 115, y: 0 }), GAME.COLLISION_DIST)!;
    expect(result.player1.x).toBeCloseTo(95);
    expect(result.player2.x).toBeCloseTo(120);
  });
});
