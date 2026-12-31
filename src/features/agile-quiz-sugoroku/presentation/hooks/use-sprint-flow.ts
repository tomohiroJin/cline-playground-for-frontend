/**
 * 通常モードの進行フック
 *
 * ストーリー → スプリント開始 → クイズ → 振り返り → エンディング → 結果 の画面を順に進める。
 */
import { useMemo, useState } from 'react';
import type {
  AchievementDefinition,
  Difficulty,
  EndingEntry,
  SaveState,
  SprintSummary,
  StoryEntry,
} from '../../domain/types';
import { CONFIG } from '../../domain/constants';
import { getEndingStories } from '../../domain/narrative/ending-data';
import { getStoriesForSprintCount } from '../../domain/narrative/story-data';
import { canRepayDebt } from '../../domain/game';
import { getDifficultyConfig, getReleaseOutcome } from '../../domain/scoring';
import { classifyTeamType } from '../../domain/team';
import type { AudioActions } from '../../infrastructure/audio/audio-actions';
import { LocalStorageAdapter } from '../../infrastructure/storage/local-storage-adapter';
import { SeenStoryRepository } from '../../infrastructure/storage/seen-story-repository';
import { SaveRepository } from '../../infrastructure/storage/save-repository';
import { classifyTeam, gradeGame, saveGameResult } from './save-game-result';
import { useCountdown } from './use-countdown';
import type { UseGameReturn } from './use-game';

const saveRepo = new SaveRepository(new LocalStorageAdapter());
const seenStoryRepo = new SeenStoryRepository(new LocalStorageAdapter());

/** 有効な難易度値 */
const VALID_DIFFICULTIES: readonly Difficulty[] = ['easy', 'normal', 'hard', 'extreme'] as const;

/** 文字列が有効な Difficulty 値かどうかを判定する型ガード */
const isDifficulty = (value: string): value is Difficulty =>
  (VALID_DIFFICULTIES as readonly string[]).includes(value);

/** エンディングを StoryScreen で見せる形に変換 */
const toStoryEntry = ({ title, lines, imageKey }: EndingEntry): StoryEntry => ({
  sprintNumber: 0,
  title,
  narratorId: 'taka',
  lines,
  imageKey,
});

/**
 * 通常モードの進行
 * @param game ゲームの状態
 * @param audio 音声アクション
 * @param fadeIn 画面を切り替えた時のフェードイン
 */
export function useSprintFlow(game: UseGameReturn, audio: AudioActions, fadeIn: () => void) {
  // スプリント数（タイトル画面で選択、デフォルトはCONFIG.sprintCount）
  const [sprintCount, setSprintCount] = useState<number>(CONFIG.sprintCount);
  const [stories, setStories] = useState<StoryEntry[]>([]);
  const [currentStory, setCurrentStory] = useState<StoryEntry | null>(null);
  const [retrospective, setRetrospective] = useState<SprintSummary | null>(null);
  const [endingStories, setEndingStories] = useState<EndingEntry[]>([]);
  const [currentEndingIndex, setCurrentEndingIndex] = useState(0);
  // エンディング完了後に結果保存で再利用するため、判定済みチームタイプを保持
  const [teamType, setTeamType] = useState<ReturnType<typeof classifyTeamType> | null>(null);
  const [newAchievements, setNewAchievements] = useState<AchievementDefinition[]>([]);

  // 難易度に応じた制限時間
  const { timeLimit } = useMemo(() => getDifficultyConfig(game.difficulty), [game.difficulty]);
  const countdown = useCountdown(timeLimit, {
    onExpire: () => game.answer(-1),
    onTick: audio.onTick,
  });

  /** まだ見ていないストーリーがあればストーリーへ、無ければスプリント開始画面へ */
  const showStoryOrSprint = (sprintIndex: number, storyList: StoryEntry[]) => {
    const story = storyList[sprintIndex];
    if (story && !seenStoryRepo.has(story.sprintNumber)) {
      setCurrentStory(story);
      game.setPhase('story');
    } else {
      game.setPhase('sprint-start');
    }
    fadeIn();
  };

  /** 新しいゲームの状態を用意する */
  const prepare = (nextSprintCount: number, difficulty: Difficulty): StoryEntry[] => {
    setSprintCount(nextSprintCount);
    const storyList = getStoriesForSprintCount(nextSprintCount);
    setStories(storyList);
    audio.onInit();
    audio.onStart();
    game.init(difficulty);
    return storyList;
  };

  /** ゲーム開始 */
  const start = (selectedSprintCount: number, selectedDifficulty?: string) => {
    const difficulty = selectedDifficulty && isDifficulty(selectedDifficulty) ? selectedDifficulty : 'normal';
    showStoryOrSprint(0, prepare(selectedSprintCount, difficulty));
  };

  /** 同じスプリント数と難易度で、タイトルを通さずにもう一度始める */
  const retry = () => {
    prepare(sprintCount, game.difficulty);
    game.setPhase('sprint-start');
    fadeIn();
  };

  /** 今のスプリントのストーリーを読み直す */
  const readStory = () => {
    const story = stories[game.sprint];
    if (!story) return;
    setCurrentStory(story);
    game.setPhase('story');
    fadeIn();
  };

  /** セーブデータから再開（ストーリーはスキップしてスプリント開始画面へ） */
  const resume = (saveState: SaveState) => {
    setSprintCount(saveState.sprintCount);
    setStories(getStoriesForSprintCount(saveState.sprintCount));
    audio.onInit();
    game.restoreFromSave(saveState);
    game.setPhase('sprint-start');
    fadeIn();
  };

  /** ストーリー完了/スキップ → スプリント開始画面へ */
  const completeStory = () => {
    if (currentStory) seenStoryRepo.add(currentStory.sprintNumber);
    setCurrentStory(null);
    game.setPhase('sprint-start');
    fadeIn();
  };

  /** スプリント開始（repay: 負債を返済し、代わりに正解の評価を下げる） */
  const beginSprint = (repay = false) => {
    game.begin(game.sprint, game.stats, game.usedQuestions, repay && canRepayDebt(game.sprint, game.stats.debt));
    game.setPhase('game');
    countdown.start();
    audio.onBgmStart();
    fadeIn();
  };

  /** 回答 */
  const answer = (optionIndex: number) => {
    const result = game.answer(optionIndex);
    if (!result) return;
    countdown.stop();
    if (result.correct && game.stats.combo >= 3) {
      setTimeout(() => audio.onCombo(), 200);
    }
  };

  /** 次の問題へ。最後の問題なら振り返りへ */
  const next = () => {
    if (game.advance()) {
      countdown.start();
    } else {
      audio.onBgmStop();
      setRetrospective(game.finish());
      game.setPhase('retro');
    }
    fadeIn();
  };

  /** 振り返り後。次のスプリントか、最後ならエンディングへ */
  const leaveRetrospective = () => {
    const nextSprint = game.sprint + 1;
    if (nextSprint < sprintCount) {
      game.setSprint(nextSprint);
      showStoryOrSprint(nextSprint, stories);
      return;
    }
    const classified = classifyTeam(game);
    setTeamType(classified);
    setEndingStories(getEndingStories(classified.id, getReleaseOutcome(gradeGame(game).grade).released));
    setCurrentEndingIndex(0);
    game.setPhase('ending');
    fadeIn();
  };

  /** BGM を止めてタイトルへ戻る */
  const returnToTitle = () => {
    audio.onBgmStop();
    game.setPhase('title');
    fadeIn();
  };

  /** 振り返り画面で保存して中断（保存の知らせを見せてからタイトルへ戻る） */
  const saveAndQuit = () => {
    saveRepo.save(game.buildSaveState(sprintCount));
    setTimeout(returnToTitle, 500);
  };

  /** ゲーム結果を保存して結果画面へ */
  const showResult = () => {
    audio.onResult();
    const unlocked = saveGameResult(game, teamType ?? classifyTeam(game));
    if (unlocked.length > 0) setNewAchievements(unlocked);
    game.setPhase('result');
    fadeIn();
  };

  /** エンディングを1つ見終えた。次（共通 → エピローグ）が無ければ結果画面へ */
  const completeEnding = () => {
    const nextIndex = currentEndingIndex + 1;
    if (nextIndex < endingStories.length) {
      setCurrentEndingIndex(nextIndex);
      fadeIn();
    } else {
      showResult();
    }
  };

  // 描画のたびに作り直すと StoryScreen が1行目へ戻るので、同じエンディングの間は使い回す
  const currentEnding = useMemo(() => {
    const entry = endingStories[currentEndingIndex];
    return entry ? toStoryEntry(entry) : null;
  }, [endingStories, currentEndingIndex]);

  return {
    sprintCount,
    currentStory,
    currentEnding,
    retrospective,
    newAchievements,
    clearNewAchievements: () => setNewAchievements([]),
    time: countdown.time,
    timeLimit,
    start,
    retry,
    readStory,
    hasStory: stories[game.sprint] !== undefined,
    resume,
    completeStory,
    beginSprint,
    answer,
    next,
    leaveRetrospective,
    saveAndQuit,
    completeEnding,
    skipEnding: showResult,
    returnToTitle,
  };
}
