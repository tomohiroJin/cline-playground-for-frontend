/**
 * コースごとのドリフトのしやすさ
 *
 * シティとスノーは路面が滑り、ドリフト中に車が横へ大きく流れるので、同じ操作でも内側へ深く切り込める。
 */
import { movePlayer, toMoveInput } from '../../domain/player/player';
import { computeAllCardEffects } from '../../domain/card/card-effect';
import { PLAYER } from '../../domain/player/constants';
import { getCourseEffect } from '../../domain/track/course-effect';
import { createTestPlayer } from '../helpers/test-factories';

/** 壁に当たらない広い路面 */
const ROAD = [{ x: 0, y: 0 }, { x: 10_000, y: 0 }, { x: 10_000, y: 10_000 }, { x: 0, y: 10_000 }];

/** 右へ1秒ドリフトした車（舵の角度は変えず、横への流れだけを見る） */
const driftForOneSecond = (deco: string, handbrake = true) => {
  const { driftAngleBonus } = getCourseEffect(deco);
  let player = createTestPlayer({ x: 100, y: 0, angle: 0, speed: 1 });
  for (let i = 0; i < 60; i++) {
    player = movePlayer(player, 3, ROAD, 500, toMoveInput(
      handbrake, PLAYER.TURN_RATE, computeAllCardEffects([]), driftAngleBonus,
    )).player;
  }
  return player;
};

describe('コースごとのドリフトのしやすさ', () => {
  it('同じ操作なら、フォレスト < シティ < スノー の順に内側へ切り込む', () => {
    const [forest, city, snow] = ['forest', 'city', 'snow'].map(deco => driftForOneSecond(deco).y);
    expect(city).toBeGreaterThan(forest * 1.1);
    expect(snow).toBeGreaterThan(city * 1.1);
  });

  it('ドリフトしなければ、コースによる違いは無い', () => {
    expect(driftForOneSecond('snow', false)).toEqual(driftForOneSecond('forest', false));
  });

  it('左へのドリフトでも、滑る角度は同じだけ増える', () => {
    const slip = (steering: number) => movePlayer(
      createTestPlayer({ x: 100, y: 0, angle: 0, speed: 1 }), 3, ROAD, 500,
      { handbrake: true, steering, driftAngleBonus: 0.2 },
    ).player.drift.slipAngle;
    expect(slip(-1)).toBeCloseTo(-slip(1));
  });
});
