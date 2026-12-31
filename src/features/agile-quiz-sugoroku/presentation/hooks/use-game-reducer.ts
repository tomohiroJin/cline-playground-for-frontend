/**
 * ゲーム状態管理 Reducer
 *
 * useGame フックの状態を単一の Reducer で管理する純粋関数。
 * 副作用（Audio, Storage）は含まない。
 */
import type {
  GamePhase,
  GameEvent,
  Question,
  AnswerResult,
  SprintSummary,
  GameStats,
  TagStats,
  AnswerResultWithDetail,
  Difficulty,
} from '../../domain/types';
import { EVENTS, INITIAL_GAME_STATS } from '../../domain/constants';
import { computeAnswerResult, computeDebtDelta, nextGameStats } from '../../domain/quiz';

// ── State ─────────────────────────────────────

/** ゲーム全体の状態 */
export interface GameState {
  phase: GamePhase;
  difficulty: Difficulty;
  sprint: number;
  eventIndex: number;
  events: GameEvent[];
  quiz: Question | null;
  quizIndex: number;
  options: number[];
  selectedAnswer: number | null;
  usedQuestions: { [key: string]: Set<number> };
  sprintAnswers: AnswerResult[];
  /** 今のスプリントで負債の返済を選んだか */
  isRepaying: boolean;
  log: SprintSummary[];
  stats: GameStats;
  tagStats: TagStats;
  incorrectQuestions: AnswerResultWithDetail[];
}

// ── Actions ───────────────────────────────────

/** ゲーム初期化 */
interface InitAction {
  type: 'INIT';
  difficulty?: Difficulty;
}

/** フェーズ遷移 */
interface SetPhaseAction {
  type: 'SET_PHASE';
  phase: GamePhase;
}

/** スプリント番号設定 */
interface SetSprintAction {
  type: 'SET_SPRINT';
  sprint: number;
}

/** スプリント開始 */
interface BeginSprintAction {
  type: 'BEGIN_SPRINT';
  /** 開始時の負債（返済を選んだときは、返済した後の値） */
  debt: number;
  /** このスプリントで負債の返済を選んだか */
  isRepaying?: boolean;
  events: GameEvent[];
  quiz: Question;
  quizIndex: number;
  options: number[];
  usedQuestions: { [key: string]: Set<number> };
}

/** 回答処理 */
interface AnswerAction {
  type: 'ANSWER';
  optionIndex: number;
  speed: number;
}

/** 次のイベントへ進む */
interface AdvanceEventAction {
  type: 'ADVANCE_EVENT';
  quiz: Question;
  quizIndex: number;
  options: number[];
  usedQuestions: { [key: string]: Set<number> };
}

/** スプリント終了 */
interface FinishSprintAction {
  type: 'FINISH_SPRINT';
  summary: SprintSummary;
}

/** セーブデータから復元 */
interface RestoreSaveAction {
  type: 'RESTORE_SAVE';
  sprint: number;
  stats: GameStats;
  log: SprintSummary[];
  usedQuestions: { [key: string]: Set<number> };
  tagStats: TagStats;
  incorrectQuestions: AnswerResultWithDetail[];
  difficulty?: Difficulty;
}

export type GameAction =
  | InitAction
  | SetPhaseAction
  | SetSprintAction
  | BeginSprintAction
  | AnswerAction
  | AdvanceEventAction
  | FinishSprintAction
  | RestoreSaveAction;

// ── 初期状態生成 ──────────────────────────────

/** 初期状態を生成 */
export function createInitialGameState(difficulty: Difficulty = 'normal'): GameState {
  return {
    phase: 'title',
    difficulty,
    sprint: 0,
    eventIndex: 0,
    events: [...EVENTS],
    quiz: null,
    quizIndex: -1,
    options: [],
    selectedAnswer: null,
    usedQuestions: {},
    sprintAnswers: [],
    isRepaying: false,
    log: [],
    stats: { ...INITIAL_GAME_STATS },
    tagStats: {},
    incorrectQuestions: [],
  };
}

// ── Reducer ───────────────────────────────────

/** ゲーム状態の Reducer（純粋関数） */
export function gameReducer(state: GameState, action: GameAction): GameState {
  switch (action.type) {
    case 'INIT':
      return createInitialGameState(action.difficulty);

    case 'SET_PHASE':
      return { ...state, phase: action.phase };

    case 'SET_SPRINT':
      return { ...state, sprint: action.sprint };

    case 'BEGIN_SPRINT':
      return {
        ...state,
        stats: { ...state.stats, debt: action.debt },
        events: action.events,
        eventIndex: 0,
        quiz: action.quiz,
        quizIndex: action.quizIndex,
        options: action.options,
        usedQuestions: action.usedQuestions,
        sprintAnswers: [],
        isRepaying: action.isRepaying ?? false,
        selectedAnswer: null,
      };

    case 'ANSWER':
      return reduceAnswer(state, action);

    case 'ADVANCE_EVENT':
      return {
        ...state,
        eventIndex: state.eventIndex + 1,
        quiz: action.quiz,
        quizIndex: action.quizIndex,
        options: action.options,
        usedQuestions: action.usedQuestions,
        selectedAnswer: null,
      };

    case 'FINISH_SPRINT':
      return {
        ...state,
        log: [...state.log, action.summary],
      };

    case 'RESTORE_SAVE':
      return {
        ...state,
        sprint: action.sprint,
        stats: action.stats,
        log: action.log,
        usedQuestions: action.usedQuestions,
        tagStats: action.tagStats,
        incorrectQuestions: action.incorrectQuestions,
        difficulty: action.difficulty ?? 'normal',
        sprintAnswers: [],
        isRepaying: false,
        eventIndex: 0,
      };

    default:
      return state;
  }
}

// ── 回答処理のヘルパー関数 ────────────────────

/** タグ統計を更新する */
function updateTagStats(
  tagStats: TagStats,
  tags: string[] | undefined,
  isCorrect: boolean,
): TagStats {
  if (!tags) return tagStats;

  const updated = { ...tagStats };
  for (const tag of tags) {
    const prev = updated[tag] ?? { correct: 0, total: 0 };
    updated[tag] = {
      correct: prev.correct + (isCorrect ? 1 : 0),
      total: prev.total + 1,
    };
  }
  return updated;
}

/** 不正解時の詳細レコードを生成する */
function buildIncorrectRecord(
  quiz: Question,
  optionIndex: number,
  eventId: string,
): AnswerResultWithDetail {
  return {
    questionText: quiz.question,
    options: quiz.options,
    selectedAnswer: optionIndex,
    correctAnswer: quiz.answer,
    correct: false,
    tags: quiz.tags ?? [],
    explanation: quiz.explanation,
    eventId,
  };
}

// ── 回答処理のサブ Reducer ────────────────────

/** 回答処理（副作用なし） */
function reduceAnswer(state: GameState, action: AnswerAction): GameState {
  if (!state.quiz) return state;

  const { optionIndex, speed } = action;
  const event = state.events[state.eventIndex];

  // 回答結果を計算
  const result = computeAnswerResult({
    optionIndex,
    correctAnswer: state.quiz.answer,
    speed,
    eventId: event.id,
  });
  const debtDelta = computeDebtDelta(result.correct, result.eventId, state.difficulty);

  // 各種統計を更新
  const newStats = nextGameStats(state.stats, result, debtDelta, state.isRepaying);
  const newTagStats = updateTagStats(state.tagStats, state.quiz.tags, result.correct);
  const newIncorrect = result.correct
    ? state.incorrectQuestions
    : [...state.incorrectQuestions, buildIncorrectRecord(state.quiz, optionIndex, result.eventId)];

  return {
    ...state,
    selectedAnswer: optionIndex,
    sprintAnswers: [...state.sprintAnswers, result],
    stats: newStats,
    tagStats: newTagStats,
    incorrectQuestions: newIncorrect,
  };
}
