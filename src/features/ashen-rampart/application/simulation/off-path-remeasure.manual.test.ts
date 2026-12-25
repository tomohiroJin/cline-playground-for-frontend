/**
 * 「経路上に一切置かない」戦略の勝率の測り直し（Issue #243）
 *
 * `domain/combat/balance.test.ts` の `it.failing` は20枚時代の凍結した台本・デッキの記録で、
 * 現行のプリセットと6ステージでは測っていない。ここは現行の値で測る。
 *
 * **これは測定であって合否判定ではない。** 全セルを JSON に書き出すだけで、表明は「書き出したこと」に限る。
 * 上限と読み方は測る前に文書へ書いてある:
 *   docs/superpowers/specs/2026-12-26-ashen-rampart-off-path-remeasure.md
 *
 * CI には常駐させない。環境変数が無ければ skip される。プリセットごとに別プロセスで並列に回せる:
 *   ASHEN_RAMPART_OFF_PATH_PRESET=swift \
 *   ASHEN_RAMPART_OFF_PATH_SEEDS=1-200 \
 *   ASHEN_RAMPART_OFF_PATH_OUT=/path/to/out.json \
 *   npx jest off-path-remeasure.manual
 */
import * as fs from 'fs';
import * as path from 'path';
import { execFileSync } from 'child_process';
import { isPathCell } from '../../domain/board/stage-map';
import { DECK_SIZE, PRESET_DECKS } from '../../domain/cards/card-pool';
import { greedyStrategy, offPathOnlyStrategy, type Strategy } from '../../domain/combat/run-simulation';
import { STAGES } from '../../domain/expedition/stage-pool';
import type { StageDefinition } from '../../domain/expedition/stage-definition';
import { createSeededRandom } from '../../infrastructure/random/seeded-random';
import { noAcquire, simulateExpedition } from './expedition-simulation';
import { runStageForCalibration } from './stage-calibration';

const presetId = process.env.ASHEN_RAMPART_OFF_PATH_PRESET;
const isEnabled = presetId !== undefined && presetId !== '';

const TEST_TIMEOUT_MS = 30 * 60 * 1000;

/** 経路上へ置く操作が1つでも混ざったら例外にする（測っている戦略が名前どおりであることの検査） */
const checkedOffPathStrategy: Strategy = (state, map) => {
  const actions = offPathOnlyStrategy(state, map);
  actions.forEach((action) => {
    if (action.kind === 'play-card' && action.pos && isPathCell(map, action.pos)) {
      throw new Error(`経路上に置いた: tick=${state.tick} (${action.pos.x},${action.pos.y})`);
    }
  });
  return actions;
};

/** offPath が測りたい腕。greedy は同じシード・同じデッキの対照（置き場所を絞らない） */
const ARMS: ReadonlyArray<{ id: 'offPath' | 'greedy'; strategy: Strategy }> = [
  { id: 'offPath', strategy: checkedOffPathStrategy },
  { id: 'greedy', strategy: greedyStrategy },
];

const parseSeeds = (raw: string | undefined): number[] => {
  const match = /^(\d+)-(\d+)$/.exec(raw ?? '');
  if (!match) throw new Error(`ASHEN_RAMPART_OFF_PATH_SEEDS の形が違う: ${raw}（例: 1-200）`);
  const from = Number(match[1]);
  const to = Number(match[2]);
  if (from > to) throw new Error(`シードの始まりが終わりより大きい: ${raw}`);
  return Array.from({ length: to - from + 1 }, (_unused, i) => from + i);
};

const git = (args: readonly string[]): string => execFileSync('git', [...args], { encoding: 'utf8' }).trim();

const measureStage = (
  stage: StageDefinition,
  arm: (typeof ARMS)[number],
  cards: readonly string[],
  seeds: readonly number[]
) => {
  const rows = seeds.map((seed) => {
    const run = runStageForCalibration({
      stage, cards, seed, strategy: arm.strategy, randomFactory: createSeededRandom,
    });
    const cardsPlayed = run.eventLog.filter((event) => event.kind === 'played').length;
    return { seed, outcome: run.outcome, ticks: run.ticks, lifeLeft: run.lifeLeft, cardsPlayed };
  });
  return {
    stageId: stage.id,
    arm: arm.id,
    wins: rows.filter((row) => row.outcome === 'won').length,
    runs: rows.length,
    timeouts: rows.filter((row) => row.outcome === 'playing').length,
    minCardsPlayed: Math.min(...rows.map((row) => row.cardsPlayed)),
    // [シード, 結果, 決着の tick, 残りライフ, 出した札の枚数]
    rows: rows.map((row) => [row.seed, row.outcome, row.ticks, row.lifeLeft, row.cardsPlayed]),
  };
};

(isEnabled ? describe : describe.skip)('経路上に一切置かない戦略の測り直し', () => {
  it('全ステージと遠征の勝ち数を JSON に書き出す', () => {
    const preset = PRESET_DECKS[presetId ?? ''];
    if (!preset) throw new Error(`プリセットが無い: ${presetId}`);
    const seeds = parseSeeds(process.env.ASHEN_RAMPART_OFF_PATH_SEEDS);
    const out = process.env.ASHEN_RAMPART_OFF_PATH_OUT;
    if (!out) throw new Error('ASHEN_RAMPART_OFF_PATH_OUT が無い（書き出すファイルのパス）');

    const stageCells = STAGES.flatMap((stage) =>
      ARMS.map((arm) => measureStage(stage, arm, preset.cards, seeds))
    );
    const expeditionCells = ARMS.map((arm) => {
      const results = seeds.map((seed) =>
        simulateExpedition({
          initialDeck: preset.cards, seed, strategy: arm.strategy, acquire: noAcquire, randomFactory: createSeededRandom,
        })
      );
      return {
        arm: arm.id,
        cleared: results.filter((result) => result.outcome === 'cleared').length,
        runs: results.length,
        // シードの順に、守り切ったステージ数
        stagesCleared: results.map((result) => result.stagesCleared).join(''),
      };
    });

    const summary = {
      design: 'docs/superpowers/specs/2026-12-26-ashen-rampart-off-path-remeasure.md',
      measuredAt: new Date().toISOString(),
      commit: git(['rev-parse', 'HEAD']),
      sourceClean: git(['status', '--porcelain', '--', 'src']) === '',
      seeds: process.env.ASHEN_RAMPART_OFF_PATH_SEEDS,
      deckSize: DECK_SIZE,
      preset,
      acquire: 'noAcquire',
    };
    // 1セル1行にして差分を読みやすくする
    const lines = (cells: readonly unknown[]): string => cells.map((cell) => `    ${JSON.stringify(cell)}`).join(',\n');
    const outPath = path.resolve(out);
    fs.mkdirSync(path.dirname(outPath), { recursive: true });
    fs.writeFileSync(
      outPath,
      `${JSON.stringify(summary, null, 2).slice(0, -2)},\n  "stageCells": [\n${lines(stageCells)}\n  ],\n` +
        `  "expeditionCells": [\n${lines(expeditionCells)}\n  ]\n}\n`,
      'utf8'
    );

    expect(fs.existsSync(outPath)).toBe(true);
  }, TEST_TIMEOUT_MS);
});
