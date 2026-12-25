import { ADOPTION, MAX_ATTEMPTS, adoptBoarHour, adoptHour, adoptNight, evaluateBoard, hasCollision } from './evaluate';
import type { AdoptedBoard } from './evaluate';
import { GREEDY_BOT, LOOKAHEAD_BOT, runBot, runBotNight } from './bots';
import type { HourBoard } from './hour-board';
import { createBoarHour } from './hour-board';
import { countChoices } from './choices';
import { isDangerAt, placementsAt } from './danger';
import { HOUR_IDS, HOUR_RULES } from './rules';
import type { HourId } from './rules';
import { NO_CHARMS, STARTING_CHARMS, createInitialState, resolveTurn } from './turn';
import type { Charms, PlayerAction } from './turn';
import { FIXED_BOAR_HOUR, playActions } from '../test-helpers';

const SEEDS = Array.from({ length: 100 }, (_, index) => index + 1);

// 刻ごとに、番号 1〜100 の盤面を作っておく（重いので、テストの外で1度だけ）
const ADOPTED_BY_HOUR: Readonly<Record<HourId, ReadonlyArray<AdoptedBoard>>> = {
  boar: SEEDS.flatMap((seed) => adoptHour(seed, 'boar') ?? []),
  rat: SEEDS.flatMap((seed) => adoptHour(seed, 'rat') ?? []),
  ox: SEEDS.flatMap((seed) => adoptHour(seed, 'ox') ?? []),
  tiger: SEEDS.flatMap((seed) => adoptHour(seed, 'tiger') ?? []),
};

type SplitTally = { readonly split: number; readonly turns: number };

// 手順の各手番のうち、「見覚えできる手」と「見覚えにならない安全な手」の両方があった手番の数
const countSplitTurns = (board: HourBoard, route: ReadonlyArray<PlayerAction>, from = createInitialState(board)): SplitTally => {
  const tally = route.reduce(
    (current, action) => {
      if (current.state.status !== 'playing') return current;
      const { safeMoves, memorizeMoves } = countChoices(board, current.state);
      const result = resolveTurn(board, current.state, action);
      return {
        state: result.ok ? result.value : current.state,
        split: current.split + (memorizeMoves > 0 && safeMoves > memorizeMoves ? 1 : 0),
        turns: current.turns + 1,
      };
    },
    { state: from, split: 0, turns: 0 }
  );
  return { split: tally.split, turns: tally.turns };
};

const addTallies = (tallies: ReadonlyArray<SplitTally>): SplitTally =>
  tallies.reduce((total, tally) => ({ split: total.split + tally.split, turns: total.turns + tally.turns }), { split: 0, turns: 0 });

const sumSplitTurns = (
  adopted: ReadonlyArray<AdoptedBoard>,
  pick: (adopted: AdoptedBoard) => ReadonlyArray<PlayerAction>
): SplitTally => addTallies(adopted.map((one) => countSplitTurns(one.board, pick(one))));

const countCaught = (adopted: ReadonlyArray<AdoptedBoard>, charms: Charms): number =>
  adopted.filter(({ board }) => runBot(board, GREEDY_BOT, charms).final.status === 'caught').length;

const total = (adopted: ReadonlyArray<AdoptedBoard>, pick: (adopted: AdoptedBoard) => number): number =>
  adopted.reduce((sum, one) => sum + pick(one), 0);

// 刻ごとの計測値（その刻だけを、最初の状態から遊ぶ）
const measureHour = (adopted: ReadonlyArray<AdoptedBoard>) => ({
  adopted: adopted.length,
  retried: adopted.filter(({ attempt }) => attempt > 0).length,
  maxAttempt: Math.max(...adopted.map(({ attempt }) => attempt)),
  minSafeCells: Math.min(...adopted.map(({ report }) => report.minSafeCells)),
  bestScoreTotal: total(adopted, ({ bestScore }) => bestScore),
  lookaheadScoreTotal: total(adopted, ({ report }) => report.lookahead.final.score),
  carefulScoreTotal: total(adopted, ({ report }) => report.careful.final.score),
  carefulRatioMax: Math.round(Math.max(...adopted.map(({ bestScore, report }) => report.careful.final.score / bestScore)) * 1000) / 1000,
  greedyCaughtWithoutCharms: countCaught(adopted, NO_CHARMS),
  greedyCaughtWithCollar: countCaught(adopted, STARTING_CHARMS),
  carefulCaught: adopted.filter(({ report }) => report.careful.final.status === 'caught').length,
  lookaheadCaught: adopted.filter(({ report }) => report.lookahead.final.status === 'caught').length,
  splitOnBestRoute: sumSplitTurns(adopted, ({ bestRoute }) => bestRoute),
  splitOnLookaheadBot: sumSplitTurns(adopted, ({ report }) => report.lookahead.route),
  exploredMax: Math.max(...adopted.map(({ report }) => report.best?.explored ?? 0)),
  exploredTotal: total(adopted, ({ report }) => report.best?.explored ?? 0),
});

// 四刻を通して、3手先まで読むボットに打たせる（得点・見覚えた種・御札を持ち越す）
const NIGHT_LOOKAHEAD = SEEDS.map((_, index) => {
  const boards = HOUR_IDS.map((hour) => ADOPTED_BY_HOUR[hour][index].board);
  const runs = runBotNight(boards, LOOKAHEAD_BOT);
  const tallies = runs.map((run, hourIndex) => {
    const previous = runs[hourIndex - 1]?.final;
    const from = previous
      ? createInitialState(boards[hourIndex], previous.charms, { score: previous.score, memorized: previous.memorized })
      : createInitialState(boards[hourIndex]);
    return countSplitTurns(boards[hourIndex], run.route, from);
  });
  return { runs, tallies };
});

// 番号 1〜100 の計測値。split は「見覚えできる手と安全な手が分かれていた手番」の数（続行の条件は30%以上）
const RECORD = {
  // 亥: 最善の手順 414/1200 = 34.5%、3手読み 334/1193 = 28.0%。欲張りが見つかる: 御札なし 61%、襟の守りあり 46%
  boar: {
    adopted: 100,
    retried: 7,
    maxAttempt: 2,
    minSafeCells: 23,
    bestScoreTotal: 44460,
    lookaheadScoreTotal: 30880,
    carefulScoreTotal: 4750,
    carefulRatioMax: 0.2,
    greedyCaughtWithoutCharms: 61,
    greedyCaughtWithCollar: 46,
    carefulCaught: 5,
    lookaheadCaught: 2,
    splitOnBestRoute: { split: 414, turns: 1200 },
    splitOnLookaheadBot: { split: 334, turns: 1193 },
    exploredMax: 2869,
    exploredTotal: 192287,
  },
  // 子: 最善の手順 538/1400 = 38.4%、3手読み 398/1392 = 28.6%。欲張りが見つかる: 御札なし 69%、襟の守りあり 49%
  rat: {
    adopted: 100,
    retried: 63,
    maxAttempt: 9,
    minSafeCells: 25,
    bestScoreTotal: 65180,
    lookaheadScoreTotal: 39790,
    carefulScoreTotal: 4600,
    carefulRatioMax: 0.1,
    greedyCaughtWithoutCharms: 69,
    greedyCaughtWithCollar: 49,
    carefulCaught: 8,
    lookaheadCaught: 2,
    splitOnBestRoute: { split: 538, turns: 1400 },
    splitOnLookaheadBot: { split: 398, turns: 1392 },
    exploredMax: 8731,
    exploredTotal: 494645,
  },
  // 丑: 最善の手順 895/1600 = 55.9%、3手読み 857/1590 = 53.9%。欲張りが見つかる: 御札なし 68%、襟の守りあり 53%
  ox: {
    adopted: 100,
    retried: 8,
    maxAttempt: 1,
    minSafeCells: 21,
    bestScoreTotal: 97510,
    lookaheadScoreTotal: 56830,
    carefulScoreTotal: 4900,
    carefulRatioMax: 0.183,
    greedyCaughtWithoutCharms: 68,
    greedyCaughtWithCollar: 53,
    carefulCaught: 6,
    lookaheadCaught: 2,
    splitOnBestRoute: { split: 895, turns: 1600 },
    splitOnLookaheadBot: { split: 857, turns: 1590 },
    exploredMax: 52788,
    exploredTotal: 2315266,
  },
  // 寅: 最善の手順 688/1800 = 38.2%、3手読み 691/1785 = 38.7%。欲張りが見つかる: 御札なし 50%、襟の守りあり 39%
  tiger: {
    adopted: 100,
    retried: 25,
    maxAttempt: 3,
    minSafeCells: 17,
    bestScoreTotal: 121920,
    lookaheadScoreTotal: 69820,
    carefulScoreTotal: 22610,
    carefulRatioMax: 0.333,
    greedyCaughtWithoutCharms: 50,
    greedyCaughtWithCollar: 39,
    carefulCaught: 12,
    lookaheadCaught: 2,
    splitOnBestRoute: { split: 688, turns: 1800 },
    splitOnLookaheadBot: { split: 691, turns: 1785 },
    exploredMax: 67568,
    exploredTotal: 1296962,
  },
};

// 四刻を通した、3手先まで読むボット。夜明けまで届いたのは 92。分かれていた手番は通しで 2200/5760 = 38.2%
// （刻ごとに 28.0%・28.6%・54.6%・38.3%）
const NIGHT_RECORD = {
  reachedDawn: 92,
  caughtInHour: [2, 2, 2, 2],
  scoreTotal: 137100,
  splitByHour: [
    { split: 334, turns: 1193 },
    { split: 390, turns: 1364 },
    { split: 833, turns: 1526 },
    { split: 643, turns: 1677 },
  ],
  splitThroughNight: { split: 2200, turns: 5760 },
};

describe('evaluate（盤面の採用条件）', () => {
  describe('evaluateBoard', () => {
    it('固定の盤面は、どの条件にも外れない', () => {
      const report = evaluateBoard(FIXED_BOAR_HOUR);

      expect(report.failures).toEqual([]);
      expect(report.best?.score).toBe(570);
      expect(report.careful.final.score).toBe(50);
      expect(report.minSafeCells).toBeGreaterThanOrEqual(ADOPTION.minSafeCells);
    });

    it('生還できる手順がない盤面は、unsolvable として外れる', () => {
      const noEscape = { ...createBoarHour([{ x: 3, y: 2 }, { x: 3, y: 3 }], [0, 1, 2, 3]), turnLimit: 1 };

      expect(evaluateBoard(noEscape).failures).toContain('unsolvable');
    });

    it('見覚えの機会がなく、慎重なボットと最善点が同じになる盤面は、careful-too-high として外れる', () => {
      // 鬼しかいない（鬼は隣に入れないので、見覚えられない）
      const oniOnly: HourBoard = { ...FIXED_BOAR_HOUR, members: [{ yokai: 'oni', delay: 0 }] };

      expect(evaluateBoard(oniOnly)).toMatchObject({ best: { score: 50 }, failures: ['careful-too-high'] });
    });
  });

  describe('hasCollision', () => {
    it('道筋が自分を横切るところで2体が同じマスに重なる盤面を見つける', () => {
      // (3,3) を2手目と6手目に通る。時差 4 の2体が、6手目に重なる
      const path = [
        { x: 5, y: 3 }, { x: 4, y: 3 }, { x: 3, y: 3 }, { x: 2, y: 3 },
        { x: 2, y: 4 }, { x: 3, y: 4 }, { x: 3, y: 3 }, { x: 3, y: 2 },
      ];

      expect(hasCollision(createBoarHour(path, [0, 4, 9, 10]))).toBe(true);
      expect(hasCollision(createBoarHour(path, [0, 3, 9, 10]))).toBe(false);
    });
  });

  describe('生成側の決まり', () => {
    it('開始位置が0手目の危険マスに入っている盤面は、start-in-danger として外れる', () => {
      // 鬼火が、開始位置の隣から始まる
      const besideStart: HourBoard = {
        ...FIXED_BOAR_HOUR,
        tsuji: { kind: 'hi', loop: [{ x: 3, y: 4 }, { x: 4, y: 4 }, { x: 4, y: 5 }, { x: 3, y: 5 }], offset: 0 },
      };

      expect(evaluateBoard(besideStart).failures).toContain('start-in-danger');
    });

    it('辻の妖怪と行列が同じマスに重なる盤面も、collision として見つける', () => {
      // 天狗が道筋の上にいる
      const onPath: HourBoard = { ...FIXED_BOAR_HOUR, tsuji: { kind: 'ten', position: { x: 5, y: 2 } } };

      expect(hasCollision(onPath)).toBe(true);
    });
  });

  describe.each(HOUR_IDS)('adoptHour（%s の刻、100シード）', (hour) => {
    const adopted = ADOPTED_BY_HOUR[hour];

    it('どのシードでも、決められた回数のうちに採用できる盤面が見つかる', () => {
      expect(adopted).toHaveLength(SEEDS.length);
      expect(adopted.every(({ attempt }) => attempt < MAX_ATTEMPTS)).toBe(true);
    });

    it('手数と行列の数が、刻の決まりのとおりである', () => {
      const rule = HOUR_RULES[hour];

      expect(adopted.every(({ board }) => board.turnLimit === rule.turnLimit)).toBe(true);
      expect(adopted.every(({ board }) => board.members.length === rule.processionSize)).toBe(true);
      expect(adopted.every(({ board }) => board.tsuji?.kind === rule.tsuji)).toBe(true);
    });

    it('2体が同じマスに重なる手番がなく、開始位置は0手目の危険マスでない', () => {
      const faulty = adopted.filter(({ board }) => {
        const overlaps = Array.from({ length: board.turnLimit + 1 }, (_, step) => step).some((step) => {
          const keys = placementsAt(board, step).map(({ position }) => `${position.x},${position.y}`);
          return new Set(keys).size !== keys.length;
        });
        return overlaps || isDangerAt(board, 0, [], board.playerStart);
      });

      expect(faulty).toEqual([]);
    });

    it('条件1: 御札を使わずに生還できる手順がある', () => {
      const survived = adopted.filter(
        ({ board, report }) => playActions(board, report.survivalRoute ?? [], NO_CHARMS).status === 'survived'
      );

      expect(survived).toHaveLength(adopted.length);
    });

    it('条件2: どの手番でも、安全なマスが2つ以上ある', () => {
      expect(Math.min(...adopted.map(({ report }) => report.minSafeCells))).toBeGreaterThanOrEqual(ADOPTION.minSafeCells);
    });

    it('条件3: 慎重なボットの得点が、最善点の35%以下である', () => {
      const ratios = adopted.map(({ bestScore, report }) => report.careful.final.score / bestScore);

      expect(Math.max(...ratios)).toBeLessThanOrEqual(ADOPTION.carefulRatioMax);
    });

    it('条件5: 3手先まで読むボットの得点が、慎重なボットと最善点の間に入る', () => {
      const outside = adopted.filter(({ bestScore, report }) => {
        const score = report.lookahead.final.score;
        return score < report.careful.final.score || score > bestScore;
      });

      expect(outside).toEqual([]);
    });

    it('最善の手順を打ち直すと、最善点になる', () => {
      const mismatched = adopted.filter(({ board, bestRoute, bestScore }) => {
        const final = playActions(board, bestRoute);
        return final.status !== 'survived' || final.score !== bestScore;
      });

      expect(mismatched).toEqual([]);
    });
  });

  describe('adoptNight', () => {
    it('四刻（亥・子・丑・寅）の盤面を、順に返す', () => {
      expect(adoptNight(20261225)?.map(({ board }) => board.hour)).toEqual(['boar', 'rat', 'ox', 'tiger']);
    });

    it('同じシードからは、いつも同じ盤面と最善点になる', () => {
      expect(JSON.stringify(adoptNight(20261225))).toBe(JSON.stringify(adoptNight(20261225)));
      expect(JSON.stringify(adoptBoarHour(20261225))).toBe(JSON.stringify(adoptNight(20261225)?.[0]));
    });
  });

  describe('計測の記録（100シード。生成や決まりを変えたら、ここの数字を測り直す）', () => {
    it('刻ごとの計測値（その刻だけを、最初の状態から遊ぶ）', () => {
      expect({
        boar: measureHour(ADOPTED_BY_HOUR.boar),
        rat: measureHour(ADOPTED_BY_HOUR.rat),
        ox: measureHour(ADOPTED_BY_HOUR.ox),
        tiger: measureHour(ADOPTED_BY_HOUR.tiger),
      }).toEqual(RECORD);
    });

    it('四刻を通して、3手先まで読むボットに打たせたときの計測値', () => {
      const lastOf = NIGHT_LOOKAHEAD.map(({ runs }) => runs[runs.length - 1].final);

      expect({
        reachedDawn: lastOf.filter((final) => final.status === 'survived').length,
        caughtInHour: HOUR_IDS.map((_, hourIndex) => NIGHT_LOOKAHEAD.filter(({ runs }) => runs.length === hourIndex + 1 && runs[hourIndex].final.status === 'caught').length),
        scoreTotal: lastOf.reduce((sum, final) => sum + final.score, 0),
        splitByHour: HOUR_IDS.map((_, hourIndex) => addTallies(NIGHT_LOOKAHEAD.flatMap(({ tallies }) => tallies[hourIndex] ?? []))),
        splitThroughNight: addTallies(NIGHT_LOOKAHEAD.flatMap(({ tallies }) => tallies)),
      }).toEqual(NIGHT_RECORD);
    });
  });

  describe('条件4（欲張りのボットが、100シード中50%以上で見つかる）', () => {
    it.each(HOUR_IDS)('%s の刻: 御札を使わないとき、50%%以上で見つかる', (hour) => {
      const adopted = ADOPTED_BY_HOUR[hour];

      expect(countCaught(adopted, NO_CHARMS) / adopted.length).toBeGreaterThanOrEqual(ADOPTION.greedyCaughtRatioMin);
    });

    it('襟の守りを持たせると、丑の刻のほかは50%を下回る（条件は変えず、計測値として記録する）', () => {
      const below = HOUR_IDS.filter(
        (hour) => countCaught(ADOPTED_BY_HOUR[hour], STARTING_CHARMS) / ADOPTED_BY_HOUR[hour].length < ADOPTION.greedyCaughtRatioMin
      );

      expect(below).toEqual(['boar', 'rat', 'tiger']);
    });
  });

  describe('判定の重さ', () => {
    // 目標は「1盤面の判定が100ミリ秒以内」。実時間は、カバレッジ計測や並列実行、実行機の速さで何倍も変わるので、
    // ここでは実行環境で変わらない量（最善点の探索で調べた状態の数）で確かめる。
    // 目安の根拠: 手元では、判定の全体（探索・ボット・安全なマスの数え上げ）が1状態あたり 1.3〜2.5 マイクロ秒。
    // その10倍遅い実行機（CI のカバレッジ計測つきで約8倍だった）でも100ミリ秒に収まるのは、100ms ÷ 25µs = 4000 状態まで。
    const MAX_EXPLORED_STATES = 4000;

    const exploredMaxOf = (hour: HourId): number =>
      Math.max(...ADOPTED_BY_HOUR[hour].map(({ report }) => report.best?.explored ?? Infinity));

    it('亥の刻は、1盤面で調べる状態が、100ミリ秒ぶんの目安（4000）以内に収まる', () => {
      expect(exploredMaxOf('boar')).toBeLessThanOrEqual(MAX_EXPLORED_STATES);
    });

    it('子・丑・寅の刻は、いまは目安を超えている（最大 8731・52788・67568。数値は変えず、超えていることを記録する）', () => {
      // 妖怪と御札が増えるぶん、見覚えた種の組み合わせが増える。手元の実時間は1盤面あたり平均 9・30・20 ミリ秒
      expect(HOUR_IDS.filter((hour) => exploredMaxOf(hour) > MAX_EXPLORED_STATES)).toEqual(['rat', 'ox', 'tiger']);
    });

    it('調べた状態の数は、同じ盤面なら何度測っても同じ', () => {
      const sample = HOUR_IDS.flatMap((hour) => ADOPTED_BY_HOUR[hour].slice(0, 5));
      const measure = (): ReadonlyArray<number> => sample.map(({ board }) => evaluateBoard({ ...board }).best?.explored ?? 0);

      expect(measure()).toEqual(sample.map(({ report }) => report.best?.explored));
    });
  });
});
