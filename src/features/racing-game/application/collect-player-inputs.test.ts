// 自由対戦の入力収集のテスト

import { collectPlayerInputs } from './collect-player-inputs';
import { createTestPlayer, createTestTrackPoints } from '../__tests__/helpers/test-factories';

const NO_TOUCH = { L: false, R: false, D: false };
const pts = createTestTrackPoints(4);

/** 1人目（人間）の舵の向き。左 -1 / なし 0 / 右 1 */
const p1Steering = (mode: string, keys: Record<string, boolean>): number =>
  Math.sign(collectPlayerInputs([createTestPlayer()], keys, NO_TOUCH, mode, false, 0.5, pts)[0].rot);

describe('collectPlayerInputs', () => {
  it.each(['solo', 'cpu'])('%s では A / D でも ← / → でも曲がれる', (mode) => {
    expect(p1Steering(mode, { a: true })).toBe(-1);
    expect(p1Steering(mode, { d: true })).toBe(1);
    expect(p1Steering(mode, { ArrowLeft: true })).toBe(-1);
    expect(p1Steering(mode, { ArrowRight: true })).toBe(1);
  });

  it('2人対戦では ← / → は P2 だけを動かす', () => {
    const [p1, p2] = collectPlayerInputs(
      [createTestPlayer(), createTestPlayer({ name: 'P2' })],
      { ArrowLeft: true }, NO_TOUCH, '2p', false, 0.5, pts,
    );
    expect(p1.rot).toBe(0);
    expect(p2.rot).toBeLessThan(0);
  });

  it.each(['solo', 'cpu', '2p'])('%s では、タッチのドリフトボタンが P1 だけに効く', (mode) => {
    const [p1, p2] = collectPlayerInputs(
      [createTestPlayer(), createTestPlayer({ name: 'P2' })],
      {}, { L: false, R: true, D: true }, mode, false, 0.5, pts,
    );
    expect(p1.rot).toBeGreaterThan(0);
    expect(p1.handbrake).toBe(true);
    expect(p2.handbrake).toBe(false);
  });
});
