// CPU がカードを選ぶための評価のテスト

import { ALL_CARDS } from './card-catalog';
import { createDraftSituation, evaluateCard, type DraftSituation } from './card-evaluation';
import { COURSES } from '../track/course';
import { createTestPlayer } from '../../__tests__/helpers/test-factories';

const card = (id: string) => ALL_CARDS.find(c => c.id === id)!;
const LEADING: DraftSituation = { cornering: 0, lapSec: 13, behind: false, rivalDistance: 500 };
const score = (id: string, situation: Partial<DraftSituation> = {}) =>
  evaluateCard(card(id), { ...LEADING, ...situation });

describe('evaluateCard', () => {
  it('レアリティではなく、速くなる量で比べる（ニトロ R > オーバードライブ SSR > ターボ SR）', () => {
    expect(score('SPD_01')).toBeGreaterThan(score('SPD_05'));
    expect(score('SPD_05')).toBeGreaterThan(score('SPD_02'));
  });

  it('スリップストリームは、相手のすぐ後ろにいる時だけ高い', () => {
    const chasing = { behind: true, rivalDistance: 100 };
    expect(score('SPD_03', chasing)).toBeGreaterThan(score('DEF_02', chasing));
    expect(score('SPD_03')).toBe(0);
    expect(score('SPD_03', { behind: true, rivalDistance: 500 })).toBeLessThan(score('SPD_03', chasing));
  });

  it('3秒だけ効くロケットスタートは、1周が短いほど高い', () => {
    expect(score('SPD_04', { lapSec: 9 })).toBeGreaterThan(score('SPD_04', { lapSec: 20 }));
    expect(score('SPD_04', { lapSec: 2 })).toBeCloseTo(0.3); // 1周より長くは効かない
  });

  it.each(['HDL_01', 'HDL_02', 'HDL_04', 'DEF_01', 'DEF_02'])('%s は、曲がりの多いコースほど高い', (id) => {
    expect(score(id, { cornering: 1 })).toBeGreaterThan(score(id, { cornering: 0 }));
  });

  it('シールドは、相手とぶつかりそうな時に高い', () => {
    expect(score('DEF_02', { rivalDistance: 50 })).toBeGreaterThan(score('DEF_02'));
  });

  it('ワイルドカードは、ほかの札の平均2枚分とみなす', () => {
    const others = ALL_CARDS.filter(c => c.id !== 'SPC_03').map(c => evaluateCard(c, LEADING));
    expect(score('SPC_03')).toBeCloseTo(2 * others.reduce((a, b) => a + b, 0) / others.length);
  });
});

describe('createDraftSituation', () => {
  const points = COURSES[0].points;

  it('順位・相手との距離・直前の周の時間を読み取る', () => {
    const self = createTestPlayer({ x: 0, y: 0, progress: 16, lapTimes: [15_000, 12_000] });
    const rival = createTestPlayer({ x: 30, y: 40, progress: 17 });
    expect(createDraftSituation(self, rival, points)).toMatchObject({ lapSec: 12, behind: true, rivalDistance: 50 });
    expect(createDraftSituation(rival, self, points).behind).toBe(false);
  });

  it('曲がりの多いコースほど cornering が大きい', () => {
    const cornering = (i: number) => createDraftSituation(createTestPlayer(), undefined, COURSES[i].points).cornering;
    // 0: フォレスト（丸い周回路） / 1: シティ / 2: マウンテン
    expect(cornering(0)).toBeCloseTo(0);
    expect(cornering(1)).toBeGreaterThan(0.5);
    expect(cornering(2)).toBeGreaterThan(cornering(1));
  });
});
