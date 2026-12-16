import {
  evaluateIteration8Gates, K1_MIN_GAP_POINTS, K2_MAX_EXCESS_POINTS, K4_MIN_PERCENT, K4_MAX_PERCENT,
  type ArmId, type ExpeditionCell, type StageCell,
} from './iteration8-gates';
import type { StageTempo, StageTier } from '../../domain/expedition/stage-definition';

const RUNS = 200;
const ARMS: readonly ArmId[] = ['swift-greedy', 'heavy-ramp', 'balanced-greedy', 'balanced-ramp'];
const TIERS: readonly StageTier[] = [1, 2, 3];
const TEMPOS: readonly StageTempo[] = ['rush', 'late'];
/** 専門の勝ち数（200 ラン中）。層が上がるほど下がる。層3 は 50% */
const SPECIALIST_WINS: Readonly<Record<StageTier, number>> = { 1: 160, 2: 120, 3: 100 };

const stageIdOf = (tier: StageTier, tempo: StageTempo): string => `t${tier}-${tempo}`;
const specialistOf = (tempo: StageTempo): ArmId => (tempo === 'rush' ? 'swift-greedy' : 'heavy-ramp');

/**
 * 全ゲートが Pass する基準の表。専門は SPECIALIST_WINS、相手は 40 勝（20pt）少なく、
 * 中間型は 10 勝（5pt）少ない。`overrides` は `<stageId>|<arm>` の勝ち数を上書きする
 */
const stageCells = (overrides: Readonly<Record<string, number>> = {}): StageCell[] =>
  TIERS.flatMap((tier) =>
    TEMPOS.flatMap((tempo) =>
      ARMS.map((arm): StageCell => {
        const stageId = stageIdOf(tier, tempo);
        const base = SPECIALIST_WINS[tier];
        const defaultWins = arm === specialistOf(tempo) ? base : arm.startsWith('balanced') ? base - 10 : base - 40;
        return { stageId, tier, tempo, arm, wins: overrides[`${stageId}|${arm}`] ?? defaultWins, runs: RUNS };
      })
    )
  );

/** 遠征セル: rushCount 0〜3 × 4組。`cleared` は (rushCount, arm) で上書きできる */
const expeditionCells = (overrides: Readonly<Record<string, number>> = {}): ExpeditionCell[] =>
  ([0, 1, 2, 3] as const).flatMap((rushCount) =>
    ARMS.map((arm): ExpeditionCell => {
      const specialist = rushCount >= 2 ? 'swift-greedy' : 'heavy-ramp';
      const defaultCleared = arm === specialist ? 60 : arm.startsWith('balanced') ? 50 : 20;
      return { rushCount, arm, cleared: overrides[`${rushCount}|${arm}`] ?? defaultCleared, runs: 100 };
    })
  );

const failLines = (details: readonly string[]): string[] => details.filter((d) => d.startsWith('[Fail]'));

describe('定数', () => {
  it('設計書 §6.2 の値', () => {
    expect([K1_MIN_GAP_POINTS, K2_MAX_EXCESS_POINTS, K4_MIN_PERCENT, K4_MAX_PERCENT]).toEqual([15, 5, 30, 80]);
  });
});

describe('基準の表', () => {
  it('全ゲートが Pass し、Fail の行が無い', () => {
    const r = evaluateIteration8Gates(stageCells(), expeditionCells());
    expect([r.k1.pass, r.k2.pass, r.k3.pass, r.k4.pass, r.k5.pass]).toEqual([true, true, true, true, true]);
    [r.k1, r.k2, r.k3, r.k4, r.k5].forEach((g) => expect(failLines(g.details)).toEqual([]));
  });
});

describe('K1: 専門 − 相手 ≥ 15pt', () => {
  // t2-rush の swift を 120 に固定し、heavy を変える（200 ラン: 1勝 = 0.5pt）
  it('15pt ちょうどで Pass', () => {
    const r = evaluateIteration8Gates(stageCells({ 't2-rush|heavy-ramp': 90 }), expeditionCells());
    expect(r.k1.pass).toBe(true);
  });

  it('14.5pt で Fail し、Fail したステージ id が details に入る', () => {
    const r = evaluateIteration8Gates(stageCells({ 't2-rush|heavy-ramp': 91 }), expeditionCells());
    expect(r.k1.pass).toBe(false);
    const fails = failLines(r.k1.details);
    expect(fails).toHaveLength(1);
    expect(fails[0]).toContain('t2-rush');
  });

  it('相手の組が専門を 20pt 上回ると Fail（差を絶対値で取らない）', () => {
    const r = evaluateIteration8Gates(stageCells({ 't2-rush|heavy-ramp': 160 }), expeditionCells());
    expect(r.k1.pass).toBe(false);
    expect(failLines(r.k1.details)[0]).toContain('t2-rush');
  });

  it('late のステージは heavy-ramp が専門（swift が近いと Fail）', () => {
    const r = evaluateIteration8Gates(stageCells({ 't1-late|swift-greedy': 150 }), expeditionCells());
    expect(r.k1.pass).toBe(false);
    expect(failLines(r.k1.details)[0]).toContain('t1-late');
  });

  it('ラン数が違うセルでも整数の交差積で比べる（swift 300/1000 = 30% と heavy 60/200 = 30% は差 0pt）', () => {
    const cells = stageCells().map((c) =>
      c.stageId === 't3-rush' && c.arm === 'swift-greedy' ? { ...c, wins: 300, runs: 1000 } : c
    );
    // swift 30.0%、heavy 60/200 = 30.0% → 差 0pt で Fail
    const r = evaluateIteration8Gates(cells, expeditionCells());
    expect(failLines(r.k1.details)[0]).toContain('t3-rush');
  });
});

describe('K2: 中間型 − 専門 ≤ 5pt', () => {
  it('中間型が専門をちょうど 5pt 上回る（専門 120、中間型 130）と Pass', () => {
    const r = evaluateIteration8Gates(stageCells({ 't2-rush|balanced-greedy': 130 }), expeditionCells());
    expect(r.k2.pass).toBe(true);
  });

  it('balanced-ramp が 5.5pt 上回ると Fail し、Fail したステージ id が details に入る', () => {
    const r = evaluateIteration8Gates(stageCells({ 't2-rush|balanced-ramp': 131 }), expeditionCells());
    expect(r.k2.pass).toBe(false);
    const fails = failLines(r.k2.details);
    expect(fails).toHaveLength(1);
    expect(fails[0]).toContain('t2-rush');
  });

  it('balanced-greedy が 5.5pt 上回っても Fail する（両方の中間型を見る）', () => {
    const r = evaluateIteration8Gates(stageCells({ 't2-rush|balanced-greedy': 131 }), expeditionCells());
    expect(r.k2.pass).toBe(false);
    expect(failLines(r.k2.details)[0]).toContain('t2-rush');
  });

  it('中間型が専門より低いのは Pass（片側の条件）', () => {
    const r = evaluateIteration8Gates(
      stageCells({ 't1-late|balanced-greedy': 0, 't1-late|balanced-ramp': 0 }),
      expeditionCells()
    );
    expect(r.k2.pass).toBe(true);
  });
});

describe('K3: 層の平均勝率が 層1 ≥ 層2 ≥ 層3', () => {
  it('層が等しい（≥ の境界）は Pass', () => {
    // swift: 層1 = t1-rush 専門 + t1-late 相手。層2 と同じ合計に揃える
    const r = evaluateIteration8Gates(
      stageCells({ 't1-rush|swift-greedy': 120, 't1-late|swift-greedy': 80 }),
      expeditionCells()
    );
    expect(r.k3.pass).toBe(true);
  });

  it('層2 と層3 が等しい（≥ の境界）は Pass', () => {
    // swift: 層2 = 120 + 80 = 200、層3 = t3-rush を 140 にして 140 + 60 = 200
    const r = evaluateIteration8Gates(stageCells({ 't3-rush|swift-greedy': 140 }), expeditionCells());
    expect(r.k3.pass).toBe(true);
  });

  it('層の中でラン数が違うと、勝ちの和÷ランの和 と 勝率の平均 で結果が分かれる', () => {
    // swift の層1: 100/100（100%）と 0/900（0%）。勝率の平均は 50%（層2 の 50% 以上）だが、
    // 勝ちの和÷ランの和は 100/1000 = 10% で層2 の 50% を下回る → Fail が正しい
    const cells = stageCells().map((c) => {
      if (c.arm !== 'swift-greedy') return c;
      if (c.stageId === 't1-rush') return { ...c, wins: 100, runs: 100 };
      if (c.stageId === 't1-late') return { ...c, wins: 0, runs: 900 };
      return c;
    });
    const r = evaluateIteration8Gates(cells, expeditionCells());
    expect(r.k3.pass).toBe(false);
    expect(failLines(r.k3.details)).toHaveLength(1);
    expect(failLines(r.k3.details)[0]).toContain('swift-greedy');
  });

  it('層2 が層1 を上回ると、その組だけ Fail する', () => {
    const r = evaluateIteration8Gates(stageCells({ 't1-rush|swift-greedy': 20 }), expeditionCells());
    expect(r.k3.pass).toBe(false);
    const fails = failLines(r.k3.details);
    expect(fails).toHaveLength(1);
    expect(fails[0]).toContain('swift-greedy');
  });

  it('層3 が層2 を上回る組は Fail する', () => {
    const r = evaluateIteration8Gates(
      stageCells({ 't3-rush|balanced-ramp': 200, 't3-late|balanced-ramp': 200 }),
      expeditionCells()
    );
    expect(r.k3.pass).toBe(false);
    expect(failLines(r.k3.details).some((l) => l.includes('balanced-ramp'))).toBe(true);
  });
});

describe('K4: 層3 の専門の勝率が 30%〜80%', () => {
  it('30% ちょうど（60/200）と 80% ちょうど（160/200）で Pass', () => {
    const r = evaluateIteration8Gates(
      stageCells({ 't3-rush|swift-greedy': 60, 't3-late|heavy-ramp': 160 }),
      expeditionCells()
    );
    expect(r.k4.pass).toBe(true);
  });

  it('29.5% で Fail し、Fail したステージ id が details に入る', () => {
    const r = evaluateIteration8Gates(stageCells({ 't3-late|heavy-ramp': 59 }), expeditionCells());
    expect(r.k4.pass).toBe(false);
    const fails = failLines(r.k4.details);
    expect(fails).toHaveLength(1);
    expect(fails[0]).toContain('t3-late');
  });

  it('80.5% で Fail する', () => {
    const r = evaluateIteration8Gates(stageCells({ 't3-rush|swift-greedy': 161 }), expeditionCells());
    expect(r.k4.pass).toBe(false);
    expect(failLines(r.k4.details)[0]).toContain('t3-rush');
  });

  it('層1・2 のステージは対象外', () => {
    const r = evaluateIteration8Gates(stageCells({ 't1-rush|swift-greedy': 0 }), expeditionCells());
    expect(r.k4.pass).toBe(true);
  });
});

describe('K5: 遠征の型ごとの踏破率', () => {
  it('専門が中間型と同率（≥ の境界）なら Pass', () => {
    const r = evaluateIteration8Gates(
      stageCells(),
      expeditionCells({ '2|swift-greedy': 50, '3|swift-greedy': 50 })
    );
    expect(r.k5.pass).toBe(true);
  });

  it('速い2本以上で swift が中間型に負けると Fail（rushCount 2・3 をまとめる）', () => {
    // swift: 2→40, 3→50 の合計 90/200 = 45%、balanced-ramp は 50% のまま
    const r = evaluateIteration8Gates(
      stageCells(),
      expeditionCells({ '2|swift-greedy': 40, '3|swift-greedy': 50 })
    );
    expect(r.k5.pass).toBe(false);
    const fails = failLines(r.k5.details);
    expect(fails).toHaveLength(1);
    expect(fails[0]).toContain('速い2本以上');
  });

  it('速い1本以下で heavy が中間型の片方にでも負けると Fail', () => {
    const r = evaluateIteration8Gates(
      stageCells(),
      expeditionCells({ '0|balanced-greedy': 80 })
    );
    expect(r.k5.pass).toBe(false);
    expect(failLines(r.k5.details)[0]).toContain('速い1本以下');
  });

  it('群の合計で比べる（片方の rushCount で負けても合計で勝てば Pass）', () => {
    const r = evaluateIteration8Gates(
      stageCells(),
      expeditionCells({ '0|heavy-ramp': 40, '1|heavy-ramp': 80 })
    );
    // heavy: 120/200 = 60%、balanced: 100/200 = 50%
    expect(r.k5.pass).toBe(true);
  });
});

describe('欠陥のある入力（黙って Pass させない）', () => {
  it('ステージが5つしかないと例外（1ステージ丸ごと欠け）', () => {
    const cells = stageCells().filter((c) => c.stageId !== 't1-late');
    expect(() => evaluateIteration8Gates(cells, expeditionCells())).toThrow('6');
  });

  it('ステージが7つあっても例外', () => {
    const extra = stageCells().filter((c) => c.stageId === 't1-late').map((c) => ({ ...c, stageId: 't1-extra' }));
    expect(() => evaluateIteration8Gates([...stageCells(), ...extra], expeditionCells())).toThrow('6');
  });

  it('層3 のステージが2つでないと例外', () => {
    const cells = stageCells().map((c) => (c.stageId === 't3-late' ? { ...c, tier: 2 as StageTier } : c));
    expect(() => evaluateIteration8Gates(cells, expeditionCells())).toThrow('層3');
  });

  it('ステージのセルの重複は例外', () => {
    const dup = stageCells().filter((c) => c.stageId === 't1-rush' && c.arm === 'swift-greedy');
    expect(() => evaluateIteration8Gates([...stageCells(), ...dup], expeditionCells())).toThrow('t1-rush');
  });

  it('遠征のセルの重複は例外', () => {
    const dup = expeditionCells().filter((c) => c.rushCount === 2 && c.arm === 'swift-greedy');
    expect(() => evaluateIteration8Gates(stageCells(), [...expeditionCells(), ...dup])).toThrow('遠征');
  });

  it('ステージのセルが欠けていると例外', () => {
    const cells = stageCells().filter((c) => !(c.stageId === 't1-rush' && c.arm === 'heavy-ramp'));
    expect(() => evaluateIteration8Gates(cells, expeditionCells())).toThrow('t1-rush');
  });
});
