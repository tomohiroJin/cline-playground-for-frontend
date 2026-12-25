/**
 * 結果画面の処理（記録・解放・進行）のテスト
 */
import { renderHook, waitFor } from '@testing-library/react';
import { useResultProcessing } from './use-result-processing';
import type { UseGameModeReturn } from './use-game-mode';
import type { UseCharacterDexReturn } from './use-character-dex';
import { FIELDS } from '../../domain/config';
import type { MatchStats } from '../../domain/types';
import { CHAPTER_1_STAGES } from '../../domain/dialogue-data';
import { findCharacterById } from '../../domain/characters';
import { entityFactory } from '../../domain/entities';
import { getUnlockedAchievements } from '../../infrastructure/storage/achievement-storage';
import { getUnlockState, saveUnlockState } from '../../infrastructure/storage/unlock-storage';
import { getStreakRecord, saveStreakRecord } from '../../infrastructure/storage/streak-record-storage';
import { getPlayerRecord } from '../../infrastructure/storage/player-record-storage';
import { loadStoryProgress, saveStoryProgress } from '../../infrastructure/storage/story-progress-storage';
import { getDailyChallengeResult } from '../../infrastructure/storage/daily-challenge-storage';
import { saveScore } from '../../../../shared/storage/score-storage';

jest.mock('../../../../shared/storage/score-storage', () => ({
  saveScore: jest.fn(() => Promise.resolve()),
  getHighScore: jest.fn(() => Promise.resolve(2)),
}));

const createMode = (overrides: Partial<UseGameModeReturn> = {}): UseGameModeReturn => ({
  gameMode: 'free',
  difficulty: 'normal',
  field: FIELDS[0],
  winScore: 3,
  isDailyMode: false,
  setIsDailyMode: jest.fn(),
  setStoryProgress: jest.fn(),
  ...overrides,
} as unknown as UseGameModeReturn);

/** 試合が終わって結果画面へ移ったところまで進める */
const finishMatch = async (
  winner: 'player' | 'cpu',
  mode = createMode(),
  newUnlocks: string[] = [],
  stats: Partial<MatchStats> = {}
) => {
  const checkAndUnlock = jest.fn(() => newUnlocks);
  const params = {
    winner,
    scoreRef: { current: winner === 'player' ? { p: 3, c: 1 } : { p: 1, c: 3 } },
    statsRef: { current: { ...entityFactory.createMatchStats(), ...stats } },
    mode,
    dex: { checkAndUnlock } as unknown as UseCharacterDexReturn,
  };
  const view = renderHook(({ screen }) => useResultProcessing({ screen, ...params }), {
    initialProps: { screen: 'game' },
  });
  view.rerender({ screen: 'result' });
  await waitFor(() => expect(view.result.current.highScore).toBe(2));
  return { ...view, checkAndUnlock };
};

describe('useResultProcessing', () => {
  beforeEach(() => {
    localStorage.clear();
    jest.clearAllMocks();
  });

  it('点差を難易度と勝利スコアごとに保存する', async () => {
    await finishMatch('player');
    expect(saveScore).toHaveBeenCalledWith('air_hockey', 2, 'normal_3');
  });

  it('勝つと実績・勝利数・連勝が保存される', async () => {
    const { result } = await finishMatch('player');
    expect(result.current.newAchievements.map(a => a.id)).toEqual(['first_win']);
    expect(getUnlockedAchievements()).toEqual(['first_win']);
    expect(getUnlockState().totalWins).toBe(1);
    expect(getStreakRecord()).toEqual({ winStreak: 1, loseStreak: 0 });
  });

  it('解除済みの実績はもう一度知らせない', async () => {
    await finishMatch('player');
    const { result } = await finishMatch('player');
    expect(result.current.newAchievements).toEqual([]);
    expect(getUnlockedAchievements()).toEqual(['first_win']);
  });

  it('負けると勝利数は増えず、連敗が保存される', async () => {
    await finishMatch('cpu');
    expect(getUnlockState().totalWins).toBe(0);
    expect(getStreakRecord()).toEqual({ winStreak: 0, loseStreak: 1 });
  });

  it('3勝目でフィールドとアイテムが解放される', async () => {
    saveUnlockState({ ...getUnlockState(), totalWins: 2 });
    const { result } = await finishMatch('player');
    expect(result.current.unlockState.unlockedFields).toContain('pillars');
    expect(getUnlockState().unlockedItems).toContain('shield');
    expect(result.current.newUnlocks).toEqual(['フィールド「Pillars」', 'アイテム「🛡 Shield」']);
  });

  it('解放済みのものは、もう一度知らせない', async () => {
    saveUnlockState({ ...getUnlockState(), totalWins: 2 });
    await finishMatch('player');
    const { result } = await finishMatch('player');
    expect(result.current.newUnlocks).toEqual([]);
  });

  it('3点差以上をひっくり返して勝つと「大逆転」が解除される', async () => {
    const { result } = await finishMatch('player', createMode({ winScore: 7 }), [], { maxDeficit: 3 });
    expect(result.current.newAchievements.map(a => a.id)).toContain('comeback');
  });

  it('全種類のアイテムを取ると「アイテムコレクター」が解除される', async () => {
    const { result } = await finishMatch('player', createMode(), [], {
      playerItemTypes: ['split', 'speed', 'invisible', 'shield', 'magnet', 'big'],
    });
    expect(result.current.newAchievements.map(a => a.id)).toContain('item_master');
  });

  it.each(['2p-local', '2v2-local'] as const)('%s の結果は、1人用の記録に残さない', async (gameMode) => {
    const scoreRef = { current: { p: 3, c: 0 } };
    const statsRef = { current: { ...entityFactory.createMatchStats(), playerHits: 4 } };
    const dex = { checkAndUnlock: jest.fn(() => []) } as unknown as UseCharacterDexReturn;
    const { result, rerender } = renderHook(
      ({ screen }) => useResultProcessing({ screen, winner: 'player', scoreRef, statsRef, mode: createMode({ gameMode }), dex }),
      { initialProps: { screen: 'game' } }
    );
    rerender({ screen: 'result' });
    await waitFor(() => expect(result.current.matchStats?.playerHits).toBe(4));

    expect(saveScore).not.toHaveBeenCalled();
    expect(result.current.newAchievements).toEqual([]);
    expect(getUnlockedAchievements()).toEqual([]);
    expect(getUnlockState().totalWins).toBe(0);
    expect(getStreakRecord()).toEqual({ winStreak: 0, loseStreak: 0 });
    expect(localStorage).toHaveLength(0);
  });

  // finishMatch は毎回フックを作り直すので、続けて呼ぶとページを開き直したのと同じになる
  describe('ページを開き直したあと', () => {
    const idsOf = (view: Awaited<ReturnType<typeof finishMatch>>) => view.result.current.newAchievements.map(a => a.id);

    it('連勝が続き、3連勝と5連勝が解除される', async () => {
      const unlocked: string[][] = [];
      for (let i = 0; i < 5; i++) unlocked.push(idsOf(await finishMatch('player')));
      expect(unlocked).toEqual([['first_win'], [], ['streak_3'], [], ['streak_5']]);
      expect(getPlayerRecord()).toMatchObject({ winStreak: 5, bestStreak: 5 });
    });

    it('難易度の提案を受けて連勝の数え直しをしても、実績の連勝は続く', async () => {
      await finishMatch('player');
      await finishMatch('player');
      saveStreakRecord({ winStreak: 0, loseStreak: 0 });
      expect(idsOf(await finishMatch('player'))).toEqual(['streak_3']);
    });

    it('勝ったフィールドが残り、6つ目で「フィールドマスター」が解除される', async () => {
      for (const field of FIELDS.slice(0, 5)) {
        expect(idsOf(await finishMatch('player', createMode({ field })))).not.toContain('all_fields');
      }
      expect(idsOf(await finishMatch('player', createMode({ field: FIELDS[5] })))).toContain('all_fields');
    });

    it('取ったアイテムの種類が残り、負けた試合でも6種そろえば解除される', async () => {
      await finishMatch('cpu', createMode(), [], { playerItemTypes: ['split', 'speed', 'invisible'] });
      const view = await finishMatch('cpu', createMode(), [], { playerItemTypes: ['shield', 'magnet', 'big'] });
      expect(idsOf(view)).toContain('item_master');
    });
  });

  it.each([
    ['フリー対戦は、選んだ相手', { selectedCpuCharacter: findCharacterById('hiro') }, 'hiro'],
    ['相手を選んでいなければ、難易度の相手', { difficulty: 'hard' as const }, 'ace'],
    ['ストーリーは、ステージの相手', { gameMode: 'story' as const, currentStage: CHAPTER_1_STAGES[1] }, 'misaki'],
  ])('%s との戦績になる', async (_label, overrides, opponentId) => {
    await finishMatch('player', createMode(overrides), [], { matchDuration: 42000 });
    expect(getPlayerRecord().opponents).toEqual({ [opponentId]: { wins: 1, losses: 0 } });
    expect(getPlayerRecord().fastestWins).toEqual({ 3: 42000 });
  });

  describe('ストーリー', () => {
    const storyMode = () => createMode({ gameMode: 'story', currentStage: CHAPTER_1_STAGES[0] });

    it('勝つとステージのクリアが保存され、解放したキャラの名前が出る', async () => {
      const mode = storyMode();
      const { result, checkAndUnlock } = await finishMatch('player', mode, ['hiro']);
      expect(loadStoryProgress().clearedStages).toEqual(['1-1']);
      expect(mode.setStoryProgress).toHaveBeenCalledWith({ clearedStages: ['1-1'] });
      expect(checkAndUnlock).toHaveBeenCalledWith({ clearedStages: ['1-1'] });
      expect(result.current.newlyUnlockedCharacterName).toEqual(expect.any(String));
    });

    it('クリア済みのステージは二重に記録しない', async () => {
      saveStoryProgress({ clearedStages: ['1-1'] });
      const { checkAndUnlock } = await finishMatch('player', storyMode());
      expect(loadStoryProgress().clearedStages).toEqual(['1-1']);
      // 解放漏れを救うため、判定そのものは行う
      expect(checkAndUnlock).toHaveBeenCalled();
    });

    it('負けると進行しない', async () => {
      const { checkAndUnlock } = await finishMatch('cpu', storyMode());
      expect(loadStoryProgress().clearedStages).toEqual([]);
      expect(checkAndUnlock).not.toHaveBeenCalled();
    });
  });

  it.each([['player', true, 3, 1], ['cpu', false, 1, 3]] as const)(
    'デイリーチャレンジは %s の勝ちの結果を保存する',
    async (winner, isCleared, playerScore, cpuScore) => {
      const mode = createMode({
        isDailyMode: true,
        dailyChallenge: { date: '2026-03-07', fieldId: 'classic', difficulty: 'normal', winScore: 3, modifiers: [], title: '' },
      });
      await finishMatch(winner, mode);
      expect(getDailyChallengeResult('2026-03-07')).toEqual({ date: '2026-03-07', isCleared, playerScore, cpuScore });
      // 再戦も同じ特殊ルールで遊べるよう、メニューに戻るまでデイリーのまま
      expect(mode.setIsDailyMode).not.toHaveBeenCalled();
    }
  );
});
