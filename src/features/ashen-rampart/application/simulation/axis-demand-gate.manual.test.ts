/**
 * `G3` — 要求軸の監査（設計書 §8.2.15）
 *
 * **段階3（2026-12-06）で `demands` を消したので走らない。過去の測定の記録として残す。**
 * 暫定ステージは `fixtures/provisional-stages.ts`（テスト用の固定データ）から読み、
 * 消した要求軸の宣言・獲得戦略は下の置き物で型だけ通す（`describe.skip` なので実行されない）。
 *
 * **これは測定であって合否判定ではない。閾値の assert を置かない。**
 * 数値は判定票 §8.2.16 へ人が転記する。
 *
 * CI には常駐させない。段階3 より前の実行方法（今は describe.skip なので走らない）:
 *   ASHEN_RAMPART_G3=1 npx jest axis-demand-gate
 *
 * **主要対比は5本**（`anti-air` が prov-t2-b / prov-t3-a、
 * `mass-answer` が prov-t1-b / prov-t2-a / prov-t3-b）。
 * `block` と `heavy-hit` は用量の処置なので**探索的**である（§8.2.15(c)）。
 */
import { PRESET_DECKS, getCardDefinition } from '../../domain/cards/card-pool';
import { createDeck } from '../../domain/cards/deck';
import { knockoutIdOf } from '../../domain/cards/knockout-cards';
import { createCombatState } from '../../domain/combat/combat-state';
import { greedyStrategy, simulateRun } from '../../domain/combat/run-simulation';
import { HIGH_GROUND_DAMAGE_MULT } from '../../domain/combat/unit-stats';
import { holmAdjust } from '../../domain/shared/holm';
import { mcnemarExactP } from '../../domain/shared/mcnemar';
import { AUDIT_FULL_DECK, knockoutDeck } from '../../domain/expedition/axis-knockout';
import { PROVISIONAL_STAGES } from './fixtures/provisional-stages';
import { DEMAND_AXES, axesOf, type DemandAxis } from '../../domain/expedition/stage-definition';
import { createSeededRandom } from '../../infrastructure/random/seeded-random';
import type { StageMap } from '../../domain/board/stage-map';
import type { StageDefinition } from '../../domain/expedition/stage-definition';

/**
 * シード帯（設計書 §8.2.15(h)）
 *
 * 1〜250 は §8.2.10(d) が使用を禁じた既使用帯。1351〜1450 は確認帯として封じてある
 * （ステージを直したあとの再測定でのみ使う。最大2回）。
 */
const SEED_FROM = 1251;
const N = 100;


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

/** 1シードぶんの勝敗 */
const winsBySeed = (stage: StageDefinition, cards: readonly string[]): boolean[] =>
  Array.from({ length: N }, (_unused, i) => {
    const random = createSeededRandom(SEED_FROM + i);
    const deck = createDeck(cards, () => random.random());
    return simulateRun(createCombatState(deck, stage.waves), greedyStrategy, stage.map).outcome === 'won';
  });

interface Cell {
  stageId: string;
  axis: DemandAxis;
  declared: boolean;
  baseWins: number;
  koWins: number;
  b: number;
  c: number;
  p: number;
  /** 測定不能の理由（§8.2.15(g)）。空なら測定可能 */
  unmeasurable: string;
}

/**
 * そのデッキに貫通する札が含まれるか（含むと anti-air は測定不能とする既存ルール）
 *
 * 反復7 段階2 で `applyPiercingDamage` が `canTowerHit` を通すようになり、
 * 前提だった「貫通が飛行を絞らない」欠陥（§8.2.15(a)5）自体は解消した。
 * それでも判定ロジックは当タスクの範囲外のため変えていない（再測定は別途）。
 * **測定表に出すメッセージ文字列（`unmeasurableReason` 内）も旧来の文言のまま残す。**
 * `docs/superpowers/specs/2026-09-08-g3-measurement.txt` に保全済みの過去の測定出力が
 * この文字列を12行含んでおり、再測定したときに過去の記録と文字列一致で照合できなくなるため
 * （レビュー修正ラウンド1）。
 */
const hasPiercingCard = (cards: readonly string[]): boolean =>
  cards.some((id) => getCardDefinition(id).tower?.piercing === true);

/**
 * そのデッキ・そのマップで到達しうるダメージ倍率の集合
 *
 * `damageBreakdown` は `Math.round(damage * 高台 * (1 + オーラ))` を計算する。
 * オーラは隣接する篝火ごとに加算されるので、デッキに入っている枚数まで積み上がる。
 * **新しいオーラ札が段階B で増えたら、ここは部分和しか列挙しない近似になる**
 * （現行プールのオーラは篝火 0.25 の1種だけなので厳密）。
 */
const reachableMultipliers = (cards: readonly string[], map: StageMap): number[] => {
  const auraSums = [0];
  let running = 0;
  cards.forEach((id) => {
    const bonus = getCardDefinition(id).tower?.aura?.towerDamageBonus ?? 0;
    if (bonus <= 0) return;
    running += bonus;
    auraSums.push(running);
  });
  const highGrounds = (map.highGround ?? []).length > 0 ? [1, HIGH_GROUND_DAMAGE_MULT] : [1];
  return highGrounds.flatMap((hg) => auraSums.map((aura) => hg * (1 + aura)));
};

/**
 * `heavy-hit` の分割が、実効ダメージの丸めを通しても DPS を保つか（`B0-P3` の実効版）
 *
 * 素の `damage / cooldownTicks` が一致しても、`Math.round` を通すとずれる
 * （投石機・高台だけで +4.35%、火砲台・篝火で +6.7%。設計書 §8.2.15(a)6）。
 * 比較は整数の交差積で行う（浮動小数の近似一致は不可・`B0-P3`）。
 */
const heavyHitDpsPreserved = (cards: readonly string[], map: StageMap): boolean => {
  const multipliers = reachableMultipliers(cards, map);
  return cards.every((id) => {
    if (!axesOf(id).includes('heavy-hit')) return true;
    const base = getCardDefinition(id).tower;
    const ko = getCardDefinition(knockoutIdOf('heavy-hit', id)).tower;
    if (!base || !ko) return false;
    return multipliers.every(
      (m) =>
        Math.round(base.damage * m) * ko.cooldownTicks ===
        Math.round(ko.damage * m) * base.cooldownTicks
    );
  });
};

/** §8.2.15(g) の3規則 ＋ M6（業火の測定不能規則）を機械的に当てる */
const unmeasurableReason = (
  axis: DemandAxis,
  baseWins: number,
  cards: readonly string[],
  map: StageMap
): string => {
  // **反復7 の強化で前提が解消した（`PlacedEmber` が `cardId` を持ち、再点火も
  // 設置した札の定義を引く）。** 規則は過去の測定と比べられるよう残してある。
  // 以下は当時の理由。
  // **最終レビュー M6・先頭に置く。** 再点火（`applyReactivate`）は
  // `getCardDefinition('ember-blast')` を ID 直書きで引くため、業火が入った
  // デッキでは変種を差し込んでも2回目以降は基礎の半径2・8ダメージへ戻る
  // （§8.2.15(a)2）。`AUDIT_FULL_DECK` は業火を含めない設計で守られているが、
  // `measure()` は任意のデッキを受け取るため、業火入りのデッキ（例: 段階D で
  // 本番の実デッキへ当て直すとき）が来ると mass-answer 行が測定不能マーク
  // なしで嘘の数値を吐く。
  if (axis === 'mass-answer' && cards.includes('ember-blast')) {
    return '再点火が基礎札を読む（§8.2.15(a)2）';
  }
  // 反復7 段階2 で `applyPiercingDamage` の欠陥自体は解消済み（前提コメント参照）だが、
  // このメッセージは過去の測定出力（g3-measurement.txt）と文字列一致で照合するため、
  // 旧来の文言のまま変えない（レビュー修正ラウンド1）
  if (axis === 'anti-air' && hasPiercingCard(cards)) {
    return '貫通が飛行を絞らない（§8.2.15(a)5）';
  }
  if (axis === 'heavy-hit' && !heavyHitDpsPreserved(cards, map)) {
    return '丸めで実効DPSがずれる（§8.2.15(a)6）';
  }
  if (baseWins / N < 0.4) return 'B0-P4 基準勝率 < 0.40';
  return '';
};

const measure = (stage: StageDefinition, cards: readonly string[]): Cell[] => {
  const base = winsBySeed(stage, cards);
  return DEMAND_AXES.map((axis) => {
    const ko = winsBySeed(stage, knockoutDeck(cards, axis));
    let b = 0;
    let c = 0;
    base.forEach((won, i) => {
      if (won && !ko[i]) b++;
      if (!won && ko[i]) c++;
    });
    const baseWins = base.filter(Boolean).length;
    return {
      stageId: stage.id,
      axis,
      declared: declaredDemandsOf(stage).includes(axis),
      baseWins,
      koWins: ko.filter(Boolean).length,
      b,
      c,
      p: mcnemarExactP(b, c),
      unmeasurable: unmeasurableReason(axis, baseWins, cards, stage.map),
    };
  });
};

/** 主要対比か（宣言軸のうち anti-air と mass-answer のみ。§8.2.15(c)） */
const isPrimary = (cell: Cell): boolean =>
  cell.declared && (cell.axis === 'anti-air' || cell.axis === 'mass-answer');

const render = (cells: readonly Cell[], holmByCell: ReadonlyMap<Cell, number>): string =>
  cells
    .map((cell) => {
      const ratio = cell.baseWins === 0 ? NaN : cell.koWins / cell.baseWins;
      const holm = holmByCell.get(cell);
      // **最終レビュー I4。** `declared`（宣言軸）だけで ★ を付けると、宣言軸12本
      // のうち7本が「★付きの探索的行」になり、主要5本より多くなる。主要対比
      // （`isPrimary`）と宣言軸を別の記号に分け、転記時の読み違いを防ぐ。
      const marker = isPrimary(cell) ? '◎' : cell.declared ? '★' : ' ';
      return (
        `  ${marker}${cell.stageId.padEnd(10)} ${cell.axis.padEnd(12)}` +
        ` 基準 ${String(cell.baseWins).padStart(3)}/${N}` +
        ` ko ${String(cell.koWins).padStart(3)}/${N}` +
        ` 比 ${Number.isNaN(ratio) ? ' n/a ' : ratio.toFixed(3)}` +
        ` b=${String(cell.b).padStart(3)} c=${String(cell.c).padStart(3)}` +
        ` p=${cell.p.toExponential(3)}` +
        ` holm=${holm === undefined ? '     -' : holm.toFixed(5)}` +
        (cell.unmeasurable === '' ? '' : `  [測定不能: ${cell.unmeasurable}]`)
      );
    })
    .join('\n');

describe.skip('G3 要求軸の監査', () => {
  jest.setTimeout(1800000);

  it('主要デッキ（全軸充足12枚）', () => {
    const cells = PROVISIONAL_STAGES.flatMap((stage) => measure(stage, AUDIT_FULL_DECK));
    const primary = cells.filter(isPrimary);

    // **測定不能でも族から外さない**（§8.2.15(g)）。データを見てから族を変えないため
    const holmByCell = new Map<Cell, number>();
    holmAdjust(primary.map((cell) => cell.p)).forEach((adjusted, i) => {
      const cell = primary[i];
      if (cell) holmByCell.set(cell, adjusted);
    });

    const unmeasurable = primary.filter((cell) => cell.unmeasurable !== '');
    console.log(
      [
        `=== 主要デッキ（シード ${SEED_FROM}..${SEED_FROM + N - 1}）===`,
        `主要対比 ${primary.length} 本（Holm 補正あり・族サイズは固定）。それ以外は探索的（補正なし）`,
        `◎=主要対比（Holm 補正あり） ★=宣言軸だが探索的 空白=非宣言軸`,
        // 最終レビュー I5: §8.2.15(o) が列挙した禁止のうち、判定票 §8.2.16 の
        // 「交絡」欄を埋める現場で最も踏まれやすい2つをここに同行させる
        `※ 軸どうしの効果量を比較してはならない（二値2つ・用量2つで非可比。§8.2.15(o)）`,
        `※ mass-answer 腕と heavy-hit 腕は独立な証拠ではない（どちらも火砲台×2 を書き換える）`,
        `測定不能 ${unmeasurable.length} 本（§8.2.15(k): 2本以上なら評価不能）`,
        render(cells, holmByCell),
      ].join('\n')
    );

    // 構造的な検査のみ。合否の閾値は置かない（判定票へ転記する）
    expect(primary).toHaveLength(5);
    // 最終レビュー M7: 24セルのうち1つでも出れば通っていた。網羅性を構造で固定する
    // （閾値ではないので事前登録 §8.2.15(q) に抵触しない）
    expect(cells).toHaveLength(PROVISIONAL_STAGES.length * DEMAND_AXES.length);
    expect(cells.every((cell) => Number.isFinite(cell.p))).toBe(true);
  });

  it.each(Object.values(PRESET_DECKS).map((p) => [p.id, p.cards] as const))(
    '%s デッキ（探索的）',
    (presetId, cards) => {
      const cells = PROVISIONAL_STAGES.flatMap((stage) => measure(stage, cards));
      console.log(
        [
          `=== ${presetId}（探索的・補正なし）===`,
          `◎=主要対比（Holm 補正あり） ★=宣言軸だが探索的 空白=非宣言軸`,
          `※ 軸どうしの効果量を比較してはならない（二値2つ・用量2つで非可比。§8.2.15(o)）`,
          `※ mass-answer 腕と heavy-hit 腕は独立な証拠ではない（どちらも火砲台×2 を書き換える）`,
          render(cells, new Map<Cell, number>()),
        ].join('\n')
      );
      // 最終レビュー M7: 構造 assert を強化する
      expect(cells).toHaveLength(PROVISIONAL_STAGES.length * DEMAND_AXES.length);
      expect(cells.every((cell) => Number.isFinite(cell.p))).toBe(true);
    }
  );
});
