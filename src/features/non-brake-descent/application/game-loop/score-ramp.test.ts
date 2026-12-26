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
});
