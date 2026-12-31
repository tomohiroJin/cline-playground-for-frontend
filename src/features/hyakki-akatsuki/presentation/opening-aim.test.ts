import { openingAimOf } from './opening-aim';
import { nextAimOf } from '../domain/hints';
import { YOKAI_IDS } from '../domain/yokai';

const recordOf = (seen: ReadonlyArray<(typeof YOKAI_IDS)[number]>): Parameters<typeof openingAimOf>[0] => ({ seen, highScore: 0 });

describe('opening-aim（開幕に出す、今夜の当て）', () => {
  it('夜の終わりの「次の夜の当て」（nextAimOf）と同じ扇を、会える刻と歌の要否を添えて1行で言う', () => {
    expect(nextAimOf(['kasa', 'me', 'kitsune'])).toBe('wa');
    expect(openingAimOf(recordOf(['kasa', 'me', 'kitsune']))).toBe('今夜の当て ― 五番目の扇。子の刻、歌はなくても寄れる');
    expect(openingAimOf(recordOf(YOKAI_IDS.filter((yokai) => yokai !== 'kubi')))).toBe('今夜の当て ― 七番目の扇。丑の刻、歌のいる夜もある');
    expect(openingAimOf(recordOf(YOKAI_IDS.filter((yokai) => yokai !== 'nue')))).toBe('今夜の当て ― 十二番目の扇。寅の刻、歌わねば寄れない');
  });

  it('十二扇そろっていれば、一夜で十二扇の目標と、自己最高', () => {
    expect(openingAimOf(recordOf(YOKAI_IDS))).toBe('次は、一夜で十二扇。');
    expect(openingAimOf({ ...recordOf(YOKAI_IDS), bestNight: { memorized: 9, reach: 11 } })).toBe('次は、一夜で十二扇。一夜の自己最高 9／11');
  });
});
