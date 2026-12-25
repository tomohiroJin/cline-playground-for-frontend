/**
 * ストレージポート（インターフェース）
 *
 * ドメイン層がストレージの具体実装に依存しないようにする。
 */
import { PuzzleRecord, ThemeId, compareRank } from '../../domain/types';
import { DailyRecord } from '../../domain/daily/daily-record';
import { MedalRecord } from '../../domain/puzzle/services/challenge-evaluator';

/** パズル記録ストレージ */
export interface PuzzleRecordStorage {
  /** 全記録を取得する */
  getAll(): PuzzleRecord[];
  /** 特定の画像×難易度の記録を取得する */
  get(imageId: string, division: number): PuzzleRecord | undefined;
  /** 記録を保存する */
  save(record: PuzzleRecord): void;
  /** スコアを記録する（ベストスコア判定付き） */
  recordScore(
    imageId: string,
    division: number,
    score: number,
    rank: PuzzleRecord['bestRank'],
    time: number,
    moves: number
  ): { isBestScore: boolean };
}

/** 累計クリア数ストレージ */
export interface TotalClearsStorage {
  /** 累計クリア数を取得する */
  get(): number;
  /** 累計クリア数をインクリメントする */
  increment(): number;
}

/** 「本日の一枚」の記録ストレージ */
export interface DailyRecordStorage {
  /** 全日分の記録を取得する */
  getAll(): DailyRecord[];
  /** 記録を保存する（同じ日付の記録は置き換える） */
  save(record: DailyRecord): void;
}

/** 鑑定メダルのストレージ */
export interface MedalStorage {
  /** 獲得済みのメダルを取得する */
  getAll(): MedalRecord[];
  /** メダルを保存する（同じ作品×難易度のメダルは置き換える） */
  save(record: MedalRecord): void;
}

/** 条件が変わる前に解放していたテーマのストレージ */
export interface KeptThemesStorage {
  /** 控えたテーマを取得する。まだ控えていなければ undefined */
  get(): ThemeId[] | undefined;
  /** テーマを控える */
  save(themeIds: readonly ThemeId[]): void;
}

/**
 * スコア記録の共通ロジック
 *
 * ベストスコア判定・レコード更新のロジックを一元管理する。
 * ストレージ実装（Local / Mock）で重複しないようにするためのヘルパー。
 */
export const buildRecordScore = (
  storage: Pick<PuzzleRecordStorage, 'get' | 'save'>
) => (
  imageId: string,
  division: number,
  score: number,
  rank: PuzzleRecord['bestRank'],
  time: number,
  moves: number
): { isBestScore: boolean } => {
  const existing = storage.get(imageId, division);
  const isBestScore = !existing || score > existing.bestScore;
  // ランクは点数と別に、これまでの最高を残す（点の付け方が変わる前の記録とも比べられるように）
  const bestRank = existing && compareRank(existing.bestRank, rank) > 0 ? existing.bestRank : rank;

  if (isBestScore) {
    storage.save({
      imageId,
      division,
      bestScore: score,
      bestRank,
      bestTime: existing ? Math.min(existing.bestTime, time) : time,
      bestMoves: existing?.bestMoves !== null && existing?.bestMoves !== undefined
        ? Math.min(existing.bestMoves, moves)
        : moves,
      clearCount: (existing?.clearCount ?? 0) + 1,
      lastClearDate: new Date().toISOString(),
    });
  } else if (existing) {
    storage.save({
      ...existing,
      bestRank,
      // スコアがベストでなくても、ランク/time/moves が改善していれば最良値として独立に更新する
      bestTime: Math.min(existing.bestTime, time),
      bestMoves: existing.bestMoves !== null && existing.bestMoves !== undefined
        ? Math.min(existing.bestMoves, moves)
        : moves,
      clearCount: existing.clearCount + 1,
      lastClearDate: new Date().toISOString(),
    });
  }

  return { isBestScore };
};
