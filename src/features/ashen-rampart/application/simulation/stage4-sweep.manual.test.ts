/**
 * 段階4 較正の掃引（調整帯 1451〜1650 だけで使う。確認帯では使わない）
 *
 * ASHEN_RAMPART_STAGE4_SWEEP にステージ id → 台本の候補（名前 → WaveDefinition[]）の JSON ファイルを渡すと、
 * 各候補について両デッキの製品の勝率と、装甲と回復を外した反実仮想の勝率を書き出す。
 * ゲートの判定はしない（判定は stage4-gates.manual.test.ts）。
 */
import * as fs from 'fs';
import { STAGES } from '../../domain/expedition/stage-pool';
import { PRESET_DECKS } from '../../domain/cards/card-pool';
import { greedyStrategy } from '../../domain/combat/run-simulation';
import type { WaveDefinition } from '../../domain/combat/waves';
import { createSeededRandom } from '../../infrastructure/random/seeded-random';
import { runStageForCalibration, WITHOUT_ARMOR_AND_HEAL } from './stage-calibration';

const SWEEP = process.env.ASHEN_RAMPART_STAGE4_SWEEP;
const OUT = process.env.ASHEN_RAMPART_STAGE4_SWEEP_OUT;
const run = SWEEP && OUT ? it : it.skip;
const FROM = 1451;
const TO = 1650;

run('候補ごとの勝率を書き出す', () => {
  const candidates = JSON.parse(fs.readFileSync(SWEEP!, 'utf8')) as Record<string, Record<string, WaveDefinition[]>>;
  const result: Record<string, Record<string, Record<string, { product: number; counterfactual: number }>>> = {};
  for (const [stageId, variants] of Object.entries(candidates)) {
    const base = STAGES.find((s) => s.id === stageId);
    if (!base) throw new Error(`未知のステージ: ${stageId}`);
    result[stageId] = {};
    for (const [name, waves] of Object.entries(variants)) {
      const stage = { ...base, waves };
      result[stageId]![name] = {};
      for (const deckId of ['swift', 'heavy'] as const) {
        const cards = [...PRESET_DECKS[deckId]!.cards];
        let product = 0;
        let counterfactual = 0;
        for (let seed = FROM; seed <= TO; seed++) {
          const common = { stage, cards, seed, strategy: greedyStrategy, randomFactory: createSeededRandom };
          if (runStageForCalibration(common).outcome === 'won') product++;
          if (runStageForCalibration({ ...common, enemyOverrides: WITHOUT_ARMOR_AND_HEAL }).outcome === 'won') counterfactual++;
        }
        const n = TO - FROM + 1;
        result[stageId]![name]![deckId] = { product: (product / n) * 100, counterfactual: (counterfactual / n) * 100 };
      }
    }
  }
  fs.writeFileSync(OUT!, JSON.stringify(result, null, 2));
  expect(Object.keys(result).length).toBeGreaterThan(0);
}, 2 * 60 * 60 * 1000);
