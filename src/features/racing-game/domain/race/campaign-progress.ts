// キャンペーン進捗（永続化対象、純粋関数）

import type { BranchSide, StageId } from './stage';
import { pickBetterRank, type StageRank } from './rank';
import type { CampaignDifficulty } from './difficulty';

/** クリアした記録 */
export type ClearRecord = {
  readonly bestTimeSec: number;
  readonly rank: StageRank;
};

export type StageRecord = {
  /** ベストタイム（秒）。未クリアは undefined */
  readonly bestTimeSec?: number;
  /** ベストランク。未クリアは 'NONE' */
  readonly rank: StageRank;
  /** 分岐ステージで最後に選んだルート。まだ選んでいなければ undefined */
  readonly chosenBranch?: BranchSide;
  /** 分岐ステージの、ルートごとのベスト。bestTimeSec と rank は両ルートを通したベスト */
  readonly branchRecords?: { readonly a?: ClearRecord; readonly b?: ClearRecord };
};

export type StageRecords = Readonly<Record<StageId, StageRecord>>;

export type CampaignProgress = {
  /** NORMAL の記録 */
  readonly records: StageRecords;
  /** HARD の記録 */
  readonly hardRecords: StageRecords;
  /** NORMAL で選べるいちばん先のステージ */
  readonly highestUnlocked: StageId;
};

const ALL_STAGE_IDS: readonly StageId[] = [1, 2, 3, 4, 5, 6, 7, 8];
const FINAL_STAGE_ID: StageId = ALL_STAGE_IDS[ALL_STAGE_IDS.length - 1] as StageId;

const emptyRecord = (): StageRecord => ({ rank: 'NONE' });

/** 全ステージ未クリアの記録 */
export const createEmptyRecords = (): StageRecords => ALL_STAGE_IDS.reduce(
  (acc, id) => ({ ...acc, [id]: emptyRecord() }),
  {} as Record<StageId, StageRecord>,
);

/** 初期進捗（ステージ 1 のみアンロック・全ステージ未クリア） */
export const createInitialProgress = (): CampaignProgress => ({
  records: createEmptyRecords(),
  hardRecords: createEmptyRecords(),
  highestUnlocked: 1,
});

/** クリアしたステージ ID から次ステージを解放した進捗を返す（純粋関数） */
export const unlockNextStage = (
  progress: CampaignProgress,
  clearedId: StageId,
): CampaignProgress => {
  const nextUnlocked = Math.min(clearedId + 1, FINAL_STAGE_ID) as StageId;
  if (nextUnlocked <= progress.highestUnlocked) return progress;
  return { ...progress, highestUnlocked: nextUnlocked };
};

/** 難易度ごとの記録 */
export const getRecords = (
  progress: CampaignProgress,
  difficulty: CampaignDifficulty,
): StageRecords => (difficulty === 'HARD' ? progress.hardRecords : progress.records);

const updateRecord = (
  progress: CampaignProgress,
  stageId: StageId,
  difficulty: CampaignDifficulty,
  record: StageRecord,
): CampaignProgress => {
  const records = { ...getRecords(progress, difficulty), [stageId]: record };
  return difficulty === 'HARD' ? { ...progress, hardRecords: records } : { ...progress, records };
};

/** ベスト記録。branch を渡すとそのルートだけのベスト。未クリアなら undefined */
export const getBestRecord = (record: StageRecord, branch?: BranchSide): ClearRecord | undefined => {
  if (branch) return record.branchRecords?.[branch];
  return record.bestTimeSec === undefined
    ? undefined
    : { bestTimeSec: record.bestTimeSec, rank: record.rank };
};

/** 分岐ステージで選んだルートを残す（次に選ぶ時の初期値と、ステージセレクトの表示に使う） */
export const chooseBranch = (
  progress: CampaignProgress,
  stageId: StageId,
  branch: BranchSide,
  difficulty: CampaignDifficulty = 'NORMAL',
): CampaignProgress => updateRecord(
  progress, stageId, difficulty, { ...getRecords(progress, difficulty)[stageId], chosenBranch: branch });

/**
 * `updateBestRecord` の入力型。
 * bestTimeSec / rank は必須、chosenBranch は分岐ステージのみ。
 */
export type NewBestRecord = ClearRecord & {
  readonly chosenBranch?: BranchSide;
};

/**
 * タイムとランクを、別々に良い方へそろえる。
 * ランクの基準は後から厳しくなることがあるので、速いタイムでも、取ったランクは下げない。
 */
const mergeClear = (next: ClearRecord, current: ClearRecord | undefined): ClearRecord =>
  current === undefined ? next : {
    bestTimeSec: Math.min(next.bestTimeSec, current.bestTimeSec),
    rank: pickBetterRank(next.rank, current.rank),
  };

/**
 * ベスト記録を更新する。タイムもランクも、既存の記録より悪くはならない。
 * 分岐ステージでは、全体のベストとルートごとのベストを別々に比べる。
 */
export const updateBestRecord = (
  progress: CampaignProgress,
  stageId: StageId,
  { bestTimeSec, rank, chosenBranch }: NewBestRecord,
  difficulty: CampaignDifficulty = 'NORMAL',
): CampaignProgress => {
  const existing = getRecords(progress, difficulty)[stageId];
  const clear: ClearRecord = { bestTimeSec, rank };
  const best: StageRecord = { ...existing, ...mergeClear(clear, getBestRecord(existing)) };
  if (!chosenBranch) return updateRecord(progress, stageId, difficulty, best);

  const branchRecords = {
    ...existing.branchRecords,
    [chosenBranch]: mergeClear(clear, getBestRecord(existing, chosenBranch)),
  };
  return updateRecord(progress, stageId, difficulty, { ...best, chosenBranch, branchRecords });
};

/**
 * 全クリア判定（派生プロパティ）。
 * `completed` フィールドを別持ちすると不整合を生むため、必ずこの関数で判定する。
 * HARD は順番を問わず遊べるので、全ステージの記録を見る。
 */
export const isCampaignCompleted = (
  progress: CampaignProgress,
  difficulty: CampaignDifficulty = 'NORMAL',
): boolean => difficulty === 'HARD'
  ? ALL_STAGE_IDS.every(id => progress.hardRecords[id].rank !== 'NONE')
  : progress.highestUnlocked === FINAL_STAGE_ID && progress.records[FINAL_STAGE_ID].rank !== 'NONE';

/** そのステージを選べるか。HARD は NORMAL の全クリアで、全ステージが一度に開く */
export const isStageUnlocked = (
  progress: CampaignProgress,
  stageId: StageId,
  difficulty: CampaignDifficulty,
): boolean => (difficulty === 'HARD' ? isCampaignCompleted(progress) : stageId <= progress.highestUnlocked);

/** RESET PROGRESS 用。初期進捗を返す */
export const resetProgress = (): CampaignProgress => createInitialProgress();
