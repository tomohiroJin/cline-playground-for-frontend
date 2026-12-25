import {
  computeRank,
  comboMult,
  calcEffBf,
  visLabel,
  wPick,
  computePoints,
  computeStageBonus,
  buildSummary,
  isAdjacentTo,
  calculateDailyReward,
} from './scoring';

describe('calculateDailyReward', () => {
  it('初回プレイで50pt獲得する', () => {
    const result = calculateDailyReward({
      score: 100,
      previousBest: 0,
      isFirstPlay: true,
    });

    expect(result.reward).toBe(50 + 10); // 初回50 + ベスト更新10
    expect(result.isNewBest).toBe(true);
  });

  it('自己ベスト更新で差分の10%が加算される', () => {
    const result = calculateDailyReward({
      score: 500,
      previousBest: 200,
      isFirstPlay: false,
    });

    expect(result.reward).toBe(30); // (500-200)*0.1 = 30
    expect(result.isNewBest).toBe(true);
  });

  it('自己ベストを更新しない場合は0pt', () => {
    const result = calculateDailyReward({
      score: 100,
      previousBest: 500,
      isFirstPlay: false,
    });

    expect(result.reward).toBe(0);
    expect(result.isNewBest).toBe(false);
  });

  it('初回プレイかつベスト更新で両方加算される', () => {
    const result = calculateDailyReward({
      score: 1000,
      previousBest: 0,
      isFirstPlay: true,
    });

    // 初回50 + ベスト更新(1000*0.1)=100 = 150
    expect(result.reward).toBe(150);
    expect(result.isNewBest).toBe(true);
  });

  it('同点はベスト更新にならない', () => {
    const result = calculateDailyReward({
      score: 500,
      previousBest: 500,
      isFirstPlay: false,
    });

    expect(result.reward).toBe(0);
    expect(result.isNewBest).toBe(false);
  });
});

describe('wPick', () => {
  it('重みに基づいてインデックスを返す', () => {
    // rng を固定して最初の要素を選択
    const result = wPick([10, 0, 0], [], () => 0.05);
    expect(result).toBe(0);
  });

  it('rng が上限付近の値を返す場合にも有効なインデックスを返す', () => {
    const result = wPick([1, 1, 1], [], () => 0.9999);
    expect(result).toBeGreaterThanOrEqual(0);
    expect(result).toBeLessThan(3);
  });

  it('全要素がexcludeされた場合に-1を返す', () => {
    const result = wPick([1, 2, 3], [0, 1, 2], () => 0.5);
    expect(result).toBe(-1);
  });

  it('Set で exclude を指定できる', () => {
    // インデックス0を除外 → 残り[0,1,1]の重み配分でインデックス1か2を返す
    const result = wPick([1, 1, 1], new Set([0]), () => 0.01);
    expect(result).toBe(1);
  });
});

describe('buildSummary', () => {
  it('スコア倍率が表示される', () => {
    const result = buildSummary({
      scoreMult: 1.5,
      st: { mu: [1, 2, 4], rs: [], sf: [], wm: 0, cm: 0, sh: 0, sp: 0, db: 0, cb: 0, bfSet: [0, 4, 6], autoBlock: 0 },
      slowMod: 0,
      speedMod: 0,
      revive: 0,
      comboBonus: 0,
    });
    expect(result).toContain('SCORE×1.5');
  });

  it('避難所情報を含むサマリーを生成する', () => {
    const game = {
      scoreMult: 1,
      st: { mu: [1, 2, 4], rs: [], sf: [0, 2], wm: 0, cm: 0, sh: 0, sp: 0, db: 0, cb: 0, bfSet: [0, 4, 6], autoBlock: 0 },
      slowMod: 0,
      speedMod: 0,
      revive: 0,
      comboBonus: 0,
    };
    const result = buildSummary(game);
    expect(result).toContain('避難所:L,R');
  });

  it('速度増加（FAST）情報を含むサマリーを生成する', () => {
    const game = {
      scoreMult: 1,
      st: { mu: [1, 2, 4], rs: [], sf: [], wm: 0, cm: 0, sh: 0, sp: 0, db: 0, cb: 0, bfSet: [0, 4, 6], autoBlock: 0 },
      slowMod: 0,
      speedMod: -0.2,
      revive: 0,
      comboBonus: 0,
    };
    const result = buildSummary(game);
    expect(result).toContain('FAST+20%');
  });

  it('全修飾が含まれるサマリーを生成する', () => {
    const game = {
      scoreMult: 1.5,
      st: { mu: [1, 2, 4], rs: [], sf: [1], wm: 0, cm: 0, sh: 0, sp: 0, db: 0, cb: 0, bfSet: [0, 4, 6], autoBlock: 0 },
      slowMod: 0.15,
      speedMod: -0.2,
      revive: 1,
      comboBonus: 0.5,
    };
    const result = buildSummary(game);
    expect(result).toContain('SCORE×1.5');
    expect(result).toContain('避難所:C');
    expect(result).toContain('SLOW-15%');
    expect(result).toContain('FAST+20%');
    expect(result).toContain('REVIVE×1');
    expect(result).toContain('COMBO+0.5');
  });

  it('修飾がない場合は空文字列を返す', () => {
    const game = {
      scoreMult: 1,
      st: { mu: [1, 2, 4], rs: [], sf: [], wm: 0, cm: 0, sh: 0, sp: 0, db: 0, cb: 0, bfSet: [0, 4, 6], autoBlock: 0 },
      slowMod: 0,
      speedMod: 0,
      revive: 0,
      comboBonus: 0,
    };
    const result = buildSummary(game);
    expect(result).toBe('');
  });
});

describe('computeRank', () => {
  it('スコア0の場合はランクEを返す', () => {
    const result = computeRank(0, false, 0);
    expect(result.g).toBe('E');
  });

  it('高スコアで全クリアの場合は高ランクを返す', () => {
    const result = computeRank(10000, true, 5);
    expect(result.g).not.toBe('E');
  });
});

describe('comboMult', () => {
  it('コンボ0の場合は基本倍率を返す', () => {
    expect(comboMult(0, 0)).toBe(1);
  });

  it('コンボ3で1.5倍', () => {
    expect(comboMult(3, 0)).toBe(1.5);
  });

  it('コンボ5で2倍', () => {
    expect(comboMult(5, 0)).toBe(2);
  });

  it('コンボボーナスが加算される（コンボ3以上）', () => {
    expect(comboMult(3, 0.5)).toBe(2.0);
  });

  it('コンボ2以下ではボーナスは加算されない', () => {
    expect(comboMult(2, 0.5)).toBe(1);
  });
});

describe('calcEffBf', () => {
  it('基本予告段数を返す', () => {
    const bf0 = [2, 4, 6];
    expect(calcEffBf(bf0, 0, 0, -1, 0, 0)).toBe(2);
    expect(calcEffBf(bf0, 1, 0, -1, 0, 0)).toBe(4);
    expect(calcEffBf(bf0, 2, 0, -1, 0, 0)).toBe(6);
  });

  it('adj修正が適用される', () => {
    const bf0 = [2, 4, 6];
    expect(calcEffBf(bf0, 0, -1, -1, 0, 0)).toBe(1);
  });

  it('adjLane指定で追加修正', () => {
    const bf0 = [2, 4, 6];
    expect(calcEffBf(bf0, 1, 0, 1, -2, 0)).toBe(2);
  });

  it('結果は0〜ROWS-1にクランプされる', () => {
    const bf0 = [0, 0, 0];
    expect(calcEffBf(bf0, 0, -10, -1, 0, 0)).toBe(0);
    expect(calcEffBf(bf0, 0, 100, -1, 0, 0)).toBe(7);
  });
});

describe('visLabel', () => {
  it('7以上はSAFE', () => {
    expect(visLabel(7)).toBe('SAFE');
    expect(visLabel(8)).toBe('SAFE');
  });

  it('4〜6はMID', () => {
    expect(visLabel(4)).toBe('MID');
    expect(visLabel(6)).toBe('MID');
  });

  it('3以下はRISK', () => {
    expect(visLabel(3)).toBe('RISK');
    expect(visLabel(0)).toBe('RISK');
  });
});

describe('computePoints', () => {
  it('基本ポイント計算', () => {
    const pts = computePoints(2, 1, 1, 1, 0);
    expect(pts).toBe(20);
  });

  it('コンボ倍率が反映される', () => {
    const pts = computePoints(2, 1.5, 1, 1, 0);
    expect(pts).toBe(30);
  });

  it('ベースボーナスが反映される', () => {
    const pts = computePoints(1, 1, 1, 1, 5);
    expect(pts).toBe(15);
  });
});

describe('computeStageBonus', () => {
  it('ステージ0の基本ボーナス', () => {
    const bn = computeStageBonus(0, 0, 1, 0, 0);
    expect(bn).toBe(50);
  });

  it('ステージ番号に応じてボーナス増加', () => {
    const bn = computeStageBonus(2, 0, 1, 0, 0);
    expect(bn).toBe(150);
  });

  it('高コンボでボーナス加算', () => {
    const bn1 = computeStageBonus(0, 0, 1, 3, 0);
    const bn2 = computeStageBonus(0, 0, 1, 5, 0);
    expect(bn1).toBe(80);
    expect(bn2).toBe(150);
  });

  it('ニアミス3回以上でボーナス加算', () => {
    const bn = computeStageBonus(0, 0, 1, 0, 3);
    expect(bn).toBe(100);
  });
});

describe('isAdjacentTo', () => {
  it('隣接レーンを検知する', () => {
    expect(isAdjacentTo([0], 1)).toBe(true);
    expect(isAdjacentTo([2], 1)).toBe(true);
  });

  it('非隣接レーンはfalse', () => {
    expect(isAdjacentTo([0], 2)).toBe(false);
    expect(isAdjacentTo([2], 0)).toBe(false);
  });

  it('同一レーンはfalse', () => {
    expect(isAdjacentTo([1], 1)).toBe(false);
  });

  it('空配列はfalse', () => {
    expect(isAdjacentTo([], 1)).toBe(false);
  });
});
