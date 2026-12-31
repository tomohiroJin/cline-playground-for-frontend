import { CONFIG } from '../../domain/config';
import { speedDomain } from '../../domain/services/speed-service';
import { physics } from '../../domain/services/physics-service';
import { buildInputState, buildPlayer } from '../../__tests__/helpers/test-factories';
import type { InputState, RampDirection } from '../../domain/types';

const TWO_SECONDS = 120;
const NO_WALL = 200;

/** 坂の端に着かないように毎フレーム中央へ戻しながら進め、速度の値と、坂を下る向きに進んだ量を記録する */
const run = (input: InputState, dir: RampDirection, startSpeed: number, startVx = 0) => {
  let speed = startSpeed;
  let player = buildPlayer({ x: NO_WALL, vx: startVx });
  return Array.from({ length: TWO_SECONDS }, () => {
    const moved = physics.applyMovement({ ...player, x: NO_WALL }, input, speed, dir);
    speed = speedDomain.accelerate(speed, input.accel, physics.isBracing(input, dir));
    player = moved;
    return { speed, progress: (moved.x - NO_WALL) * dir };
  });
};

describe('踏ん張り（進む向きと逆の矢印）', () => {
  it.each<[string, RampDirection, Partial<InputState>]>([
    ['右へ下る坂で左', 1, { left: true }],
    ['左へ下る坂で右', -1, { right: true }],
    ['加速も一緒に押す', 1, { left: true, accel: true }],
  ])('%s: 2秒押し続けると速度の値が下がり、下限より遅くはならないこと', (_name, dir, keys) => {
    for (const startSpeed of [CONFIG.speed.min, 6, CONFIG.speed.highFrom, CONFIG.speed.max]) {
      const frames = run(buildInputState(keys), dir, startSpeed);
      const speeds = frames.map(({ speed }) => speed);
      expect(Math.max(...speeds)).toBeLessThanOrEqual(startSpeed);
      expect(speeds.at(-1)).toBe(CONFIG.speed.min);
      expect(Math.min(...frames.map(({ progress }) => progress))).toBeGreaterThanOrEqual(CONFIG.physics.minBraceProgress);
    }
  });

  it('前の坂での勢いが逆向きに残っていても、下限より遅くはならないこと', () => {
    const frames = run(buildInputState({ left: true }), 1, CONFIG.speed.min, -14);
    expect(Math.min(...frames.map(({ progress }) => progress))).toBeGreaterThanOrEqual(CONFIG.physics.minBraceProgress);
  });

  it('下る向きの矢印や、左右の同時押しでは、踏ん張らないこと', () => {
    expect(physics.isBracing(buildInputState({ right: true }), 1)).toBe(false);
    expect(physics.isBracing(buildInputState({ left: true, right: true }), 1)).toBe(false);
    expect(physics.isBracing(buildInputState(), 1)).toBe(false);
  });
});
