// キャンペーン進捗の localStorage アダプタ（CampaignProgressPort 実装）
//
// schema:
//   { version: 1, records: Record<StageId, StageRecord>, highestUnlocked: StageId,
//     hardRecords?: Record<StageId, StageRecord> }
//
// ルートごとの記録（StageRecord.branchRecords）と hardRecords は後から足した項目で、
// 以前の保存には無い。無ければ読み込む時に補うので、version は上げていない。
//
// 不正データの場合はログを残してデフォルト進捗を返す（壊れた JSON でゲームを止めない）。

import type { CampaignProgressPort } from '../../application/ports/campaign-progress-port';
import type { CampaignProgress, ClearRecord, StageRecord, StageRecords } from '../../domain/race/campaign-progress';
import type { StageId } from '../../domain/race/stage';
import { createEmptyRecords, createInitialProgress } from '../../domain/race/campaign-progress';
import { getAllStages } from '../../domain/race/stage-catalog';

const STORAGE_KEY = 'racing-campaign-progress-v1';
const SCHEMA_VERSION = 1;

type StoredProgress = {
  readonly version: 1;
  readonly records: StageRecords;
  readonly hardRecords?: unknown;
  readonly highestUnlocked: StageId;
};

const isValidStageId = (id: unknown): id is StageId =>
  typeof id === 'number' && Number.isInteger(id) && id >= 1 && id <= 8;

const isValidRank = (rank: unknown): rank is StageRecord['rank'] =>
  rank === 'GOLD' || rank === 'SILVER' || rank === 'BRONZE' || rank === 'NONE';

const isValidRecord = (rec: unknown): rec is StageRecord => {
  if (typeof rec !== 'object' || rec === null) return false;
  const r = rec as Partial<StageRecord>;
  if (!isValidRank(r.rank)) return false;
  if (r.bestTimeSec !== undefined && typeof r.bestTimeSec !== 'number') return false;
  if (r.chosenBranch !== undefined && r.chosenBranch !== 'a' && r.chosenBranch !== 'b') return false;
  return true;
};

// JSON.parse 後はキーが文字列になるため、string | number どちらでも読める型にする
const isValidRecords = (records: unknown): records is StageRecords => {
  if (typeof records !== 'object' || records === null) return false;
  const recordsMap = records as Record<string | number, unknown>;
  return getAllStages().every(({ id }) => isValidRecord(recordsMap[id]));
};

const isValidStored = (data: unknown): data is StoredProgress => {
  if (typeof data !== 'object' || data === null) return false;
  const d = data as Partial<StoredProgress>;
  return d.version === SCHEMA_VERSION && isValidStageId(d.highestUnlocked) && isValidRecords(d.records);
};

const readClearRecord = (rec: unknown): ClearRecord | undefined => {
  if (typeof rec !== 'object' || rec === null) return undefined;
  const { bestTimeSec, rank } = rec as Partial<ClearRecord>;
  return typeof bestTimeSec === 'number' && isValidRank(rank) ? { bestTimeSec, rank } : undefined;
};

/**
 * ルートごとの記録を補う。ルートを選べなかった頃は必ず A を走っていたので、
 * ルートの分からない記録は A のものとする。chosenBranch は、選んでいないので補わない。
 */
const withBranchRecords = (record: StageRecord): StageRecord => {
  const { bestTimeSec, rank, chosenBranch = 'a', branchRecords } = record;
  if (branchRecords) {
    const a = readClearRecord(branchRecords.a);
    const b = readClearRecord(branchRecords.b);
    return { ...record, branchRecords: { ...(a && { a }), ...(b && { b }) } };
  }
  if (bestTimeSec === undefined) return record;
  return { ...record, branchRecords: { [chosenBranch]: { bestTimeSec, rank } } };
};

const readRecords = (records: StageRecords): StageRecords =>
  getAllStages().reduce(
    (acc, { id, branch }) => (branch ? { ...acc, [id]: withBranchRecords(records[id]) } : acc),
    records,
  );

/**
 * Storage インターフェース（テスト時にモック差替可能）。
 */
export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

/**
 * SSR 環境（window 未定義）でも例外を出さない、in-memory フォールバック実装。
 * S5 対応: 本プロジェクトは CSR 前提だが、安全のため。
 */
const createMemoryStorage = (): StorageLike => {
  const data: Record<string, string> = {};
  return {
    getItem: (key) => (key in data ? data[key] : null),
    setItem: (key, value) => { data[key] = value; },
    removeItem: (key) => { delete data[key]; },
  };
};

const getDefaultStorage = (): StorageLike =>
  typeof window !== 'undefined' && window.localStorage
    ? window.localStorage
    : createMemoryStorage();

export const createCampaignProgressRepository = (
  storage: StorageLike = getDefaultStorage(),
): CampaignProgressPort => ({
  load(): CampaignProgress {
    const raw = storage.getItem(STORAGE_KEY);
    if (raw === null) return createInitialProgress();
    try {
      const data = JSON.parse(raw) as unknown;
      if (!isValidStored(data)) {
        console.warn('[campaign-progress] invalid stored data, using default');
        return createInitialProgress();
      }
      return {
        records: readRecords(data.records),
        hardRecords: isValidRecords(data.hardRecords) ? readRecords(data.hardRecords) : createEmptyRecords(),
        highestUnlocked: data.highestUnlocked,
      };
    } catch (e) {
      console.warn('[campaign-progress] parse error, using default', e);
      return createInitialProgress();
    }
  },

  save(progress: CampaignProgress): void {
    const stored: StoredProgress = {
      version: SCHEMA_VERSION,
      records: progress.records,
      hardRecords: progress.hardRecords,
      highestUnlocked: progress.highestUnlocked,
    };
    try {
      storage.setItem(STORAGE_KEY, JSON.stringify(stored));
    } catch (e) {
      console.warn('[campaign-progress] save failed', e);
    }
  },

  clear(): void {
    storage.removeItem(STORAGE_KEY);
  },
});
