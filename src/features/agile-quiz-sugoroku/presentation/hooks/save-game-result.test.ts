/**
 * ゲーム終了時の保存のテスト
 */
import { createGameStats, createHistoryEntry } from '../../domain/testing/test-factories';
import type { Difficulty } from '../../domain/types';
import { GameResultRepository } from '../../infrastructure/storage/game-repository';
import { HistoryRepository } from '../../infrastructure/storage/history-repository';
import { LocalStorageAdapter } from '../../infrastructure/storage/local-storage-adapter';
import { classifyTeam, gradeGame, saveGameResult } from './save-game-result';

const finishedGame = (difficulty: Difficulty) => ({
  derived: { correctRate: 71, averageSpeed: 6, stability: 80, sprintCorrectRates: [71] },
  stats: createGameStats({ totalCorrect: 5, totalQuestions: 7, debt: 10 }),
  log: [],
  tagStats: {},
  incorrectQuestions: [],
  difficulty,
});

describe('saveGameResult', () => {
  beforeEach(() => localStorage.clear());

  it('遊んだ難易度を、前回の結果と履歴の両方に残す', () => {
    const game = finishedGame('hard');
    saveGameResult(game, classifyTeam(game));

    const storage = new LocalStorageAdapter();
    expect(new GameResultRepository(storage).load()?.difficulty).toBe('hard');
    expect(new HistoryRepository(storage).loadAll().map(h => h.difficulty)).toEqual(['hard']);
  });

  it('負債を返済したスプリントの正解は、評価では割り引き、記録する正答率では割り引かない', () => {
    // 素点は 正答率71 → 70.0 で B、5問とも返済中なら 正答率50 → 59.4 で C
    const game = finishedGame('normal');
    const repaid = { ...game, stats: { ...game.stats, repayingCorrect: 5 } };
    expect([gradeGame(game).grade, gradeGame(repaid).grade]).toEqual(['B', 'C']);
    saveGameResult(repaid, classifyTeam(repaid));
    expect(new HistoryRepository(new LocalStorageAdapter()).loadAll()[0]).toMatchObject({ grade: 'C', correctRate: 71 });
  });

  describe('累計で数える実績', () => {
    const TOTALS_KEY = 'aqs_lifetime_totals';
    const savedTotals = () => JSON.parse(localStorage.getItem(TOTALS_KEY) ?? 'null');
    const saveHistory = (count: number, totalCorrect: number) =>
      localStorage.setItem('aqs_history', JSON.stringify(
        Array.from({ length: count }, () => createHistoryEntry({ totalCorrect, teamTypeId: 'agile' }))));
    /** 1回遊び終える（正解は5問） */
    const finishOnce = () => {
      const game = finishedGame('normal');
      return saveGameResult(game, classifyTeam(game)).map(a => a.id);
    };

    it('今ある履歴の合計から始め、今回の分は1回だけ足す', () => {
      saveHistory(10, 20);
      finishOnce();
      expect(savedTotals()).toMatchObject({ playCount: 11, totalCorrect: 205 });
    });

    it('2回目からは履歴を足し直さない', () => {
      saveHistory(10, 20);
      finishOnce();
      finishOnce();
      expect(savedTotals()).toMatchObject({ playCount: 12, totalCorrect: 210 });
    });

    it('履歴から捨てられた分も数え、ちょうど500問正解で「知識の泉」を獲得する', () => {
      const unlockedAt = Array.from({ length: 100 }, finishOnce).findIndex(ids => ids.includes('total-correct-500'));
      expect(unlockedAt + 1).toBe(100);
      expect(new HistoryRepository(new LocalStorageAdapter()).loadAll()).toHaveLength(10);
    });

    it('今回の分を二重に数えず、「リピーター」は3回目、「常連プレイヤー」は10回目に獲得する', () => {
      const unlocked = Array.from({ length: 10 }, finishOnce);
      expect(unlocked.findIndex(ids => ids.includes('play-3')) + 1).toBe(3);
      expect(unlocked.findIndex(ids => ids.includes('play-10')) + 1).toBe(10);
    });

    it('履歴に残っていないチームタイプも、集めたものとして数える', () => {
      const game = finishedGame('normal');
      const current = classifyTeam(game);
      const others = ['synergy', 'resilient', 'evolving', 'agile', 'struggling', 'forming'].filter(id => id !== current.id);
      localStorage.setItem(TOTALS_KEY, JSON.stringify({ playCount: 40, totalCorrect: 300, teamTypeIds: others }));
      expect(saveGameResult(game, current).map(a => a.id)).toContain('all-types');
    });

    it('「成長の証」は、今回を除いた過去3回の平均と比べる', () => {
      localStorage.setItem('aqs_history', JSON.stringify(
        [61, 61, 61].map(correctRate => createHistoryEntry({ correctRate }))));
      // 今回は71%。過去3回の平均（61%）より10%高い
      expect(finishOnce()).toContain('improving');
    });
  });
});
