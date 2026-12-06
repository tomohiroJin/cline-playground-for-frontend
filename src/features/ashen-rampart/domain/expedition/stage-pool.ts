/**
 * 灰燼の城壁 - ステージプール（反復7 段階3・設計書 §4 / §5）
 *
 * 本番の6ステージ。各層2本で、遠征は各層から1本ずつ抽選する（stage-draw.ts）。
 * マップは domain/board/stage-maps.ts、台本はここに置く。
 *
 * - 難度の土台（総HP・時間圧 W=100・レーン数）は層ごとに単調に増える
 *   （stage-difficulty.test.ts。値は設計書 §6 の表）
 * - 台本の数値は暫定（段階4 で較正する）
 * - 各層の並び（a→b）は反復6 の暫定ステージと同じ添字にしてある。
 *   抽選は添字で選ぶので、シードとステージの対応（E2E の固定値など）が保たれる
 * - 各ステージの `waves` は `startTick` の昇順（予告の `nextWavePreview` は配列の順で次の波を探す）
 * - `laneIndex` は stage-maps.ts のレーンの順（例: 城下は 0=北・1=中・2=南）
 *
 * 反復6 段階A の暫定ステージ（すべて PLAINS_MAP）と要求軸（demands）は段階3 で消した。
 */
import {
  ASH_HILL_MAP,
  CASTLE_TOWN_MAP,
  DRY_CREEK_MAP,
  NARROWS_MAP,
  QUARRY_MAP,
  RAVEN_VALLEY_MAP,
} from '../board/stage-maps';
import type { WaveDefinition, WaveEntry } from '../combat/waves';
import type { StageDefinition, StageTier } from './stage-definition';

/** 設計書 §5 で間隔を書いていないときの出現間隔（群れ 1・雑兵 8・俊足 6。1体だけのものは 1） */
const DEFAULT_INTERVAL: Readonly<Record<string, number>> = { swarm: 1, grunt: 8, runner: 6 };

/** 台本の1行を短く書く。間隔を省いたら DEFAULT_INTERVAL */
const spawn = (enemyId: string, count: number, laneIndex: number, spawnIntervalTicks?: number): WaveEntry => ({
  enemyId,
  count,
  laneIndex,
  spawnIntervalTicks: spawnIntervalTicks ?? DEFAULT_INTERVAL[enemyId] ?? 1,
});

/** 層1 隘路: 1レーン（0=西）。重装1 で「止める」を最初に教える */
const narrowsWaves: WaveDefinition[] = [
  { startTick: 0, entries: [spawn('grunt', 3, 0, 10)] },
  { startTick: 200, entries: [spawn('grunt', 2, 0), spawn('brute', 1, 0)] },
  { startTick: 380, entries: [spawn('grunt', 3, 0), spawn('runner', 2, 0)] },
];

/** 層1 涸れ沢: 0=北・1=南。群れを片側ずつ */
const dryCreekWaves: WaveDefinition[] = [
  { startTick: 0, entries: [spawn('grunt', 2, 0)] },
  { startTick: 200, entries: [spawn('swarm', 8, 1)] },
  { startTick: 360, entries: [spawn('swarm', 8, 0), spawn('runner', 2, 1)] },
];

/** 層2 石切場: 0=北・1=南。群れの裏に盾衛 */
const quarryWaves: WaveDefinition[] = [
  { startTick: 0, entries: [spawn('grunt', 3, 0)] },
  { startTick: 180, entries: [spawn('swarm', 10, 1), spawn('warden', 2, 0, 20)] },
  { startTick: 360, entries: [spawn('swarm', 10, 0), spawn('warden', 3, 1, 20), spawn('runner', 2, 1)] },
];

/**
 * 層2 鴉の谷: 0=北・1=南（(4,3)〜(8,3) を共有）。鴉と癒し手
 *
 * 3つ目の北の雑兵3 は 360 tick のまま（300 tick に早めても重なりは変わらなかった。設計書 §7.1）
 */
const ravenValleyWaves: WaveDefinition[] = [
  { startTick: 0, entries: [spawn('grunt', 3, 0)] },
  { startTick: 180, entries: [spawn('runner', 3, 1), spawn('raven', 5, 0, 18)] },
  { startTick: 360, entries: [spawn('raven', 6, 1, 18), spawn('mender', 2, 1, 40), spawn('grunt', 5, 0)] },
];

/** 層3 城下: 0=北・1=中・2=南。3レーンを同時に見る */
const castleTownWaves: WaveDefinition[] = [
  { startTick: 0, entries: [spawn('grunt', 3, 1)] },
  { startTick: 160, entries: [spawn('swarm', 10, 0), spawn('raven', 3, 2, 18)] },
  {
    startTick: 340,
    entries: [
      spawn('warden', 2, 1, 20),
      spawn('mender', 2, 1, 40),
      spawn('raven', 6, 0, 18),
      spawn('brute', 1, 2, 15),
    ],
  },
];

/** 層3 灰の丘: 0=北・1=南。長い蛇行に重い敵 */
const ashHillWaves: WaveDefinition[] = [
  { startTick: 0, entries: [spawn('grunt', 4, 0)] },
  { startTick: 180, entries: [spawn('swarm', 12, 1), spawn('warden', 3, 0, 20)] },
  {
    startTick: 380,
    entries: [
      spawn('swarm', 12, 0),
      spawn('brute', 2, 1, 15),
      spawn('warden', 1, 1),
      spawn('mender', 2, 0, 40),
    ],
  },
];

/** 本番6ステージ（層の順。各層の中は暫定ステージの a→b と同じ添字） */
export const STAGES: readonly StageDefinition[] = [
  { id: 'narrows', name: '隘路', tier: 1, map: NARROWS_MAP, waves: narrowsWaves },
  { id: 'dry-creek', name: '涸れ沢', tier: 1, map: DRY_CREEK_MAP, waves: dryCreekWaves },
  { id: 'quarry', name: '石切場', tier: 2, map: QUARRY_MAP, waves: quarryWaves },
  { id: 'raven-valley', name: '鴉の谷', tier: 2, map: RAVEN_VALLEY_MAP, waves: ravenValleyWaves },
  { id: 'castle-town', name: '城下', tier: 3, map: CASTLE_TOWN_MAP, waves: castleTownWaves },
  { id: 'ash-hill', name: '灰の丘', tier: 3, map: ASH_HILL_MAP, waves: ashHillWaves },
];

/** 指定した層のステージ。抽選はここから選ぶ */
export const stagesOfTier = (tier: StageTier): readonly StageDefinition[] =>
  STAGES.filter((s) => s.tier === tier);
