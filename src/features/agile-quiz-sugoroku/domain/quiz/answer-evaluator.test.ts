/**
 * 回答処理の純粋計算ロジックのテスト
 */
import {
  computeAnswerResult,
  computeDebtDelta,
  nextGameStats,
} from './answer-evaluator';
import { EVENTS, INITIAL_GAME_STATS } from '../constants';
import type { Difficulty, GameStats } from '../types';

describe('回答処理の純粋計算ロジック', () => {
  // ── computeAnswerResult ──────────────────────

  describe('computeAnswerResult - 回答結果計算', () => {
    it('正解時にcorrect=trueを返す', () => {
      // Arrange & Act
      const result = computeAnswerResult({
        optionIndex: 1,
        correctAnswer: 1,
        speed: 3.0,
        eventId: 'planning',
      });

      // Assert
      expect(result.correct).toBe(true);
      expect(result.speed).toBe(3.0);
      expect(result.eventId).toBe('planning');
    });

    it('不正解時にcorrect=falseを返す', () => {
      // Arrange & Act
      const result = computeAnswerResult({
        optionIndex: 0,
        correctAnswer: 1,
        speed: 5.0,
        eventId: 'impl1',
      });

      // Assert
      expect(result.correct).toBe(false);
    });
  });

  // ── computeDebtDelta ─────────────────────────

  describe('computeDebtDelta - 難易度による負債の増え方', () => {
    it.each([
      ['easy', 'impl1', 3],
      ['easy', 'test1', 2],
      ['normal', 'impl1', 5],
      ['hard', 'impl1', 10],
      ['hard', 'test1', 6],
      ['extreme', 'impl1', 15],
      ['extreme', 'test1', 15],
      ['extreme', 'refinement', 15],
    ] as const)('%s の %s で不正解なら負債 +%i', (difficulty, eventId, expected) => {
      expect(computeDebtDelta(false, eventId, difficulty)).toBe(expected);
    });

    it('同じ誤答列なら、合計は hard が normal の2倍、extreme は1ミス15以上になる', () => {
      const misses = ['planning', 'impl1', 'test1', 'refinement', 'impl2', 'test2', 'review'];
      const total = (difficulty: Difficulty) =>
        misses.reduce((sum, eventId) => sum + computeDebtDelta(false, eventId, difficulty), 0);
      expect(total('normal')).toBe(20);
      expect(total('hard')).toBe(40);
      // 負債の出る5工程がどれも最低値の15になる（実装は3倍でも15）
      expect(total('extreme')).toBe(75);
    });

    it('extreme でも、正解や負債の出ない工程では増えない', () => {
      expect(computeDebtDelta(true, 'impl1', 'extreme')).toBe(0);
      expect(computeDebtDelta(false, 'planning', 'extreme')).toBe(0);
    });
  });

  describe('computeDebtDelta - 負債増分計算', () => {
    it('正解時はどのイベントでもdebt=0', () => {
      expect(computeDebtDelta(true, 'impl1')).toBe(0);
      expect(computeDebtDelta(true, 'test1')).toBe(0);
      expect(computeDebtDelta(true, 'refinement')).toBe(0);
    });

    it('不正解+impl系で負債5pt', () => {
      expect(computeDebtDelta(false, 'impl1')).toBe(5);
      expect(computeDebtDelta(false, 'impl2')).toBe(5);
    });

    it('不正解+test系で負債3pt', () => {
      expect(computeDebtDelta(false, 'test1')).toBe(3);
      expect(computeDebtDelta(false, 'test2')).toBe(3);
    });

    it('不正解+refinementで負債4pt', () => {
      expect(computeDebtDelta(false, 'refinement')).toBe(4);
    });

    it('不正解+planning/reviewで負債0pt', () => {
      expect(computeDebtDelta(false, 'planning')).toBe(0);
      expect(computeDebtDelta(false, 'review')).toBe(0);
    });
  });

  // ── nextGameStats ────────────────────────────

  describe('緊急対応の見返りとつけ', () => {
    it('正解すると、どの難易度でも負債が2減る', () => {
      expect(computeDebtDelta(true, 'emergency')).toBe(-2);
      expect(computeDebtDelta(true, 'emergency', 'extreme')).toBe(-2);
    });

    it.each([['easy', 5], ['normal', 10], ['hard', 20], ['extreme', 30]] as const)(
      '%s で外すと負債が %i 増える', (difficulty, debt) => {
        expect(computeDebtDelta(false, 'emergency', difficulty)).toBe(debt);
      });

    it('外したときの負債は、どの工程で外すよりも大きい', () => {
      const worstEvent = Math.max(...EVENTS.map(event => computeDebtDelta(false, event.id)));
      expect(computeDebtDelta(false, 'emergency')).toBeGreaterThan(worstEvent);
    });

    it('返済中のスプリントの正解だけを、返済中の正解として数える', () => {
      const correct = { correct: true, speed: 3, eventId: 'planning' };
      const first = nextGameStats({ ...INITIAL_GAME_STATS }, correct, 0);
      const second = nextGameStats(first, correct, 0, true);
      const third = nextGameStats(second, { ...correct, correct: false }, 0, true);
      expect([first, second, third].map(s => s.repayingCorrect)).toEqual([0, 1, 1]);
    });

    it('負債は0より小さくならない', () => {
      const answer = { correct: true, speed: 3, eventId: 'emergency' };
      expect(nextGameStats({ ...INITIAL_GAME_STATS, debt: 12 }, answer, -5).debt).toBe(7);
      expect(nextGameStats({ ...INITIAL_GAME_STATS, debt: 3 }, answer, -5).debt).toBe(0);
    });
  });

  describe('nextGameStats - コンボ計算', () => {
    it('正解でコンボが1増加', () => {
      // Arrange & Act
      const result = nextGameStats(
        { ...INITIAL_GAME_STATS },
        { correct: true, speed: 3.0, eventId: 'planning' },
        0,
      );

      // Assert
      expect(result.combo).toBe(1);
    });

    it('連続正解でコンボが積み上がる', () => {
      // Arrange & Act
      let stats: GameStats = { ...INITIAL_GAME_STATS };
      stats = nextGameStats(stats, { correct: true, speed: 3.0, eventId: 'planning' }, 0);
      stats = nextGameStats(stats, { correct: true, speed: 4.0, eventId: 'impl1' }, 0);
      stats = nextGameStats(stats, { correct: true, speed: 2.0, eventId: 'test1' }, 0);

      // Assert
      expect(stats.combo).toBe(3);
    });

    it('不正解でコンボがリセット', () => {
      // Arrange
      let stats = nextGameStats(
        { ...INITIAL_GAME_STATS },
        { correct: true, speed: 3.0, eventId: 'planning' },
        0,
      );
      stats = nextGameStats(stats, { correct: true, speed: 3.0, eventId: 'impl1' }, 0);
      expect(stats.combo).toBe(2);

      // Act
      stats = nextGameStats(stats, { correct: false, speed: 5.0, eventId: 'test1' }, 3);

      // Assert
      expect(stats.combo).toBe(0);
    });

    it('maxComboは最大値を保持', () => {
      // Arrange: 3連続正解
      let stats: GameStats = { ...INITIAL_GAME_STATS };
      stats = nextGameStats(stats, { correct: true, speed: 3.0, eventId: 'planning' }, 0);
      stats = nextGameStats(stats, { correct: true, speed: 3.0, eventId: 'impl1' }, 0);
      stats = nextGameStats(stats, { correct: true, speed: 3.0, eventId: 'test1' }, 0);
      expect(stats.maxCombo).toBe(3);

      // Act: 不正解でリセット後、2連続正解
      stats = nextGameStats(stats, { correct: false, speed: 5.0, eventId: 'refinement' }, 4);
      stats = nextGameStats(stats, { correct: true, speed: 3.0, eventId: 'impl2' }, 0);
      stats = nextGameStats(stats, { correct: true, speed: 3.0, eventId: 'test2' }, 0);

      // Assert
      expect(stats.combo).toBe(2);
      expect(stats.maxCombo).toBe(3);
    });

    it('新しいmaxComboが達成されると更新', () => {
      // Arrange
      const stats: GameStats = { ...INITIAL_GAME_STATS, maxCombo: 2, combo: 2 };

      // Act
      const result = nextGameStats(stats, { correct: true, speed: 3.0, eventId: 'planning' }, 0);

      // Assert
      expect(result.combo).toBe(3);
      expect(result.maxCombo).toBe(3);
    });
  });

  describe('nextGameStats - 速度計算', () => {
    it('回答速度がspeeds配列に記録される', () => {
      // Arrange & Act
      const result = nextGameStats(
        { ...INITIAL_GAME_STATS },
        { correct: true, speed: 3.5, eventId: 'planning' },
        0,
      );

      // Assert
      expect(result.speeds).toEqual([3.5]);
    });

    it('複数回答で速度が蓄積される', () => {
      // Arrange & Act
      let stats: GameStats = { ...INITIAL_GAME_STATS };
      stats = nextGameStats(stats, { correct: true, speed: 3.0, eventId: 'planning' }, 0);
      stats = nextGameStats(stats, { correct: false, speed: 7.0, eventId: 'impl1' }, 5);

      // Assert
      expect(stats.speeds).toEqual([3.0, 7.0]);
    });
  });

  describe('nextGameStats - 緊急対応カウント', () => {
    it('emergencyイベントでemergencyCountが増加', () => {
      // Arrange & Act
      const result = nextGameStats(
        { ...INITIAL_GAME_STATS },
        { correct: true, speed: 3.0, eventId: 'emergency' },
        0,
      );

      // Assert
      expect(result.emergencyCount).toBe(1);
    });

    it('emergency正解でemergencySuccessも増加', () => {
      // Arrange & Act
      const result = nextGameStats(
        { ...INITIAL_GAME_STATS },
        { correct: true, speed: 3.0, eventId: 'emergency' },
        0,
      );

      // Assert
      expect(result.emergencySuccess).toBe(1);
    });

    it('emergency不正解ではemergencySuccessは増えない', () => {
      // Arrange & Act
      const result = nextGameStats(
        { ...INITIAL_GAME_STATS },
        { correct: false, speed: 5.0, eventId: 'emergency' },
        0,
      );

      // Assert
      expect(result.emergencyCount).toBe(1);
      expect(result.emergencySuccess).toBe(0);
    });

    it('通常イベントではemergencyCount/emergencySuccessは変わらない', () => {
      // Arrange & Act
      const result = nextGameStats(
        { ...INITIAL_GAME_STATS },
        { correct: true, speed: 3.0, eventId: 'planning' },
        0,
      );

      // Assert
      expect(result.emergencyCount).toBe(0);
      expect(result.emergencySuccess).toBe(0);
    });
  });

  describe('nextGameStats - 正答数・回答数・負債', () => {
    it('正解でtotalCorrectが増加', () => {
      // Arrange & Act
      const result = nextGameStats(
        { ...INITIAL_GAME_STATS },
        { correct: true, speed: 3.0, eventId: 'planning' },
        0,
      );

      // Assert
      expect(result.totalCorrect).toBe(1);
      expect(result.totalQuestions).toBe(1);
    });

    it('不正解でtotalCorrectは増えないがtotalQuestionsは増える', () => {
      // Arrange & Act
      const result = nextGameStats(
        { ...INITIAL_GAME_STATS },
        { correct: false, speed: 5.0, eventId: 'planning' },
        0,
      );

      // Assert
      expect(result.totalCorrect).toBe(0);
      expect(result.totalQuestions).toBe(1);
    });

    it('負債は累積される', () => {
      // Arrange & Act
      let stats: GameStats = { ...INITIAL_GAME_STATS };
      stats = nextGameStats(stats, { correct: false, speed: 5.0, eventId: 'impl1' }, 5);
      stats = nextGameStats(stats, { correct: false, speed: 5.0, eventId: 'test1' }, 3);

      // Assert
      expect(stats.debt).toBe(8);
    });
  });

  // ── 境界値テスト ──────────────────────────────

  describe('境界値', () => {
    it('スコア 0: 全問不正解で totalCorrect=0', () => {
      // Arrange & Act
      const result = nextGameStats(
        { ...INITIAL_GAME_STATS },
        { correct: false, speed: 15.0, eventId: 'planning' },
        0,
      );

      // Assert
      expect(result.totalCorrect).toBe(0);
      expect(result.totalQuestions).toBe(1);
    });

    it('負債 0: 正解時は負債が増えない', () => {
      // Arrange
      const stats = { ...INITIAL_GAME_STATS, debt: 0 };

      // Act
      const result = nextGameStats(stats, { correct: true, speed: 3.0, eventId: 'impl1' }, 0);

      // Assert
      expect(result.debt).toBe(0);
    });

    it('speed=0 でも正常に記録される', () => {
      // Arrange & Act
      const result = nextGameStats(
        { ...INITIAL_GAME_STATS },
        { correct: true, speed: 0, eventId: 'planning' },
        0,
      );

      // Assert
      expect(result.speeds).toEqual([0]);
    });

    it('combo=0 から不正解でも combo=0 のまま', () => {
      // Arrange & Act
      const result = nextGameStats(
        { ...INITIAL_GAME_STATS },
        { correct: false, speed: 5.0, eventId: 'planning' },
        0,
      );

      // Assert
      expect(result.combo).toBe(0);
      expect(result.maxCombo).toBe(0);
    });

    it('大量の負債が正しく累積される', () => {
      // Arrange & Act
      let stats: GameStats = { ...INITIAL_GAME_STATS };
      for (let i = 0; i < 20; i++) {
        stats = nextGameStats(stats, { correct: false, speed: 5.0, eventId: 'impl1' }, 5);
      }

      // Assert
      expect(stats.debt).toBe(100);
      expect(stats.totalQuestions).toBe(20);
    });
  });
});
