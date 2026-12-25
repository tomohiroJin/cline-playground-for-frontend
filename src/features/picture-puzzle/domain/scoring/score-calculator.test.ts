import {
  calculateScore,
  SCORE_CONSTANTS,
  determineRank,
  RANK_THRESHOLDS,
  ScoreInput,
} from './score-calculator';
import { getDivisionStandard } from './division-standard';
import { VALID_DIVISIONS } from '../constants';

const { BASE_SCORE, MOVE_WEIGHT, HINT_RATIO } = SCORE_CONSTANTS;

/** 4×4 を目安どおりに解いた入力 */
const standard4 = getDivisionStandard(4);
const input = (over: Partial<ScoreInput> = {}): ScoreInput => ({
  actualMoves: standard4.moves,
  elapsedSeconds: standard4.seconds,
  hintUsed: false,
  division: 4,
  ...over,
});

describe('ScoreCalculator', () => {
  describe('calculateScore', () => {
    it('目安の手数・時間で解くと満点の★★★になる', () => {
      const score = calculateScore(input());
      expect(score.totalScore).toBe(BASE_SCORE);
      expect(score.rank).toBe('★★★');
    });

    it('目安より速く少ない手数で解いても加点しない', () => {
      const score = calculateScore(input({ actualMoves: 5, elapsedSeconds: 0 }));
      expect(score.totalScore).toBe(BASE_SCORE);
    });

    it('手数が目安の2倍だと、手数の分が半分になる', () => {
      const score = calculateScore(input({ actualMoves: standard4.moves * 2 }));
      expect(score.totalScore).toBe(BASE_SCORE * (1 - MOVE_WEIGHT / 2));
    });

    it('時間が目安の2倍だと、時間の分が半分になる', () => {
      const score = calculateScore(input({ elapsedSeconds: standard4.seconds * 2 }));
      expect(score.totalScore).toBe(BASE_SCORE * (1 - (1 - MOVE_WEIGHT) / 2));
    });

    it('ヒント使用で点が下がる', () => {
      const score = calculateScore(input({ hintUsed: true }));
      expect(score.totalScore).toBe(BASE_SCORE * HINT_RATIO);
    });

    it('同じ出来栄えなら、難易度が高いほど点が高い', () => {
      const totals = VALID_DIVISIONS.map(division => {
        const { moves, seconds } = getDivisionStandard(division);
        return calculateScore(input({ actualMoves: moves, elapsedSeconds: seconds, division }))
          .totalScore;
      });
      expect(totals).toEqual([...totals].sort((a, b) => a - b));
      expect(new Set(totals).size).toBe(totals.length);
    });

    it('倍率が決まっていない分割数では、4×4 と同じ基準・倍率 1.0 で計算する', () => {
      expect(calculateScore(input({ division: 7 })).totalScore).toBe(BASE_SCORE);
    });

    it('返却値にすべてのフィールドが含まれる', () => {
      expect(calculateScore(input({ actualMoves: 10, elapsedSeconds: 30 }))).toEqual({
        totalScore: BASE_SCORE,
        moveCount: 10,
        elapsedTime: 30,
        hintUsed: false,
        division: 4,
        rank: '★★★',
        standardMoves: standard4.moves,
        standardSeconds: standard4.seconds,
      });
    });
  });

  describe('すべての分割数に共通する性質', () => {
    describe.each([...VALID_DIVISIONS])('%i 分割', division => {
      const { moves, seconds } = getDivisionStandard(division);
      const rankAt = (ratio: number) =>
        calculateScore({
          actualMoves: moves * ratio,
          elapsedSeconds: seconds * ratio,
          hintUsed: false,
          division,
        }).rank;

      it('目安に対する比でランクが決まり、★★★からクリアまで取り得る', () => {
        expect(rankAt(1)).toBe('★★★');
        expect(rankAt(1.25)).toBe('★★★');
        expect(rankAt(2)).toBe('★★☆');
        expect(rankAt(5)).toBe('★☆☆');
        expect(rankAt(6)).toBe('クリア');
      });

      it('どれだけ手数と時間がかかっても 0 点にはならない', () => {
        const score = calculateScore({
          actualMoves: moves * 100,
          elapsedSeconds: seconds * 100,
          hintUsed: true,
          division,
        });
        expect(score.totalScore).toBeGreaterThan(0);
      });
    });
  });

  describe('determineRank', () => {
    it('8000以上は★★★', () => {
      expect(determineRank(RANK_THRESHOLDS.THREE_STAR)).toBe('★★★');
      expect(determineRank(10000)).toBe('★★★');
    });

    it('5000〜7999は★★☆', () => {
      expect(determineRank(RANK_THRESHOLDS.TWO_STAR)).toBe('★★☆');
      expect(determineRank(7999)).toBe('★★☆');
    });

    it('2000〜4999は★☆☆', () => {
      expect(determineRank(RANK_THRESHOLDS.ONE_STAR)).toBe('★☆☆');
      expect(determineRank(4999)).toBe('★☆☆');
    });

    it('2000未満はクリア', () => {
      expect(determineRank(1999)).toBe('クリア');
      expect(determineRank(0)).toBe('クリア');
    });
  });
});
