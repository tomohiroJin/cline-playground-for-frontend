/**
 * 図鑑と記録（夜をまたいで残すもの）: これまでに覚えた形と、最高点。
 * 覚えた形は、見覚えたその手で残す（そのあと見つかっても消えない）。最高点は、夜が終わったときの得点で更新する。
 * 一夜で見覚えた数の自己最高も、夜が終わったときに更新する。
 * 途中の刻からやり直した夜は、覚えた形だけを残し、最高点と自己最高は変えない。
 */
import { YOKAI_IDS } from '../domain/yokai';
import type { YokaiId } from '../domain/yokai';
import { isRetried, nightStatusOf } from './session';
import type { Session } from './session';

export type AkatsukiRecord = {
  /** これまでに覚えた形（名簿の順） */
  readonly seen: ReadonlyArray<YokaiId>;
  /** 最高点（夜が終わったときの得点） */
  readonly highScore: number;
  /** 一夜で見覚えた数の自己最高。まだ無ければ（この記録ができる前の保存データも）、項目ごと無い */
  readonly bestNight?: BestMemorized;
};

/** 一夜で見覚えた数の自己最高 */
export type BestMemorized = {
  readonly memorized: number;
  /** その夜に届く数（最善の手順で見覚える数）。数え終わる前に画面を離れた夜では、無い */
  readonly reach?: number;
};

export const INITIAL_RECORD: AkatsukiRecord = { seen: [], highScore: 0 };

export type RecordRepository = {
  readonly load: () => AkatsukiRecord;
  readonly save: (record: AkatsukiRecord) => void;
};

// 記録に残る夜か（やり直さずに、終わりまで行った夜）
const countsForRecord = (session: Session): boolean =>
  !isRetried(session) && ['survived', 'caught'].includes(nightStatusOf(session));

/** いまのプレイを記録に重ねる。変わらなければ、元の record をそのまま返す */
export const mergeRecord = (record: AkatsukiRecord, session: Session): AkatsukiRecord => {
  const seen = YOKAI_IDS.filter((yokai) => record.seen.includes(yokai) || session.game.memorized.includes(yokai));
  const counts = countsForRecord(session);
  const highScore = counts ? Math.max(record.highScore, session.game.score) : record.highScore;
  const memorized = session.game.memorized.length;
  const isBestNight = counts && memorized > (record.bestNight?.memorized ?? 0);
  return seen.length === record.seen.length && highScore === record.highScore && !isBestNight
    ? record
    : { ...record, seen, highScore, ...(isBestNight ? { bestNight: { memorized } } : {}) };
};

/**
 * 終わった夜が自己最高の夜なら、その夜に届く数を足す（届く数は、夜が終わってから時間をかけて数えるので、あとから足す）。
 * 最善の手順は点の最善なので、見覚えの数だけなら自分が上回ることもある。そのときは自分の数にする。
 */
export const fillReach = (record: AkatsukiRecord, session: Session, reach: number): AkatsukiRecord => {
  const { bestNight } = record;
  const memorized = session.game.memorized.length;
  return countsForRecord(session) && bestNight !== undefined && bestNight.reach === undefined && bestNight.memorized === memorized
    ? { ...record, bestNight: { memorized, reach: Math.max(reach, memorized) } }
    : record;
};

const isYokaiId = (value: unknown): value is YokaiId => YOKAI_IDS.some((yokai) => yokai === value);

const isScore = (value: unknown): value is number => typeof value === 'number' && Number.isInteger(value) && value >= 0;

const isCount = (value: unknown, min: number): value is number => isScore(value) && value >= min && value <= YOKAI_IDS.length;

const parseBestNight = (value: unknown): BestMemorized | undefined => {
  if (typeof value !== 'object' || value === null) return undefined;
  const { memorized, reach } = value as { readonly memorized?: unknown; readonly reach?: unknown };
  if (!isCount(memorized, 1)) return undefined;
  if (reach === undefined) return { memorized };
  return isCount(reach, memorized) ? { memorized, reach } : undefined;
};

/**
 * 保存してあった値を読む。形が合わなければ（壊れていれば）undefined。
 * 自己最高は、無くても（前の版の保存データ）壊れていても、ほかの記録を捨てない。
 */
export const parseRecord = (value: unknown): AkatsukiRecord | undefined => {
  if (typeof value !== 'object' || value === null) return undefined;
  const { seen, highScore, bestNight: rawBestNight } = value as {
    readonly seen?: unknown;
    readonly highScore?: unknown;
    readonly bestNight?: unknown;
  };
  const bestNight = parseBestNight(rawBestNight);
  return Array.isArray(seen) && seen.every(isYokaiId) && isScore(highScore)
    ? { seen: YOKAI_IDS.filter((yokai) => seen.includes(yokai)), highScore, ...(bestNight ? { bestNight } : {}) }
    : undefined;
};
