/**
 * 図鑑と記録（夜をまたいで残すもの）: これまでに覚えた形と、最高点。
 * 覚えた形は、見覚えたその手で残す（そのあと見つかっても消えない）。最高点は、夜が終わったときの得点で更新する。
 * 途中の刻からやり直した夜は、覚えた形だけを残し、最高点は変えない。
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
};

export const INITIAL_RECORD: AkatsukiRecord = { seen: [], highScore: 0 };

export type RecordRepository = {
  readonly load: () => AkatsukiRecord;
  readonly save: (record: AkatsukiRecord) => void;
};

const countsForHighScore = (session: Session): boolean =>
  !isRetried(session) && ['survived', 'caught'].includes(nightStatusOf(session));

/** いまのプレイを記録に重ねる。変わらなければ、元の record をそのまま返す */
export const mergeRecord = (record: AkatsukiRecord, session: Session): AkatsukiRecord => {
  const seen = YOKAI_IDS.filter((yokai) => record.seen.includes(yokai) || session.game.memorized.includes(yokai));
  const highScore = countsForHighScore(session) ? Math.max(record.highScore, session.game.score) : record.highScore;
  return seen.length === record.seen.length && highScore === record.highScore ? record : { seen, highScore };
};

const isYokaiId = (value: unknown): value is YokaiId => YOKAI_IDS.some((yokai) => yokai === value);

const isScore = (value: unknown): value is number => typeof value === 'number' && Number.isInteger(value) && value >= 0;

/** 保存してあった値を読む。形が合わなければ（壊れていれば）undefined */
export const parseRecord = (value: unknown): AkatsukiRecord | undefined => {
  if (typeof value !== 'object' || value === null) return undefined;
  const { seen, highScore } = value as { readonly seen?: unknown; readonly highScore?: unknown };
  return Array.isArray(seen) && seen.every(isYokaiId) && isScore(highScore)
    ? { seen: YOKAI_IDS.filter((yokai) => seen.includes(yokai)), highScore }
    : undefined;
};
