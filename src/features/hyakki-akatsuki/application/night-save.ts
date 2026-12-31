/**
 * 途中の夜の保存。盤面の状態そのものではなく、打った手の列だけを残し、開き直したときに最初から打ち直す。
 * 盤面と1手の結果は番号と手だけで決まるので、続きは、閉じなかったときと同じになる。
 *  - 毎手残すので、読み込み直しても、打った手は取り消せない
 *  - 夜が終わったら（見つかる・夜明け）、残さない。「この刻からもう一度」を押すと、また残る（やり直した印も手の列に入る）
 *  - 続けられるのは、始めたのと同じ日付のあいだだけ（README の「途中の夜の保存」）
 */
import { parseDateKey } from '../domain/calendar';
import type { HourBoard } from '../domain/hour-board';
import type { Direction } from '../domain/position';
import type { PlayerAction } from '../domain/turn';
import { YOKAI_IDS } from '../domain/yokai';
import type { YokaiId } from '../domain/yokai';
import { NEXT_HOUR_INPUT, RETRY_INPUT, advanceSession, enterNextHour, nightStatusOf, retryHour, startSession } from './session';
import type { Session } from './session';

/** tonight: 今夜の盤面。practice: 稽古の盤面（日替わりの記録に残らない） */
export type NightMode = 'tonight' | 'practice';

/** どの日の、どちらの盤面か */
export type NightPlace = {
  /** 「2027-01-01」の形 */
  readonly date: string;
  readonly mode: NightMode;
};

export type SavedNight = NightPlace & {
  readonly seed: number;
  /** 判定用のログで、同じ回として続けるための id */
  readonly playId: string;
  /** この夜を始めたときに、もう覚えていた形（「今夜増えた扇」を数えるため） */
  readonly seenBefore: ReadonlyArray<YokaiId>;
  /** 打った手の列（session.ts の inputs） */
  readonly inputs: string;
  /** 残したときの得点。打ち直した結果と合わなければ、続けない */
  readonly score: number;
};

export type NightRepository = {
  readonly load: () => SavedNight | undefined;
  readonly save: (night: SavedNight) => void;
  readonly clear: () => void;
};

export type RestoredNight = {
  readonly session: Session;
  readonly seenBefore: ReadonlyArray<YokaiId>;
};

const isUnderway = (session: Session): boolean => ['playing', 'hour-cleared'].includes(nightStatusOf(session));

/** 残す形にする。まだ1手も打っていない夜と、終わった夜は undefined */
export const savedNightOf = (session: Session, { date, mode }: NightPlace, seenBefore: ReadonlyArray<YokaiId>): SavedNight | undefined =>
  session.inputs !== '' && isUnderway(session)
    ? { date, mode, seed: session.seed, playId: session.playId, seenBefore, inputs: session.inputs, score: session.game.score }
    : undefined;

/** 残した夜が、いま開いている盤面のものか */
export const isNightOf = (saved: SavedNight, place: NightPlace, seed: number): boolean =>
  saved.date === place.date && saved.mode === place.mode && saved.seed === seed;

const DIRECTION_OF: Readonly<Record<string, Direction>> = { u: 'up', d: 'down', l: 'left', r: 'right' };

const actionOf = (input: string): PlayerAction => {
  const key = input.toLowerCase();
  const direction = DIRECTION_OF[key];
  const action: PlayerAction = direction === undefined ? { kind: 'wait' } : { kind: 'move', direction };
  return input === key ? action : { ...action, song: true };
};

const applyInput = (boards: ReadonlyArray<HourBoard>, session: Session, input: string): Session => {
  if (input === NEXT_HOUR_INPUT) return enterNextHour(boards, session);
  if (input === RETRY_INPUT) return retryHour(boards, session, session.playId);
  return advanceSession(boards, session, actionOf(input));
};

/** 残した手を打ち直す。打てない手があるか、もう終わっているか、得点が合わなければ undefined */
export const restoreNight = (boards: ReadonlyArray<HourBoard>, saved: SavedNight): RestoredNight | undefined => {
  const session = [...saved.inputs].reduce<Session | undefined>((current, input) => {
    const next = current && applyInput(boards, current, input);
    // 何も変わらない手は、打てなかった手
    return next === current ? undefined : next;
  }, startSession(boards, saved.playId, saved.seed));
  return session !== undefined && isUnderway(session) && session.game.score === saved.score
    ? { session, seenBefore: saved.seenBefore }
    : undefined;
};

const isCount = (value: unknown): value is number => typeof value === 'number' && Number.isInteger(value) && value >= 0;

/** 保存してあった値を読む。形が合わなければ（壊れていれば）undefined */
export const parseSavedNight = (value: unknown): SavedNight | undefined => {
  if (typeof value !== 'object' || value === null) return undefined;
  const { date, mode, seed, playId, seenBefore, inputs, score } = value as Readonly<Record<string, unknown>>;
  return typeof date === 'string' &&
    parseDateKey(date) !== undefined &&
    (mode === 'tonight' || mode === 'practice') &&
    isCount(seed) &&
    typeof playId === 'string' &&
    Array.isArray(seenBefore) &&
    seenBefore.every((yokai) => YOKAI_IDS.includes(yokai)) &&
    typeof inputs === 'string' &&
    /^[udlrwUDLRW>!]+$/u.test(inputs) &&
    isCount(score)
    ? { date, mode, seed, playId, seenBefore, inputs, score }
    : undefined;
};
