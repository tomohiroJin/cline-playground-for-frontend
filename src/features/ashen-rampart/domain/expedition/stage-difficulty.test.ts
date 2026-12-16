import {
  EARLY_WINDOW_TICKS,
  TIME_PRESSURE_WINDOW_TICKS,
  earlyHpShareOf,
  lastWaveHpShareOf,
  laneCountOf,
  timePressureOf,
} from './stage-difficulty';
import { STAGES, stagesOfTier } from './stage-pool';
import { totalEnemyHp, type WaveDefinition } from '../combat/waves';
import { PLAINS_MAP } from '../board/stage-map';
import { CASTLE_TOWN_MAP, NARROWS_MAP } from '../board/stage-maps';
import type { StageDefinition, StageTier } from './stage-definition';

describe('時間圧の窓（設計書 §6）', () => {
  it('W は 100 tick に固定されている', () => {
    expect(TIME_PRESSURE_WINDOW_TICKS).toBe(100);
  });
});

describe('総HP（既存の totalEnemyHp を使う）', () => {
  it('手で数えられる台本: 雑兵2（20×2）＋重装1（60）＝ 100', () => {
    const waves: WaveDefinition[] = [
      { startTick: 0, entries: [{ enemyId: 'grunt', count: 2, spawnIntervalTicks: 8, laneIndex: 0 }] },
      { startTick: 500, entries: [{ enemyId: 'brute', count: 1, spawnIntervalTicks: 1, laneIndex: 0 }] },
    ];
    expect(totalEnemyHp(waves)).toBe(100);
  });
});

describe('timePressureOf', () => {
  it('窓の中に全員が入るなら総HP と同じ', () => {
    // 雑兵3 を 0・10・20 tick に出す → 窓 [0,100) に全員入る
    const waves: WaveDefinition[] = [
      { startTick: 0, entries: [{ enemyId: 'grunt', count: 3, spawnIntervalTicks: 10, laneIndex: 0 }] },
    ];
    expect(timePressureOf(waves)).toBe(60);
  });

  it('窓の右端 s+W ちょうどに出る敵は含めない', () => {
    // 雑兵を 0 と 100 に出す。どちらを起点にしても1体だけ
    const waves: WaveDefinition[] = [
      { startTick: 0, entries: [{ enemyId: 'grunt', count: 1, spawnIntervalTicks: 1, laneIndex: 0 }] },
      { startTick: 100, entries: [{ enemyId: 'grunt', count: 1, spawnIntervalTicks: 1, laneIndex: 0 }] },
    ];
    expect(timePressureOf(waves)).toBe(20);
  });

  it('右端の1つ手前（s+W−1）に出る敵は含める', () => {
    const waves: WaveDefinition[] = [
      { startTick: 0, entries: [{ enemyId: 'grunt', count: 1, spawnIntervalTicks: 1, laneIndex: 0 }] },
      { startTick: 99, entries: [{ enemyId: 'grunt', count: 1, spawnIntervalTicks: 1, laneIndex: 0 }] },
    ];
    expect(timePressureOf(waves)).toBe(40);
  });

  it('起点を出現 tick のどれかに取ったときの最大値を返す（2つ目の波の方が重い）', () => {
    // 0: 雑兵1（20）／200: 重装1（60）と 250: 群れ2（8×2）→ [200,300) で 76
    const waves: WaveDefinition[] = [
      { startTick: 0, entries: [{ enemyId: 'grunt', count: 1, spawnIntervalTicks: 1, laneIndex: 0 }] },
      { startTick: 200, entries: [{ enemyId: 'brute', count: 1, spawnIntervalTicks: 1, laneIndex: 0 }] },
      { startTick: 250, entries: [{ enemyId: 'swarm', count: 2, spawnIntervalTicks: 1, laneIndex: 1 }] },
    ];
    expect(timePressureOf(waves)).toBe(76);
  });

  it('エントリ内の出現間隔を数える（群れ5 を間隔30 → 窓に入るのは4体）', () => {
    // 0・30・60・90・120 → [0,100) に 4体（32）
    const waves: WaveDefinition[] = [
      { startTick: 0, entries: [{ enemyId: 'swarm', count: 5, spawnIntervalTicks: 30, laneIndex: 0 }] },
    ];
    expect(timePressureOf(waves)).toBe(32);
  });

  it('窓の長さを引数で変えられる', () => {
    const waves: WaveDefinition[] = [
      { startTick: 0, entries: [{ enemyId: 'grunt', count: 3, spawnIntervalTicks: 10, laneIndex: 0 }] },
    ];
    expect(timePressureOf(waves, 15)).toBe(40);
  });

  it('台本が空なら 0', () => {
    expect(timePressureOf([])).toBe(0);
  });
});

describe('laneCountOf', () => {
  it('マップのレーンの数', () => {
    expect(laneCountOf(NARROWS_MAP)).toBe(1);
    expect(laneCountOf(PLAINS_MAP)).toBe(2);
    expect(laneCountOf(CASTLE_TOWN_MAP)).toBe(3);
  });
});

describe('本番6ステージの難度の土台（反復8 の台本。時間圧は実装後の計算値を固定）', () => {
  const EXPECTED: Record<string, { totalHp: number; timePressure: number; lanes: number }> = {
    narrows: { totalHp: 460, timePressure: 360, lanes: 1 },
    'dry-creek': { totalHp: 260, timePressure: 184, lanes: 2 },
    quarry: { totalHp: 718, timePressure: 570, lanes: 2 },
    'raven-valley': { totalHp: 362, timePressure: 190, lanes: 2 },
    'castle-town': { totalHp: 576, timePressure: 258, lanes: 3 },
    'ash-hill': { totalHp: 1457, timePressure: 1293, lanes: 2 },
  };

  it.each(STAGES.map((s) => [s.id, s] as const))('%s の総HP・時間圧・レーン数が表と一致する', (id, stage) => {
    expect({
      totalHp: totalEnemyHp(stage.waves),
      timePressure: timePressureOf(stage.waves),
      lanes: laneCountOf(stage.map),
    }).toEqual(EXPECTED[id]);
  });
});

describe('難度の土台は層ごとに単調に増える（親設計書 §5.1）', () => {
  // 時間圧は外した（反復8 設計書 §4.3）。総HP の行も外した（反復8: 序盤から速い面は
  // 少ない総HP でも難しく、総HP は難しさの物差しにならない。層の順序は較正ゲート K3
  // （勝率）で確かめる）。rush（序盤から速い）と late（後半に重い）を層の中で1本ずつ
  // 置くため、時間圧は層をまたいで単調に増えなくなる
  const MEASURES: ReadonlyArray<readonly [string, (stage: StageDefinition) => number]> = [
    ['レーン数', (s) => laneCountOf(s.map)],
  ];
  const valuesOf = (tier: StageTier, measure: (stage: StageDefinition) => number): number[] =>
    stagesOfTier(tier).map(measure);

  it.each(MEASURES)('%s: 層 n の2本の最小値 ≥ 層 n−1 の2本の最大値（n=2,3）', (_name, measure) => {
    ([2, 3] as const).forEach((tier) => {
      const previous = valuesOf((tier - 1) as StageTier, measure);
      const current = valuesOf(tier, measure);
      expect(previous).toHaveLength(2);
      expect(current).toHaveLength(2);
      expect(Math.min(...current)).toBeGreaterThanOrEqual(Math.max(...previous));
    });
  });
});

describe('earlyHpShareOf / lastWaveHpShareOf', () => {
  // grunt(20)×2 を 0、brute(60)×1 を 300 → 総HP 100
  const waves: WaveDefinition[] = [
    { startTick: 0, entries: [{ enemyId: 'grunt', count: 2, spawnIntervalTicks: 8, laneIndex: 0 }] },
    { startTick: 300, entries: [{ enemyId: 'brute', count: 1, spawnIntervalTicks: 1, laneIndex: 0 }] },
  ];
  it('前半の窓は 200 tick', () => {
    expect(EARLY_WINDOW_TICKS).toBe(200);
  });
  it('前半割合: startTick < 200 の波の HP ÷ 総HP', () => {
    expect(earlyHpShareOf(waves)).toBeCloseTo(0.4);
  });
  it('startTick がちょうど 200 の波は前半に含めない', () => {
    const edge: WaveDefinition[] = [
      { startTick: 199, entries: [{ enemyId: 'grunt', count: 1, spawnIntervalTicks: 1, laneIndex: 0 }] },
      { startTick: 200, entries: [{ enemyId: 'grunt', count: 1, spawnIntervalTicks: 1, laneIndex: 0 }] },
    ];
    expect(earlyHpShareOf(edge)).toBeCloseTo(0.5);
  });
  it('最後の波割合: 最後の波の HP ÷ 総HP', () => {
    expect(lastWaveHpShareOf(waves)).toBeCloseTo(0.6);
  });
  it('空なら 0', () => {
    expect(earlyHpShareOf([])).toBe(0);
    expect(lastWaveHpShareOf([])).toBe(0);
  });
});

describe('ステージの型の裏付け（反復8 設計書 §4.3）', () => {
  it.each([1, 2, 3] as const)('層%i は rush 1本・late 1本', (tier) => {
    expect(stagesOfTier(tier).map((s) => s.tempo).sort()).toEqual(['late', 'rush']);
  });
  it.each([1, 2, 3] as const)(
    '層%i: rush の前半割合 > late の前半割合、late の最後の波割合 > rush の最後の波割合',
    (tier) => {
      const rush = stagesOfTier(tier).find((s) => s.tempo === 'rush')!;
      const late = stagesOfTier(tier).find((s) => s.tempo === 'late')!;
      expect(earlyHpShareOf(rush.waves)).toBeGreaterThan(earlyHpShareOf(late.waves));
      expect(lastWaveHpShareOf(late.waves)).toBeGreaterThan(lastWaveHpShareOf(rush.waves));
    }
  );
});
