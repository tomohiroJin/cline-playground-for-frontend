/**
 * 灰燼の城壁 - ステージプール（反復7 段階3・設計書 §4 / §5）
 *
 * 本番の6ステージ。各層2本で、遠征は各層から1本ずつ抽選する（stage-draw.ts）。
 * マップは domain/board/stage-maps.ts、台本はここに置く。
 *
 * - 難度の土台のうちレーン数は層ごとに単調に増える（stage-difficulty.test.ts）。
 *   総HP と時間圧は単調性から外した（反復8。層の順序は較正ゲート K3 で確かめる）。各層は rush（序盤から速い）と late（後半に重い）を
 *   1本ずつ持ち、型は前半割合・最後の波割合で裏付ける（設計書 §4.3）
 * - 台本の数値は暫定（反復8 の較正で動かしてよい）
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

/** 層1 隘路（late）: 1レーン（0=西）。最後の波の重装4 で「止める」を教える */
const narrowsWaves: WaveDefinition[] = [
  { startTick: 0, entries: [spawn('grunt', 2, 0)] },
  { startTick: 220, entries: [spawn('grunt', 3, 0)] },
  { startTick: 400, entries: [spawn('brute', 4, 0), spawn('grunt', 6, 0)] },
];

/** 層1 涸れ沢（rush）: 0=北・1=南。序盤から群れと俊足が来て、最後は軽い */
const dryCreekWaves: WaveDefinition[] = [
  { startTick: 0, entries: [spawn('runner', 4, 0), spawn('swarm', 6, 1)] },
  { startTick: 80, entries: [spawn('grunt', 2, 0), spawn('swarm', 6, 1)] },
  { startTick: 160, entries: [spawn('runner', 3, 1)] },
  { startTick: 380, entries: [spawn('grunt', 2, 0)] },
];

/** 層2 石切場（late）: 0=北・1=南。最後の波に盾衛と重装が集まる */
const quarryWaves: WaveDefinition[] = [
  { startTick: 0, entries: [spawn('grunt', 3, 0)] },
  { startTick: 200, entries: [spawn('swarm', 6, 1), spawn('grunt', 2, 0)] },
  { startTick: 380, entries: [spawn('warden', 6, 0), spawn('brute', 3, 1), spawn('grunt', 6, 1)] },
];

/** 層2 鴉の谷（rush）: 0=北・1=南（(4,3)〜(8,3) を共有）。序盤から鴉と癒し手が来る */
const ravenValleyWaves: WaveDefinition[] = [
  { startTick: 0, entries: [spawn('runner', 3, 0), spawn('raven', 2, 1)] },
  { startTick: 80, entries: [spawn('swarm', 7, 1), spawn('raven', 2, 0)] },
  { startTick: 160, entries: [spawn('grunt', 3, 0), spawn('runner', 2, 1), spawn('mender', 1, 1)] },
  { startTick: 380, entries: [spawn('raven', 4, 0), spawn('grunt', 2, 1)] },
];

/** 層3 城下（rush）: 0=北・1=中・2=南。3レーンを序盤から同時に見る */
const castleTownWaves: WaveDefinition[] = [
  { startTick: 0, entries: [spawn('runner', 3, 0), spawn('swarm', 7, 2)] },
  { startTick: 60, entries: [spawn('grunt', 3, 1), spawn('raven', 3, 0)] },
  { startTick: 140, entries: [spawn('swarm', 8, 2), spawn('runner', 3, 1), spawn('mender', 1, 1)] },
  { startTick: 360, entries: [spawn('brute', 2, 1), spawn('raven', 3, 0), spawn('warden', 2, 1)] },
];

/** 層3 灰の丘（late）: 0=北・1=南。長い蛇行の最後に重い敵が集まる */
const ashHillWaves: WaveDefinition[] = [
  { startTick: 0, entries: [spawn('grunt', 3, 0)] },
  { startTick: 200, entries: [spawn('swarm', 8, 1), spawn('grunt', 2, 0)] },
  {
    startTick: 380,
    entries: [spawn('brute', 9, 0), spawn('warden', 9, 1), spawn('mender', 6, 1), spawn('grunt', 12, 0)],
  },
];

/** 本番6ステージ（層の順。各層の中は暫定ステージの a→b と同じ添字） */
export const STAGES: readonly StageDefinition[] = [
  { id: 'narrows', name: '隘路', tier: 1, tempo: 'late', map: NARROWS_MAP, waves: narrowsWaves },
  { id: 'dry-creek', name: '涸れ沢', tier: 1, tempo: 'rush', map: DRY_CREEK_MAP, waves: dryCreekWaves },
  { id: 'quarry', name: '石切場', tier: 2, tempo: 'late', map: QUARRY_MAP, waves: quarryWaves },
  { id: 'raven-valley', name: '鴉の谷', tier: 2, tempo: 'rush', map: RAVEN_VALLEY_MAP, waves: ravenValleyWaves },
  { id: 'castle-town', name: '城下', tier: 3, tempo: 'rush', map: CASTLE_TOWN_MAP, waves: castleTownWaves },
  { id: 'ash-hill', name: '灰の丘', tier: 3, tempo: 'late', map: ASH_HILL_MAP, waves: ashHillWaves },
];

/** 指定した層のステージ。抽選はここから選ぶ */
export const stagesOfTier = (tier: StageTier): readonly StageDefinition[] =>
  STAGES.filter((s) => s.tier === tier);
