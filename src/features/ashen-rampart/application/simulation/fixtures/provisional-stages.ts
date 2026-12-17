/**
 * 灰燼の城壁 - 暫定ステージの台本（テスト用の固定データ・反復7 段階3）
 *
 * **段階3 で製品から消した暫定ステージ。CI に常駐するテストの場面を保つためだけに残す。**
 *
 * 反復6 段階A〜反復7 段階2 の `PROVISIONAL_STAGES`（すべて `PLAINS_MAP`）の台本を、
 * 段階3 の直前（2af30b03 の親）の値のまま写した。要求軸（`demands`）は持たない
 * （段階3 で型から消した。設計書 2026-12-06 §7.1）。
 *
 * 使い方: 固定シードの場面に依存するテストで、`jest.mock('../../domain/expedition/stage-pool', ...)`
 * の factory から `PROVISIONAL_STAGES` と、それを見る `stagesOfTier` を返して差し込む。
 * アプリ本体（`stage-pool.ts`）からは参照しない。
 */
import { PLAINS_MAP } from '../../../domain/board/stage-map';
import type { WaveDefinition } from '../../../domain/combat/waves';
import type { StageDefinition, StageTier } from '../../../domain/expedition/stage-definition';

const tier1North: WaveDefinition[] = [
  { startTick: 0, entries: [{ enemyId: 'grunt', count: 2, spawnIntervalTicks: 8, laneIndex: 0 }] },
  {
    startTick: 260,
    entries: [
      { enemyId: 'grunt', count: 2, spawnIntervalTicks: 8, laneIndex: 0 },
      { enemyId: 'runner', count: 2, spawnIntervalTicks: 6, laneIndex: 1 },
    ],
  },
];

const tier1Swarm: WaveDefinition[] = [
  { startTick: 0, entries: [{ enemyId: 'grunt', count: 2, spawnIntervalTicks: 8, laneIndex: 0 }] },
  { startTick: 260, entries: [{ enemyId: 'swarm', count: 10, spawnIntervalTicks: 1, laneIndex: 1 }] },
];

const tier2Swarm: WaveDefinition[] = [
  { startTick: 0, entries: [{ enemyId: 'grunt', count: 2, spawnIntervalTicks: 8, laneIndex: 0 }] },
  {
    startTick: 200,
    entries: [
      { enemyId: 'runner', count: 3, spawnIntervalTicks: 6, laneIndex: 1 },
      // 反復7 段階2: 盾衛（装甲4）。射程を持つので北レーン
      { enemyId: 'warden', count: 2, spawnIntervalTicks: 20, laneIndex: 0 },
    ],
  },
  { startTick: 340, entries: [{ enemyId: 'swarm', count: 12, spawnIntervalTicks: 1, laneIndex: 1 }] },
];

const tier2Raven: WaveDefinition[] = [
  { startTick: 0, entries: [{ enemyId: 'grunt', count: 2, spawnIntervalTicks: 8, laneIndex: 0 }] },
  { startTick: 200, entries: [{ enemyId: 'runner', count: 3, spawnIntervalTicks: 6, laneIndex: 1 }] },
  {
    startTick: 340,
    entries: [
      { enemyId: 'raven', count: 8, spawnIntervalTicks: 18, laneIndex: 1 },
      // 反復7 段階2: 癒し手。鴉と同じ南レーンで、追い越していく鴉を回復する
      { enemyId: 'mender', count: 2, spawnIntervalTicks: 40, laneIndex: 1 },
    ],
  },
];

const tier3Raven: WaveDefinition[] = [
  { startTick: 0, entries: [{ enemyId: 'grunt', count: 3, spawnIntervalTicks: 8, laneIndex: 0 }] },
  { startTick: 200, entries: [{ enemyId: 'swarm', count: 10, spawnIntervalTicks: 1, laneIndex: 1 }] },
  {
    startTick: 380,
    entries: [
      { enemyId: 'brute', count: 3, spawnIntervalTicks: 15, laneIndex: 0 },
      { enemyId: 'raven', count: 6, spawnIntervalTicks: 18, laneIndex: 1 },
      { enemyId: 'grunt', count: 3, spawnIntervalTicks: 8, laneIndex: 0 },
      // 反復7 段階2: 盾衛と癒し手を北レーンに出す（速度が違うので、癒し手が盾衛を回復するのは壁で止めたときに限られる）
      { enemyId: 'warden', count: 2, spawnIntervalTicks: 20, laneIndex: 0 },
      { enemyId: 'mender', count: 1, spawnIntervalTicks: 1, laneIndex: 0 },
    ],
  },
];

const tier3Swarm: WaveDefinition[] = [
  { startTick: 0, entries: [{ enemyId: 'grunt', count: 3, spawnIntervalTicks: 8, laneIndex: 0 }] },
  { startTick: 200, entries: [{ enemyId: 'swarm', count: 14, spawnIntervalTicks: 1, laneIndex: 1 }] },
  {
    startTick: 380,
    entries: [
      { enemyId: 'brute', count: 4, spawnIntervalTicks: 15, laneIndex: 0 },
      { enemyId: 'swarm', count: 10, spawnIntervalTicks: 1, laneIndex: 1 },
      // 反復7 段階2: 盾衛と癒し手を北レーンに出す（速度が違うので、癒し手が盾衛を回復するのは壁で止めたときに限られる）
      { enemyId: 'warden', count: 2, spawnIntervalTicks: 20, laneIndex: 0 },
      { enemyId: 'mender', count: 1, spawnIntervalTicks: 1, laneIndex: 0 },
    ],
  },
];

/**
 * 暫定ステージの型は `late` で揃える。暫定ステージは反復6〜7 の較正・測定用の固定台本で、
 * 型（rush/late）の区別は本番6ステージ（stage-pool.ts）だけが持つ
 */
export const PROVISIONAL_STAGES: readonly StageDefinition[] = [
  { id: 'prov-t1-a', name: '隘路（暫定）', tier: 1, tempo: 'late', map: PLAINS_MAP, waves: tier1North },
  { id: 'prov-t1-b', name: '涸れ沢（暫定）', tier: 1, tempo: 'late', map: PLAINS_MAP, waves: tier1Swarm },
  { id: 'prov-t2-a', name: '石切場（暫定）', tier: 2, tempo: 'late', map: PLAINS_MAP, waves: tier2Swarm },
  { id: 'prov-t2-b', name: '鴉の谷（暫定）', tier: 2, tempo: 'late', map: PLAINS_MAP, waves: tier2Raven },
  { id: 'prov-t3-a', name: '城下（暫定）', tier: 3, tempo: 'late', map: PLAINS_MAP, waves: tier3Raven },
  { id: 'prov-t3-b', name: '灰の丘（暫定）', tier: 3, tempo: 'late', map: PLAINS_MAP, waves: tier3Swarm },
];

/** 暫定ステージから指定した層を選ぶ（`stage-pool` の `stagesOfTier` の差し替え用） */
export const provisionalStagesOfTier = (tier: StageTier): readonly StageDefinition[] =>
  PROVISIONAL_STAGES.filter((s) => s.tier === tier);
