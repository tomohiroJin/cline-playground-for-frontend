import { GAME_BALANCE } from '../config/game-balance';
import { getPulse } from './layer-feature';

const { pulsePeriodMs, pulseBeatMs, pulseWarningMs } = GAME_BALANCE.layer;
const BEAT_START = pulsePeriodMs - pulseBeatMs;

describe('壁の脈', () => {
  it('静かな間・前ぶれ・光る間を繰り返す', () => {
    expect(getPulse('pulse', 0)).toEqual({ isBeating: false, glow: 0 });
    expect(getPulse('pulse', BEAT_START - pulseWarningMs / 2)).toMatchObject({ isBeating: false });
    expect(getPulse('pulse', BEAT_START - pulseWarningMs / 2).glow).toBeGreaterThan(0);
    expect(getPulse('pulse', BEAT_START)).toEqual({ isBeating: true, glow: 1 });
    expect(getPulse('pulse', pulsePeriodMs)).toEqual({ isBeating: false, glow: 0 });
  });

  it('脈のない層では、いつも静か', () => {
    expect(getPulse(undefined, BEAT_START)).toEqual({ isBeating: false, glow: 0 });
    expect(getPulse('seal', BEAT_START)).toEqual({ isBeating: false, glow: 0 });
  });
});
