import { CONFIG } from '../../domain/config';
import { scoreRamp } from './score-ramp';

describe('scoreRamp', () => {
  it('速さが足りないときは基本点だけで、コンボが切れること', () => {
    expect(scoreRamp(4, 3, 50)).toEqual({
      points: CONFIG.score.rampBase,
      basePoints: CONFIG.score.rampBase,
      comboPoints: 0,
      combo: 0,
      comboTimer: 0,
      showsCombo: false,
    });
  });

  it('コンボの1回目は基本点だけで、演出を出さないこと', () => {
    expect(scoreRamp(12, 0, 0)).toEqual({
      points: CONFIG.score.rampBase * 3,
      basePoints: CONFIG.score.rampBase * 3,
      comboPoints: 0,
      combo: 1,
      comboTimer: CONFIG.combo.timeout,
      showsCombo: false,
    });
  });

  it('続けて下りるとボーナスが付き、演出を出すこと', () => {
    expect(scoreRamp(12, 1, 10)).toEqual({
      points: 450,
      basePoints: 300,
      comboPoints: 150,
      combo: 2,
      comboTimer: CONFIG.combo.timeout,
      showsCombo: true,
    });
  });

  /** 坂を順に下りたときの得点の合計。速度は、坂ごとに決めた並びを繰り返す */
  const descend = (speeds: readonly number[], count: number): number => {
    let total = 0;
    let combo = 0;
    for (let i = 0; i < count; i++) {
      const gained = scoreRamp(speeds[i % speeds.length], combo, CONFIG.combo.timeout);
      total += gained.points;
      combo = gained.combo;
    }
    return total;
  };

  it('半分の坂だけ HIGH に踏み込むと、MID に留まり続けるより 1.3 倍以上の得点になること', () => {
    const alwaysMid = descend([9.2], 60);
    expect(descend([10.5, 9.2], 60)).toBeGreaterThan(alwaysMid * 1.3);
    // 敵の坂が続いても、直前に伸ばした分が残る
    expect(descend([10.5, 10.5, 9.2, 9.2], 60)).toBeGreaterThan(alwaysMid * 1.3);
  });
});
