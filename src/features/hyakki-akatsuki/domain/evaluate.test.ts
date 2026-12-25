import { ADOPTION, MAX_ATTEMPTS, adoptBoarHour, evaluateBoard, hasCollision } from './evaluate';
import type { AdoptedBoard } from './evaluate';
import { GREEDY_BOT, runBot } from './bots';
import type { HourBoard } from './boar-hour';
import { createBoarHour } from './boar-hour';
import { countChoices } from './choices';
import { memberPositionAt } from './danger';
import { solveBestScore } from './solver';
import { NO_CHARMS, createInitialState, resolveTurn } from './turn';
import type { PlayerAction } from './turn';
import { FIXED_BOAR_HOUR, playActions } from '../test-helpers';

const SEEDS = Array.from({ length: 100 }, (_, index) => index + 1);
const ADOPTED: ReadonlyArray<AdoptedBoard> = SEEDS.flatMap((seed) => {
  const adopted = adoptBoarHour(seed);
  return adopted ? [adopted] : [];
});

// 手順の各手番のうち、「見覚えできる手」と「見覚えにならない安全な手」の両方があった手番の数
const countSplitTurns = (board: HourBoard, route: ReadonlyArray<PlayerAction>): { split: number; turns: number } =>
  route.reduce(
    (tally, action) => {
      if (tally.state.status !== 'playing') return tally;
      const { safeMoves, memorizeMoves } = countChoices(board, tally.state);
      const result = resolveTurn(board, tally.state, action);
      return {
        state: result.ok ? result.value : tally.state,
        split: tally.split + (memorizeMoves > 0 && safeMoves > memorizeMoves ? 1 : 0),
        turns: tally.turns + 1,
      };
    },
    { state: createInitialState(board), split: 0, turns: 0 }
  );

const sumSplitTurns = (pick: (adopted: AdoptedBoard) => ReadonlyArray<PlayerAction>): { split: number; turns: number } =>
  ADOPTED.map((adopted) => countSplitTurns(adopted.board, pick(adopted))).reduce(
    (total, tally) => ({ split: total.split + tally.split, turns: total.turns + tally.turns }),
    { split: 0, turns: 0 }
  );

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

  describe('adoptBoarHour（100シード）', () => {
    it('どのシードでも、決められた回数のうちに採用できる盤面が見つかる', () => {
      expect(ADOPTED).toHaveLength(SEEDS.length);
      expect(ADOPTED.every((adopted) => adopted.attempt < MAX_ATTEMPTS)).toBe(true);
    });

    it('同じシードからは、いつも同じ盤面と最善点になる', () => {
      expect(JSON.stringify(adoptBoarHour(20261225))).toBe(JSON.stringify(adoptBoarHour(20261225)));
    });

    it('2体が同じマスに重なる手番がない', () => {
      const overlaps = ADOPTED.filter(({ board }) =>
        Array.from({ length: board.turnLimit + 1 }, (_, step) => step).some((step) => {
          const keys = board.members.flatMap((member) => {
            const position = memberPositionAt(board, member, step);
            return position ? [`${position.x},${position.y}`] : [];
          });
          return new Set(keys).size !== keys.length;
        })
      );

      expect(overlaps).toEqual([]);
    });

    it('条件1: 御札を使わずに生還できる手順がある', () => {
      const survived = ADOPTED.filter(
        ({ board, report }) => playActions(board, report.survivalRoute ?? [], NO_CHARMS).status === 'survived'
      );

      expect(survived).toHaveLength(ADOPTED.length);
    });

    it('条件2: どの手番でも、安全なマスが2つ以上ある', () => {
      expect(Math.min(...ADOPTED.map(({ report }) => report.minSafeCells))).toBeGreaterThanOrEqual(2);
    });

    it('条件3: 慎重なボットの得点が、最善点の35%以下である', () => {
      const ratios = ADOPTED.map(({ bestScore, report }) => report.careful.final.score / bestScore);

      expect(Math.max(...ratios)).toBeLessThanOrEqual(0.35);
    });

    it('条件4: 欲張りのボットが、御札を使わないとき、100シード中50%以上で見つかる', () => {
      const caught = ADOPTED.filter(({ board }) => runBot(board, GREEDY_BOT, NO_CHARMS).final.status === 'caught');

      expect(caught.length / ADOPTED.length).toBeGreaterThanOrEqual(0.5);
    });

    it('条件5: 3手先まで読むボットの得点が、慎重なボットと最善点の間に入る', () => {
      const outside = ADOPTED.filter(({ bestScore, report }) => {
        const score = report.lookahead.final.score;
        return score < report.careful.final.score || score > bestScore;
      });

      expect(outside).toEqual([]);
    });
  });

  describe('計測の記録（100シード。生成や決まりを変えたら、ここの数字を測り直す）', () => {
    it('「見覚えできる手と安全な手が分かれていた手番」の数', () => {
      expect({
        bestRoute: sumSplitTurns(({ bestRoute }) => bestRoute),
        bestRouteWithoutCharms: sumSplitTurns(({ board }) => solveBestScore(board, 'without-charms')?.route ?? []),
        lookaheadBot: sumSplitTurns(({ report }) => report.lookahead.route),
      }).toEqual({
        // 御札を使う最善の手順: 421 / 1200 = 35.1%（続行の条件は30%以上）
        bestRoute: { split: 421, turns: 1200 },
        // 御札を使わない最善の手順: 399 / 1200 = 33.3%
        bestRouteWithoutCharms: { split: 399, turns: 1200 },
        // 3手先まで読むボット: 334 / 1193 = 28.0%
        lookaheadBot: { split: 334, turns: 1193 },
      });
    });

    it('ボットの成績と最善点', () => {
      const total = (pick: (adopted: AdoptedBoard) => number): number =>
        ADOPTED.reduce((sum, adopted) => sum + pick(adopted), 0);

      expect({
        bestScoreTotal: total(({ bestScore }) => bestScore),
        lookaheadScoreTotal: total(({ report }) => report.lookahead.final.score),
        carefulScoreTotal: total(({ report }) => report.careful.final.score),
        // 欲張りのボットが見つかった盤面の数。襟の守りがあると50を下回る（条件4に外れる）
        greedyCaughtWithCollar: ADOPTED.filter(({ board }) => runBot(board, GREEDY_BOT).final.status === 'caught').length,
        greedyCaughtWithoutCharms: ADOPTED.filter(({ board }) => runBot(board, GREEDY_BOT, NO_CHARMS).final.status === 'caught').length,
        bestScoreWithoutCharmsTotal: total(({ board }) => solveBestScore(board, 'without-charms')?.score ?? 0),
        carefulCaught: ADOPTED.filter(({ report }) => report.careful.final.status === 'caught').length,
        lookaheadCaught: ADOPTED.filter(({ report }) => report.lookahead.final.status === 'caught').length,
        retried: ADOPTED.filter(({ attempt }) => attempt > 0).length,
      }).toEqual({
        bestScoreTotal: 44460,
        bestScoreWithoutCharmsTotal: 37230,
        lookaheadScoreTotal: 30880,
        carefulScoreTotal: 4750,
        greedyCaughtWithCollar: 46,
        greedyCaughtWithoutCharms: 61,
        carefulCaught: 5,
        lookaheadCaught: 2,
        retried: 7,
      });
    });
  });

  describe('判定の重さ', () => {
    // 目標は「1盤面の判定が100ミリ秒以内」。実時間は、カバレッジ計測や並列実行、実行機の速さで何倍も変わるので、
    // ここでは実行環境で変わらない量（最善点の探索で調べた状態の数）に上限を置いて確かめる。
    // 上限の根拠: 手元では、判定の全体（探索・ボット・安全なマスの数え上げ）が1状態あたり約 2.5 マイクロ秒
    // （100盤面で 157181 状態、約390ミリ秒）。その10倍遅い実行機（CI のカバレッジ計測つきで約8倍だった）でも
    // 100ミリ秒に収まるのは 100ms ÷ 25µs = 4000 状態まで。
    const MAX_EXPLORED_STATES = 4000;

    it('1盤面の最善点の探索で調べる状態が、100ミリ秒ぶんの上限（4000）以内に収まる', () => {
      const explored = ADOPTED.map(({ board }) => evaluateBoard(board).best?.explored ?? Infinity);

      expect(Math.max(...explored)).toBeLessThanOrEqual(MAX_EXPLORED_STATES);
    });

    it('調べた状態の数は、同じ盤面なら何度測っても同じ（計測値: 最大 2768、合計 157181）', () => {
      const measure = (): ReadonlyArray<number> => ADOPTED.map(({ board }) => evaluateBoard({ ...board }).best?.explored ?? 0);

      const first = measure();

      expect(measure()).toEqual(first);
      expect(Math.max(...first)).toBe(2768);
      expect(first.reduce((sum, count) => sum + count, 0)).toBe(157181);
    });
  });
});
