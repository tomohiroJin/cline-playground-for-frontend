/**
 * 反復8 の較正ゲート K1〜K5 の測定（設計書 2026-12-17-ashen-rampart-iteration8-design.md §6）
 *
 * **これは測定であって合否判定ではない。** 全セルとゲートの値を JSON に書き出すだけで、
 * テストの表明は「JSON を書き出したこと」に限る。判定は JSON を読んでコントローラがする。
 *
 * **載せなかったセルを作らない。** 4組 × 6ステージ × 全シードの勝ち数、4組 × 遠征の型 × 全遠征シードの踏破数を
 * すべて書き出す。
 *
 * CI には常駐させない。環境変数が無ければ skip される。実行方法:
 *   ASHEN_RAMPART_ITER8_GATES=1 \
 *   ASHEN_RAMPART_ITER8_STAGE_SEEDS=1-200 \
 *   ASHEN_RAMPART_ITER8_EXPEDITION_SEEDS=1-400 \
 *   ASHEN_RAMPART_ITER8_OUT=/path/to/out.json \
 *   npx jest iteration8-gates.manual --silent=false
 * コミットのハッシュは `ASHEN_RAMPART_COMMIT` があればそれを、無ければ `git rev-parse HEAD` を使う。
 *
 * `afterHeavy`（反目標3「重い札を置いた後に判断が消える」の観察。ゲートではない）:
 * `heavy-ramp` と `balanced-ramp` の各ステージ × 各シードについて、最初にコスト 6 以上
 * （`HEAVY_CARD_MIN_COST`）の札を出した tick・最後に札を出した tick・決着の tick を書く。
 * `runStageForCalibration` の `eventLog` は tick を持たない（イベントを平らに並べただけ）ので、
 * 同じ手順（`stepTick` のループ）をここで回して `played` の tick を取る。
 * 決着の tick と最後に出した tick は `runStageForCalibration` の値と突き合わせ、ずれたら例外にする。
 */
import * as fs from 'fs';
import * as path from 'path';
import { execFileSync } from 'child_process';
import { getCardDefinition, PRESET_DECKS } from '../../domain/cards/card-pool';
import { createDeck } from '../../domain/cards/deck';
import { createCombatState, LIFE_INITIAL } from '../../domain/combat/combat-state';
import {
  greedyStrategy, HEAVY_CARD_MIN_COST, rampStrategy, SIMULATION_MAX_TICKS, type Strategy,
} from '../../domain/combat/run-simulation';
import { stepTick } from '../../domain/combat/step-tick';
import { STAGES } from '../../domain/expedition/stage-pool';
import type { StageDefinition } from '../../domain/expedition/stage-definition';
import { createSeededRandom } from '../../infrastructure/random/seeded-random';
import { previewExpeditionStages } from '../use-cases/preview-expedition';
import { noAcquire, simulateExpedition } from './expedition-simulation';
import {
  evaluateIteration8Gates, type ArmId, type ExpeditionCell, type StageCell,
} from './iteration8-gates';
import { runStageForCalibration } from './stage-calibration';

const isEnabled = process.env.ASHEN_RAMPART_ITER8_GATES === '1';

/** 1回の実行にかけてよい時間（4組 × 6ステージ × 200 ＋ 4組 × 400 遠征 ＋ afterHeavy を想定して余裕を持たせる） */
const TEST_TIMEOUT_MS = 2 * 60 * 60 * 1000;

interface ArmSpec {
  id: ArmId;
  deckId: 'swift' | 'heavy' | 'balanced';
  strategyName: 'greedyStrategy' | 'rampStrategy';
  strategy: Strategy;
}

const ARMS: readonly ArmSpec[] = [
  { id: 'swift-greedy', deckId: 'swift', strategyName: 'greedyStrategy', strategy: greedyStrategy },
  { id: 'heavy-ramp', deckId: 'heavy', strategyName: 'rampStrategy', strategy: rampStrategy },
  { id: 'balanced-greedy', deckId: 'balanced', strategyName: 'greedyStrategy', strategy: greedyStrategy },
  { id: 'balanced-ramp', deckId: 'balanced', strategyName: 'rampStrategy', strategy: rampStrategy },
];

/** `afterHeavy` を取る組 */
const AFTER_HEAVY_ARMS: readonly ArmId[] = ['heavy-ramp', 'balanced-ramp'];

/** 重い札3種（数値を JSON に残す） */
const HEAVY_CARD_IDS = ['siege-bow', 'great-cannon', 'citadel'] as const;

// ---------------------------------------------------------------- 入力

interface SeedRange {
  from: number;
  to: number;
}

const parseSeedRange = (name: string, raw: string | undefined): SeedRange => {
  if (raw === undefined || raw === '') throw new Error(`${name} が無い（例: 1-200）`);
  const match = /^(\d+)-(\d+)$/.exec(raw);
  if (!match) throw new Error(`${name} の形が違う: ${raw}（例: 1-200）`);
  const from = Number(match[1]);
  const to = Number(match[2]);
  if (from > to) throw new Error(`${name} の始まりが終わりより大きい: ${raw}`);
  return { from, to };
};

const requireOutPath = (raw: string | undefined): string => {
  if (raw === undefined || raw === '') throw new Error('ASHEN_RAMPART_ITER8_OUT が無い（書き出すファイルのパス）');
  return path.resolve(raw);
};

const gitOutput = (args: readonly string[]): string =>
  execFileSync('git', [...args], { encoding: 'utf8' }).trim();

const commitInfo = (): { commit: string; source: 'env' | 'git'; workingTreeClean: boolean } => {
  const fromEnv = process.env.ASHEN_RAMPART_COMMIT;
  const workingTreeClean = gitOutput(['status', '--porcelain']) === '';
  if (fromEnv !== undefined && fromEnv !== '') return { commit: fromEnv, source: 'env', workingTreeClean };
  return { commit: gitOutput(['rev-parse', 'HEAD']), source: 'git', workingTreeClean };
};

const seedsOf = ({ from, to }: SeedRange): number[] =>
  Array.from({ length: to - from + 1 }, (_unused, i) => from + i);

const cardsOf = (arm: ArmSpec): readonly string[] => {
  const deck = PRESET_DECKS[arm.deckId];
  if (!deck) throw new Error(`プリセットが無い: ${arm.deckId}`);
  return deck.cards;
};

// ---------------------------------------------------------------- 測定

const measureStageCell = (stage: StageDefinition, arm: ArmSpec, seeds: readonly number[]): StageCell => {
  const cards = cardsOf(arm);
  const wins = seeds.filter((seed) =>
    runStageForCalibration({
      stage, cards, seed, strategy: arm.strategy, randomFactory: createSeededRandom,
    }).outcome === 'won'
  ).length;
  return { stageId: stage.id, tier: stage.tier, tempo: stage.tempo, arm: arm.id, wins, runs: seeds.length };
};

interface ExpeditionRow {
  seed: number;
  rushCount: 0 | 1 | 2 | 3;
  cleared: boolean;
}

const rushCountOf = (seed: number): 0 | 1 | 2 | 3 => {
  const n = previewExpeditionStages(seed, createSeededRandom).filter((s) => s.tempo === 'rush').length;
  if (n !== 0 && n !== 1 && n !== 2 && n !== 3) throw new Error(`rushCount が範囲外: ${n}`);
  return n;
};

const measureExpeditionCells = (arm: ArmSpec, seeds: readonly number[]): ExpeditionCell[] => {
  const cards = cardsOf(arm);
  const rows: ExpeditionRow[] = seeds.map((seed) => ({
    seed,
    rushCount: rushCountOf(seed),
    cleared: simulateExpedition({
      initialDeck: cards, seed, strategy: arm.strategy, acquire: noAcquire, randomFactory: createSeededRandom,
    }).outcome === 'cleared',
  }));
  return ([0, 1, 2, 3] as const).map((rushCount) => {
    const inGroup = rows.filter((r) => r.rushCount === rushCount);
    return { rushCount, arm: arm.id, cleared: inGroup.filter((r) => r.cleared).length, runs: inGroup.length };
  });
};

/** 重い札を置いた後の観察の1ラン。重い札を一度も出さなかったラン（`firstHeavyTick` が null）も残す */
interface AfterHeavyRow {
  arm: ArmId;
  stageId: string;
  seed: number;
  outcome: string;
  /** 最初にコスト `HEAVY_CARD_MIN_COST` 以上の札を出した tick。出さなかったら null */
  firstHeavyTick: number | null;
  /** 最後に札を出した tick（0 は一度も出していない） */
  lastPlayTick: number;
  /** 決着（または打ち切り）の tick */
  endTick: number;
}

/** `runStageForCalibration` と同じループで `played` の tick を取る（`eventLog` は tick を持たないため） */
const traceAfterHeavy = (stage: StageDefinition, arm: ArmSpec, seed: number): AfterHeavyRow => {
  const random = createSeededRandom(seed);
  let state = createCombatState(createDeck(cardsOf(arm), () => random.random()), stage.waves, LIFE_INITIAL);
  let firstHeavyTick: number | null = null;
  let lastPlayTick = 0;
  while (state.outcome === 'playing' && state.tick < SIMULATION_MAX_TICKS) {
    state = stepTick(state, arm.strategy(state, stage.map), stage.map, {});
    const played = state.events.flatMap((e) => (e.kind === 'played' ? [e] : []));
    if (played.length > 0) lastPlayTick = state.tick;
    if (firstHeavyTick === null && played.some((e) => getCardDefinition(e.cardId).cost >= HEAVY_CARD_MIN_COST)) {
      firstHeavyTick = state.tick;
    }
  }
  // 同じ手順で回せているかの突き合わせ（ずれたら観察の値が信用できない）
  const reference = runStageForCalibration({
    stage, cards: cardsOf(arm), seed, strategy: arm.strategy, randomFactory: createSeededRandom,
  });
  if (reference.ticks !== state.tick || reference.lastPlayTick !== lastPlayTick || reference.outcome !== state.outcome) {
    throw new Error(`afterHeavy の再実行が較正ハーネスとずれた: ${arm.id} ${stage.id} seed=${seed}`);
  }
  return { arm: arm.id, stageId: stage.id, seed, outcome: state.outcome, firstHeavyTick, lastPlayTick, endTick: state.tick };
};

// ---------------------------------------------------------------- 書き出し

/** 要約は字下げし、ランごとの生の行は1行1ランにする（ファイルを小さく・差分を読みやすく） */
const serialize = (summary: Record<string, unknown>, rawRows: readonly unknown[]): string => {
  const head = JSON.stringify(summary, null, 2);
  const lines = rawRows.map((row) => `    ${JSON.stringify(row)}`).join(',\n');
  return `${head.slice(0, -2)},\n  "afterHeavy": [\n${lines}\n  ]\n}\n`;
};

(isEnabled ? describe : describe.skip)('反復8 の較正ゲート K1〜K5 の測定', () => {
  it('全セルとゲートの値を JSON に書き出す', () => {
    const stageSeedRange = parseSeedRange('ASHEN_RAMPART_ITER8_STAGE_SEEDS', process.env.ASHEN_RAMPART_ITER8_STAGE_SEEDS);
    const expeditionSeedRange = parseSeedRange(
      'ASHEN_RAMPART_ITER8_EXPEDITION_SEEDS', process.env.ASHEN_RAMPART_ITER8_EXPEDITION_SEEDS
    );
    const outPath = requireOutPath(process.env.ASHEN_RAMPART_ITER8_OUT);
    const stageSeeds = seedsOf(stageSeedRange);
    const expeditionSeeds = seedsOf(expeditionSeedRange);
    const measuredAt = new Date().toISOString();
    const commit = commitInfo();

    const stageCells: StageCell[] = ARMS.flatMap((arm) =>
      STAGES.map((stage) => measureStageCell(stage, arm, stageSeeds))
    );
    const expeditionCells: ExpeditionCell[] = ARMS.flatMap((arm) => measureExpeditionCells(arm, expeditionSeeds));
    const report = evaluateIteration8Gates(stageCells, expeditionCells);

    const afterHeavy: AfterHeavyRow[] = ARMS.filter((arm) => AFTER_HEAVY_ARMS.includes(arm.id)).flatMap((arm) =>
      STAGES.flatMap((stage) => stageSeeds.map((seed) => traceAfterHeavy(stage, arm, seed)))
    );

    const summary = {
      design: 'docs/superpowers/specs/2026-12-17-ashen-rampart-iteration8-design.md',
      measuredAt,
      commit: commit.commit,
      commitSource: commit.source,
      workingTreeClean: commit.workingTreeClean,
      stageSeeds: stageSeedRange,
      expeditionSeeds: expeditionSeedRange,
      arms: ARMS.map((a) => ({ id: a.id, deck: a.deckId, strategy: a.strategyName })),
      acquire: 'noAcquire',
      heavyCardMinCost: HEAVY_CARD_MIN_COST,
      cards: HEAVY_CARD_IDS.map((id) => getCardDefinition(id)),
      presets: Object.fromEntries(
        ARMS.map((a) => a.deckId).filter((id, i, all) => all.indexOf(id) === i).map((id) => [id, PRESET_DECKS[id]])
      ),
      stages: STAGES.map((s) => ({ id: s.id, name: s.name, tier: s.tier, tempo: s.tempo })),
      stageCells,
      expeditionCells,
      report,
      afterHeavyNote:
        'firstHeavyTick が null は重い札を一度も出さなかったラン。lastPlayTick が 0 は一度も札を出していない。' +
        'outcome が playing は SIMULATION_MAX_TICKS での打ち切り',
    };

    fs.mkdirSync(path.dirname(outPath), { recursive: true });
    fs.writeFileSync(outPath, serialize(summary, afterHeavy), 'utf8');

    expect(fs.existsSync(outPath)).toBe(true);
  }, TEST_TIMEOUT_MS);
});
