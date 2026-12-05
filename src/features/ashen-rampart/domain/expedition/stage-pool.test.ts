import { STAGES, stagesOfTier } from './stage-pool';
import { drawStages } from './stage-draw';
import { derivedSeed } from '../shared/derived-seed';
import {
  ASH_HILL_MAP,
  CASTLE_TOWN_MAP,
  DRY_CREEK_MAP,
  NARROWS_MAP,
  QUARRY_MAP,
  RAVEN_VALLEY_MAP,
} from '../board/stage-maps';
// 抽選の再生を検査するため、start-expedition.ts と同じ乱数を使う（balance.test.ts と同じ前例）
import { SeededRandom } from '../../infrastructure/random/seeded-random';
import type { StageDefinition } from './stage-definition';

describe('本番6ステージ（反復7 段階3・設計書 §4 / §5）', () => {
  it('6本が層の順に並び、id・名前・層・マップが決めたとおり', () => {
    expect(
      STAGES.map((s) => ({ id: s.id, name: s.name, tier: s.tier, map: s.map }))
    ).toEqual([
      { id: 'narrows', name: '隘路', tier: 1, map: NARROWS_MAP },
      { id: 'dry-creek', name: '涸れ沢', tier: 1, map: DRY_CREEK_MAP },
      { id: 'quarry', name: '石切場', tier: 2, map: QUARRY_MAP },
      { id: 'raven-valley', name: '鴉の谷', tier: 2, map: RAVEN_VALLEY_MAP },
      { id: 'castle-town', name: '城下', tier: 3, map: CASTLE_TOWN_MAP },
      { id: 'ash-hill', name: '灰の丘', tier: 3, map: ASH_HILL_MAP },
    ]);
  });

  it('各層にちょうど2本あり、並びは暫定の a→b と同じ添字（シードとステージの対応を保つ）', () => {
    expect(stagesOfTier(1).map((s) => s.id)).toEqual(['narrows', 'dry-creek']);
    expect(stagesOfTier(2).map((s) => s.id)).toEqual(['quarry', 'raven-valley']);
    expect(stagesOfTier(3).map((s) => s.id)).toEqual(['castle-town', 'ash-hill']);
  });

  it('マップはステージと同じ id を持つ', () => {
    STAGES.forEach((stage) => expect(stage.map.id).toBe(stage.id));
  });

  it('要求軸（demands）を持たない（親設計書 §5.5）', () => {
    STAGES.forEach((stage) => expect('demands' in stage).toBe(false));
  });

  it.each(STAGES.map((s) => [s.id, s] as const))('%s: 台本の laneIndex はそのマップのレーン数未満', (_id, stage) => {
    stage.waves.forEach((wave) =>
      wave.entries.forEach((entry) => {
        expect(entry.laneIndex).toBeGreaterThanOrEqual(0);
        expect(entry.laneIndex).toBeLessThan(stage.map.lanes.length);
      })
    );
  });

  it.each(STAGES.map((s) => [s.id, s] as const))('%s: 波は空でなく、startTick の昇順', (_id, stage) => {
    expect(stage.waves.length).toBeGreaterThan(0);
    const ticks = stage.waves.map((w) => w.startTick);
    expect(ticks).toEqual([...ticks].sort((x, y) => x - y));
  });

  it('マップのどのレーンにも少なくとも1つの台本のエントリがある（使わない道を作らない）', () => {
    STAGES.forEach((stage) => {
      const used = new Set(stage.waves.flatMap((w) => w.entries.map((e) => e.laneIndex)));
      expect(used.size).toBe(stage.map.lanes.length);
    });
  });
});

describe('シードとステージの対応（start-expedition.ts と同じ派生シードで抽選する）', () => {
  const drawnIds = (seed: number): string[] => {
    const random = new SeededRandom(derivedSeed(seed, 'stage-draw'));
    return drawStages(() => random.random()).map((s) => s.id);
  };

  it('シード 1 の層1 は涸れ沢', () => {
    expect(drawnIds(1)[0]).toBe('dry-creek');
  });

  it('シード 2 の層3 は城下', () => {
    expect(drawnIds(2)[2]).toBe('castle-town');
  });

  it('シード 4 と 748559145 の層1 は隘路', () => {
    expect(drawnIds(4)[0]).toBe('narrows');
    expect(drawnIds(748559145)[0]).toBe('narrows');
  });
});

describe('新敵の出現（反復7 段階2・設計書 §4.1 / §4.4）', () => {
  const enemiesOf = (stage: StageDefinition): Set<string> =>
    new Set(stage.waves.flatMap((wave) => wave.entries.map((entry) => entry.enemyId)));
  const NEW_ENEMIES = ['warden', 'mender'];

  it('層1 には新敵が出ない（段階1 と同じ入口を保つ）', () => {
    stagesOfTier(1).forEach((stage) => {
      NEW_ENEMIES.forEach((id) => expect(enemiesOf(stage).has(id)).toBe(false));
    });
  });

  it('層2 のどちらのステージにも新敵が1種以上出る（層2 に届いた遠征は必ず出会う）', () => {
    stagesOfTier(2).forEach((stage) => {
      expect(NEW_ENEMIES.some((id) => enemiesOf(stage).has(id))).toBe(true);
    });
  });

  it('層3 のどちらのステージにも盾衛と癒し手の両方が出る', () => {
    stagesOfTier(3).forEach((stage) => {
      NEW_ENEMIES.forEach((id) => expect(enemiesOf(stage).has(id)).toBe(true));
    });
  });

  it('層2 の2本は出る新敵が違う（抽選に意味を持たせる）', () => {
    const [a, b] = stagesOfTier(2);
    const newOf = (stage: StageDefinition | undefined) =>
      NEW_ENEMIES.filter((id) => stage !== undefined && enemiesOf(stage).has(id));
    expect(newOf(a)).not.toEqual(newOf(b));
  });
});
