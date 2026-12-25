/**
 * KEYS & ARMS — 遊んだ記録
 */

/** 周をまたいで残す記録 */
export interface GameRecords {
  /** 最高到達周（0 は記録なし） */
  readonly bestLoop: number;
  /** 真エンドに着いたことがあるか */
  readonly trueEnd: boolean;
  /** ノーダメージでクリアした周の数 */
  readonly noDamageLoops: number;
  /** 草原の最大コンボ */
  readonly maxCombo: number;
}

export const EMPTY_RECORDS: GameRecords = { bestLoop: 0, trueEnd: false, noDamageLoops: 0, maxCombo: 0 };

/** 良くなった項目だけを取り込む。良くなった項目が無ければ base をそのまま返す */
export function mergeRecords(base: GameRecords, patch: Partial<GameRecords>): GameRecords {
  const next: GameRecords = {
    bestLoop: Math.max(base.bestLoop, patch.bestLoop ?? 0),
    trueEnd: base.trueEnd || (patch.trueEnd ?? false),
    noDamageLoops: Math.max(base.noDamageLoops, patch.noDamageLoops ?? 0),
    maxCombo: Math.max(base.maxCombo, patch.maxCombo ?? 0),
  };
  const isSame = next.bestLoop === base.bestLoop && next.trueEnd === base.trueEnd
    && next.noDamageLoops === base.noDamageLoops && next.maxCombo === base.maxCombo;
  return isSame ? base : next;
}
