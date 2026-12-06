/**
 * 【⚠️ 撤回済み】暫定ステージが宣言した要求軸を実際に要求するかの監査
 *
 * **段階3（2026-12-06）で `demands` を消したので走らない。過去の測定の記録として残す。**
 * 暫定ステージは `fixtures/provisional-stages.ts`（テスト用の固定データ）から読み、
 * 消した要求軸の宣言・獲得戦略は下の置き物で型だけ通す（`describe.skip` なので実行されない）。
 *
 * **この測定は設計書 §8.2.15(a) で反証された。数値を根拠に使ってはならない。**
 * 使っている `withoutAxisStrategy` は軸ではなく「デッキから抜けた火力の量」を
 * 測っていた（飛行0体のステージで対空を落とすと差16）。
 *
 * §8.2.7 の表を再現するためだけに残してある。現行の監査は
 * `axis-demand-gate.manual.test.ts`（ゲート `G3`）である。
 *
 * 段階3 より前の実行方法（今は describe.skip なので走らない）: ASHEN_RAMPART_AUDIT=1 npx jest stage-demand-audit
 */
import { createDeck } from '../../domain/cards/deck';
import { PRESET_DECKS } from '../../domain/cards/card-pool';
import { createCombatState } from '../../domain/combat/combat-state';
import { greedyStrategy, simulateRun } from '../../domain/combat/run-simulation';
import { withoutAxisStrategy } from '../../domain/expedition/axis-strategy';
import { PROVISIONAL_STAGES } from './fixtures/provisional-stages';
import { axesOf, type DemandAxis } from '../../domain/expedition/stage-definition';
import { createSeededRandom } from '../../infrastructure/random/seeded-random';
import type { Strategy } from '../../domain/combat/run-simulation';
import type { StageDefinition } from '../../domain/expedition/stage-definition';

const ALL_AXES: readonly DemandAxis[] = ['block', 'anti-air', 'mass-answer', 'heavy-hit'];

/**
 * 1条件あたりのシード数
 *
 * `ASHEN_RAMPART_AUDIT_SEEDS` は**動作確認専用の縮小口**である。
 * 監査の結果を読むときは必ず既定値（20）で実行すること。
 */
const SEEDS = Number(process.env.ASHEN_RAMPART_AUDIT_SEEDS ?? 20);

/**
 * 段階3 で消した暫定ステージの要求軸の宣言（記録。2af30b03 の親の `PROVISIONAL_STAGES.demands`）
 */
const RETIRED_DEMANDS: Readonly<Record<string, readonly DemandAxis[]>> = {
  'prov-t1-a': ['block'],
  'prov-t1-b': ['mass-answer'],
  'prov-t2-a': ['block', 'mass-answer'],
  'prov-t2-b': ['block', 'anti-air'],
  'prov-t3-a': ['block', 'anti-air', 'heavy-hit'],
  'prov-t3-b': ['block', 'mass-answer', 'heavy-hit'],
};
const declaredDemandsOf = (stage: StageDefinition): readonly DemandAxis[] => RETIRED_DEMANDS[stage.id] ?? [];

const winsOf = (stage: StageDefinition, cards: readonly string[], strategy: Strategy): number => {
  let wins = 0;
  for (let seed = 1; seed <= SEEDS; seed++) {
    const random = createSeededRandom(seed);
    const deck = createDeck(cards, () => random.random());
    const result = simulateRun(createCombatState(deck, stage.waves), strategy, stage.map);
    if (result.outcome === 'won') wins++;
  }
  return wins;
};

describe.skip('暫定ステージの要求軸の監査', () => {
  jest.setTimeout(300000);

  it('各カードがどの軸を持つかを一覧する（監査の前提の確認）', () => {
    const rows = [...new Set(Object.values(PRESET_DECKS).flatMap((p) => p.cards))]
      .sort()
      .map((id) => `  ${id.padEnd(14)} ${axesOf(id).join(', ') || '(なし)'}`);
    console.log(['カード → 要求軸', ...rows].join('\n'));

    // 監査が成立する前提: 4つの軸すべてに、それを満たす札が存在する
    ALL_AXES.forEach((axis) => {
      const providers = [...new Set(Object.values(PRESET_DECKS).flatMap((p) => p.cards))]
        .filter((id) => axesOf(id).includes(axis));
      expect(providers.length).toBeGreaterThan(0);
    });
  });

  it.each(Object.values(PRESET_DECKS).map((p) => [p.id, p.cards] as const))(
    '%s デッキ: 宣言軸と非宣言軸の落とし比べ',
    (presetId, cards) => {
      const lines: string[] = [`--- プリセット ${presetId} ---`];
      PROVISIONAL_STAGES.forEach((stage) => {
        const baseline = winsOf(stage, cards, greedyStrategy);
        const drops = ALL_AXES.map((axis) => {
          const wins = winsOf(stage, cards, withoutAxisStrategy(axis));
          const declared = declaredDemandsOf(stage).includes(axis);
          return `${declared ? '★' : '  '}${axis.padEnd(12)} ${wins}/${SEEDS} (差 ${baseline - wins})`;
        });
        lines.push(
          `${stage.id} 宣言=[${declaredDemandsOf(stage).join(',')}] 基準 ${baseline}/${SEEDS}`,
          ...drops.map((d) => `    ${d}`)
        );

        // **閾値ではない構造的な検査**: 基準戦略が一度も勝てないステージでは
        // 「軸を落とすと弱くなるか」を測れない（下限に張り付いて差が出ない）。
        // ここが落ちたら、それ自体が発見である。assert を緩めずに報告すること。
        expect(baseline).toBeGreaterThan(0);
      });
      console.log(lines.join('\n'));
    }
  );
});
