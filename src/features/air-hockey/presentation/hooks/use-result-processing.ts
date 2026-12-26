/**
 * リザルト画面の副作用処理フック
 *
 * 責務:
 * - スコア保存・ハイスコア読込
 * - 戦績の記録
 * - 実績チェック・保存
 * - 難易度オートアジャスト
 * - アンロック更新
 * - デイリーチャレンジ結果保存
 * - ストーリーモードクリア処理
 */
import { useState, useEffect } from 'react';
import { saveScore, getHighScore } from '../../../../shared/storage/score-storage';
import type { Difficulty, MatchStats } from '../../domain/types';

import { Achievement, checkAchievements } from '../../domain/achievements';
import { getUnlockedAchievements, saveUnlockedAchievements } from '../../infrastructure/storage/achievement-storage';
import { getCharacterByDifficulty } from '../../domain/characters';
import { getFieldsWon, recordOutcome } from '../../domain/player-record';
import { getPlayerRecord, savePlayerRecord } from '../../infrastructure/storage/player-record-storage';
import { recordMatchResult, getSuggestedDifficulty } from '../../domain/difficulty-adjust';
import { getStreakRecord, saveStreakRecord } from '../../infrastructure/storage/streak-record-storage';
import { checkUnlocks, describeNewUnlocks, UnlockState } from '../../domain/unlock';
import { getUnlockState, saveUnlockState } from '../../infrastructure/storage/unlock-storage';
import { loadStoryProgress, saveStoryProgress } from '../../infrastructure/storage/story-progress-storage';
import { saveDailyChallengeResult } from '../../infrastructure/storage/daily-challenge-storage';
import { getDexEntryById } from '../../domain/dex-data';
import type { UseCharacterDexReturn } from './use-character-dex';
import type { UseGameModeReturn } from './use-game-mode';

/** リザルト処理フックのパラメータ */
export type UseResultProcessingParams = {
  screen: string;
  winner: string | null;
  scoreRef: React.MutableRefObject<{ p: number; c: number }>;
  statsRef: React.MutableRefObject<MatchStats>;
  mode: UseGameModeReturn;
  dex: UseCharacterDexReturn;
};

/** リザルト処理フックの返り値 */
export type UseResultProcessingReturn = {
  highScore: number;
  matchStats: MatchStats | undefined;
  newAchievements: Achievement[];
  suggestedDifficulty: Difficulty | undefined;
  unlockState: UnlockState;
  /** この試合で解放したフィールドとアイテムの名前 */
  newUnlocks: string[];
  newlyUnlockedCharacterName: string | undefined;
};

/** 戦った相手のキャラクター ID */
const getOpponentId = ({ gameMode, currentStage, isDailyMode, selectedCpuCharacter, difficulty }: UseGameModeReturn): string => {
  if (gameMode === 'story' && currentStage) return currentStage.characterId;
  return (!isDailyMode && selectedCpuCharacter ? selectedCpuCharacter : getCharacterByDifficulty(difficulty)).id;
};

export function useResultProcessing({
  screen, winner, scoreRef, statsRef, mode, dex,
}: UseResultProcessingParams): UseResultProcessingReturn {
  const [highScore, setHighScore] = useState(0);
  const [matchStats, setMatchStats] = useState<MatchStats | undefined>(undefined);
  const [newAchievements, setNewAchievements] = useState<Achievement[]>([]);
  const [suggestedDifficulty, setSuggestedDifficulty] = useState<Difficulty | undefined>(undefined);
  const [unlockState, setUnlockState] = useState<UnlockState>(() => getUnlockState());
  const [newUnlocks, setNewUnlocks] = useState<string[]>([]);
  const [newlyUnlockedCharacterName, setNewlyUnlockedCharacterName] = useState<string | undefined>(undefined);

  // ハイスコア読み込み
  useEffect(() => {
    getHighScore('air_hockey', `${mode.difficulty}_${mode.winScore}`).then(setHighScore);
  }, [mode.difficulty, mode.winScore]);

  // リザルト画面表示時の副作用処理
  useEffect(() => {
    if (screen !== 'result') return;

    setMatchStats({ ...statsRef.current });

    // 2P 対戦とペアマッチは、1人用の記録・実績・解放の対象にしない
    if (mode.gameMode === '2p-local' || mode.gameMode === '2v2-local') {
      setNewAchievements([]);
      setSuggestedDifficulty(undefined);
      setNewUnlocks([]);
      setNewlyUnlockedCharacterName(undefined);
      return;
    }

    const margin = scoreRef.current.p - scoreRef.current.c;
    const key = `${mode.difficulty}_${mode.winScore}`;
    saveScore('air_hockey', margin, key).then(() =>
      getHighScore('air_hockey', key).then(setHighScore)
    );
    const isWin = winner === 'player';

    // 戦績（リロードしても続く。実績の材料にもなる）
    const record = recordOutcome(getPlayerRecord(), {
      isWin,
      fieldId: mode.field.id,
      opponentId: getOpponentId(mode),
      winScore: mode.winScore,
      durationMs: statsRef.current.matchDuration,
      itemTypes: statsRef.current.playerItemTypes,
      isDaily: mode.isDailyMode,
    });
    savePlayerRecord(record);

    // 実績チェック
    const alreadyUnlocked = getUnlockedAchievements();
    const newlyUnlocked = checkAchievements({
      winner: winner ?? 'cpu',
      scores: scoreRef.current,
      difficulty: mode.difficulty,
      fieldId: mode.field.id,
      stats: statsRef.current,
      winStreak: record.winStreak,
      maxScoreDiff: statsRef.current.maxDeficit,
      fieldsWon: getFieldsWon(record),
      itemTypesUsed: record.itemTypes,
    }, alreadyUnlocked);
    if (newlyUnlocked.length > 0) {
      setNewAchievements(newlyUnlocked);
      saveUnlockedAchievements([...alreadyUnlocked, ...newlyUnlocked.map(a => a.id)]);
    } else {
      setNewAchievements([]);
    }

    // 難易度オートアジャスト
    const prevStreak = getStreakRecord();
    const newStreak = recordMatchResult(prevStreak, isWin);
    saveStreakRecord(newStreak);
    setSuggestedDifficulty(getSuggestedDifficulty(newStreak, mode.difficulty));

    // アンロック更新
    const prevUnlock = getUnlockState();
    const newUnlock = checkUnlocks(prevUnlock, {
      isWin,
      difficulty: mode.difficulty,
      fieldId: mode.field.id,
    });
    saveUnlockState(newUnlock);
    setUnlockState(newUnlock);
    setNewUnlocks(describeNewUnlocks(prevUnlock, newUnlock));

    // デイリーチャレンジ結果保存
    if (mode.isDailyMode && mode.dailyChallenge) {
      saveDailyChallengeResult({
        date: mode.dailyChallenge.date,
        isCleared: isWin,
        playerScore: scoreRef.current.p,
        cpuScore: scoreRef.current.c,
      });
    }

    // ストーリーモード: クリア処理
    if (mode.gameMode === 'story' && mode.currentStage && isWin) {
      const current = loadStoryProgress();
      let storyProgress = current;
      if (!current.clearedStages.includes(mode.currentStage.id)) {
        storyProgress = {
          clearedStages: [...current.clearedStages, mode.currentStage.id],
        };
        saveStoryProgress(storyProgress);
        mode.setStoryProgress(storyProgress);
      }
      // 勝利時は常にアンロック判定（既クリアステージの未解放キャラも救済）
      const newCharacterIds = dex.checkAndUnlock(storyProgress);
      setNewlyUnlockedCharacterName(
        newCharacterIds.length > 0
          ? getDexEntryById(newCharacterIds[0])?.profile.fullName
          : undefined
      );
    } else {
      setNewlyUnlockedCharacterName(undefined);
    }
  // 意図的に screen のみを依存配列に指定:
  // winner, mode.difficulty, mode.field 等は screen が 'result' に遷移する時点で確定済み。
  // これらを依存に含めると、リザルト表示中の state 変更で副作用が再実行されてしまう。
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [screen]);

  return {
    highScore,
    matchStats,
    newAchievements,
    suggestedDifficulty,
    unlockState,
    newUnlocks,
    newlyUnlockedCharacterName,
  };
}
