/**
 * ゲーム終了時の判定と保存
 */
import type { AchievementDefinition, Grade } from '../../domain/types';
import { addToLifetimeTotals, checkAchievements } from '../../domain/achievement';
import { getScoringCorrectRate } from '../../domain/game';
import { calculateGradeWithDifficulty } from '../../domain/scoring';
import { classifyTeamType } from '../../domain/team';
import { AchievementRepository } from '../../infrastructure/storage/achievement-repository';
import { GameResultRepository } from '../../infrastructure/storage/game-repository';
import { HistoryRepository } from '../../infrastructure/storage/history-repository';
import { LifetimeTotalsRepository } from '../../infrastructure/storage/lifetime-totals-repository';
import { LocalStorageAdapter } from '../../infrastructure/storage/local-storage-adapter';
import type { UseGameReturn } from './use-game';

const storageAdapter = new LocalStorageAdapter();
const gameResultRepo = new GameResultRepository(storageAdapter);
const historyRepo = new HistoryRepository(storageAdapter);
const lifetimeTotalsRepo = new LifetimeTotalsRepository(storageAdapter);
const achievementRepo = new AchievementRepository(storageAdapter);

type TeamType = ReturnType<typeof classifyTeamType>;
type FinishedGame = Pick<UseGameReturn, 'derived' | 'stats' | 'log' | 'tagStats' | 'incorrectQuestions' | 'difficulty'>;

/** ゲームの成績からチームタイプを判定 */
export const classifyTeam = ({ derived, stats }: Pick<FinishedGame, 'derived' | 'stats'>): TeamType =>
  classifyTeamType({
    stab: derived.stability,
    debt: stats.debt,
    emSuc: stats.emergencySuccess,
    sc: derived.sprintCorrectRates,
    tp: derived.correctRate,
    spd: derived.averageSpeed,
  });

/** ゲームの成績から評価を決める */
export const gradeGame = ({ derived, stats, difficulty }: Pick<FinishedGame, 'derived' | 'stats' | 'difficulty'>): Grade =>
  calculateGradeWithDifficulty(
    getScoringCorrectRate(stats),
    derived.stability,
    derived.averageSpeed,
    difficulty,
  );

/** 結果・履歴・実績を保存し、新しく獲得した実績を返す */
export const saveGameResult = (game: FinishedGame, teamType: TeamType): AchievementDefinition[] => {
  const { derived, stats } = game;
  const grade = gradeGame(game);
  const result = {
    totalCorrect: stats.totalCorrect,
    totalQuestions: stats.totalQuestions,
    correctRate: derived.correctRate,
    averageSpeed: derived.averageSpeed,
    stability: derived.stability,
    debt: stats.debt,
    maxCombo: stats.maxCombo,
    tagStats: game.tagStats,
    incorrectQuestions: game.incorrectQuestions.map((q) => ({
      questionText: q.questionText,
      options: q.options,
      selectedAnswer: q.selectedAnswer,
      correctAnswer: q.correctAnswer,
      tags: q.tags,
      explanation: q.explanation,
    })),
    sprintLog: game.log,
    grade: grade.grade,
    gradeLabel: grade.label,
    teamTypeId: teamType.id,
    teamTypeName: teamType.name,
    timestamp: Date.now(),
    difficulty: game.difficulty,
  };
  gameResultRepo.save(result);

  // 今回の分を二重に数えないよう、履歴に足す前に「前回まで」を読む
  const history = historyRepo.loadAll();
  const pastTotals = lifetimeTotalsRepo.load(history);
  lifetimeTotalsRepo.save(addToLifetimeTotals(pastTotals, result));
  historyRepo.save(HistoryRepository.toHistoryEntry(result));

  const unlocked = checkAchievements({
    result,
    sprintCorrectRates: derived.sprintCorrectRates,
    unlockedIds: achievementRepo.getUnlockedIds(),
    history,
    pastTotals,
    now: new Date(),
  });
  const now = Date.now();
  unlocked.forEach((a) => achievementRepo.saveUnlock(a.id, now));
  return unlocked;
};
