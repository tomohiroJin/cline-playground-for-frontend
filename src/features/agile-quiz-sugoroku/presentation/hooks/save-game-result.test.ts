/**
 * ゲーム終了時の保存のテスト
 */
import { createGameStats } from '../../domain/testing/test-factories';
import type { Difficulty } from '../../domain/types';
import { GameResultRepository } from '../../infrastructure/storage/game-repository';
import { HistoryRepository } from '../../infrastructure/storage/history-repository';
import { LocalStorageAdapter } from '../../infrastructure/storage/local-storage-adapter';
import { classifyTeam, saveGameResult } from './save-game-result';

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
});
