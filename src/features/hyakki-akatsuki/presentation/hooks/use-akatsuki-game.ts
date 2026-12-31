/**
 * 1回のプレイ（application の session）を画面の状態につなぐ。
 * キーボード（矢印キーと WASD）の入力と、屏風と記録・絵所の場面の印・判定用のログの保存もここで行う。
 */
import { useCallback, useEffect, useReducer, useRef, useState } from 'react';
import { initialToldOf, pendingScenesOf, toldAfter } from '../../application/edokoro';
import type { EdokoroRepository } from '../../application/edokoro';
import { upsertPlayLog } from '../../application/play-log';
import type { PlayLogRepository } from '../../application/play-log';
import { fillReach, mergeRecord } from '../../application/record';
import type { AkatsukiRecord, RecordRepository } from '../../application/record';
import type { RestoredNight } from '../../application/night-save';
import { advanceSession, enterNextHour, retryHour, startSession, toPlayLog } from '../../application/session';
import type { Session } from '../../application/session';
import type { HourBoard } from '../../domain/hour-board';
import type { Direction } from '../../domain/position';
import type { EdokoroScene } from '../../domain/story';
import type { PlayerAction } from '../../domain/turn';
import type { YokaiId } from '../../domain/yokai';

const KEY_DIRECTIONS: Readonly<Record<string, Direction>> = {
  arrowup: 'up',
  arrowdown: 'down',
  arrowleft: 'left',
  arrowright: 'right',
  w: 'up',
  s: 'down',
  a: 'left',
  d: 'right',
};

const hasModifier = (event: KeyboardEvent): boolean => event.ctrlKey || event.metaKey || event.altKey;

const directionOfKey = (event: KeyboardEvent): Direction | undefined =>
  hasModifier(event) ? undefined : KEY_DIRECTIONS[event.key.toLowerCase()];

type SessionEvent =
  | { readonly type: 'act'; readonly action: PlayerAction }
  | { readonly type: 'toggle-song' }
  | { readonly type: 'next-hour' }
  | { readonly type: 'retry-hour'; readonly playId: string }
  | { readonly type: 'restart'; readonly playId: string; readonly seen: ReadonlyArray<YokaiId> };

type Screen = {
  readonly session: Session;
  /** 次の手を、酔ったふりの歌を歌いながら打つか */
  readonly isSongArmed: boolean;
  /** 今夜（亥の刻）を始めたときに、もう覚えていた形 */
  readonly seenBefore: ReadonlyArray<YokaiId>;
};

/** 途中の夜の置き場所（どの日の、どの盤面かは、親が決める） */
export type NightKeeper = {
  /** 1手ごとに呼ぶ。終わった夜なら、残してあった分を消す */
  readonly keep: (night: RestoredNight) => void;
  /** 「もう一度」で、いまの夜を捨てる */
  readonly discard: () => void;
};

export type AkatsukiGame = {
  readonly session: Session;
  readonly isSongArmed: boolean;
  /** 屏風と記録（これまでに覚えた形と、最高点） */
  readonly record: AkatsukiRecord;
  /** 終わった夜に届く数（最善の手順で見覚える数）を、自己最高の記録に足す */
  readonly markReach: (reach: number) => void;
  /** 今夜を始めたとき、屏風がまだ真っ白だったか */
  readonly isFirstNight: boolean;
  /** 今夜増えた扇 */
  readonly addedFans: ReadonlyArray<YokaiId>;
  /** 屏風の数が届いていて、まだ読んでいない絵所の場面 */
  readonly pendingScenes: ReadonlyArray<EdokoroScene>;
  /** 絵所の場面を読んだ（飛ばした）ことにする。それより前の場面も済みになる */
  readonly markSceneRead: (scene: EdokoroScene) => void;
  /** 上下左右か待機の手を打つ。歌を構えていれば、歌いながら打つ */
  readonly act: (action: PlayerAction) => void;
  /** 歌を構える・やめる（歌を持っていて、遊んでいるあいだだけ） */
  readonly toggleSong: () => void;
  /** 刻を生き延びたあと、次の刻へ進む */
  readonly goToNextHour: () => void;
  /** 見つかった刻の始めからやり直す（この夜は、暦と最高点に残らなくなる） */
  readonly retry: () => void;
  /** 同じ番号の夜を、亥の刻からやり直す */
  readonly restart: () => void;
};

const canSing = (session: Session): boolean => session.game.status === 'playing' && session.game.charms.song > 0;

export const useAkatsukiGame = (
  boards: ReadonlyArray<HourBoard>,
  seed: number,
  repository: PlayLogRepository,
  records: RecordRepository,
  edokoro: EdokoroRepository,
  /** 盤面の代わりに場面や屏風を出しているあいだは true。キーを1手として受け取らない */
  isPaused: boolean,
  /** 続きから始める夜。無ければ、亥の刻から始める */
  restored?: RestoredNight,
  keeper?: NightKeeper
): AkatsukiGame => {
  // 回ごとの id。開いた時刻と通し番号から作る（ログの中で回を見分けるためだけに使う）
  const openedAt = useRef(Date.now().toString(36));
  const playCount = useRef(0);
  const createPlayId = useCallback((): string => {
    playCount.current += 1;
    return `${openedAt.current}-${playCount.current}`;
  }, []);

  const [record, setRecord] = useState(records.load);

  const [{ session, isSongArmed, seenBefore }, dispatch] = useReducer(
    (current: Screen, event: SessionEvent): Screen => {
      switch (event.type) {
        case 'act': {
          const action = current.isSongArmed ? { ...event.action, song: true } : event.action;
          const next = advanceSession(boards, current.session, action);
          // 解決できなかった手（入れないマスなど）では、歌を構えたままにする
          return next === current.session ? current : { ...current, session: next, isSongArmed: false };
        }
        case 'toggle-song':
          return { ...current, isSongArmed: !current.isSongArmed && canSing(current.session) };
        case 'next-hour':
          return { ...current, session: enterNextHour(boards, current.session), isSongArmed: false };
        case 'retry-hour':
          return { ...current, session: retryHour(boards, current.session, event.playId), isSongArmed: false };
        case 'restart':
          return { session: startSession(boards, event.playId, seed), isSongArmed: false, seenBefore: event.seen };
      }
    },
    undefined,
    (): Screen => ({ session: startSession(boards, createPlayId(), seed), seenBefore: record.seen, ...restored, isSongArmed: false })
  );

  const act = useCallback((action: PlayerAction): void => dispatch({ type: 'act', action }), []);
  const toggleSong = useCallback((): void => dispatch({ type: 'toggle-song' }), []);
  const goToNextHour = useCallback((): void => dispatch({ type: 'next-hour' }), []);
  const retry = useCallback((): void => dispatch({ type: 'retry-hour', playId: createPlayId() }), [createPlayId]);
  const restart = useCallback((): void => {
    keeper?.discard();
    dispatch({ type: 'restart', playId: createPlayId(), seen: record.seen });
  }, [createPlayId, record.seen, keeper]);

  useEffect(() => {
    if (isPaused) return undefined;
    // 盤面が出てから押し始めた向きのキー。場面を飛ばしたキーを押しっぱなしにしても、1手にしない
    const pressed = new Set<Direction>();
    const handleKeyDown = (event: KeyboardEvent): void => {
      const direction = directionOfKey(event);
      if (direction === undefined) return;
      // 矢印キーで画面がスクロールしないようにする
      event.preventDefault();
      if (event.repeat && !pressed.has(direction)) return;
      pressed.add(direction);
      act({ kind: 'move', direction });
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [act, isPaused]);

  // 1手ごとに保存する（途中で閉じても、そこまでの手番が残る）
  useEffect(() => {
    if (session.turns.length === 0) return;
    repository.save(upsertPlayLog(repository.load(), toPlayLog(session)));
  }, [session, repository]);

  // 覚えた形は見覚えたその手で、最高点は夜が終わったときに残す（そのあと見つかっても、形は消えない）
  useEffect(() => {
    const merged = mergeRecord(record, session);
    if (merged === record) return;
    records.save(merged);
    setRecord(merged);
  }, [session, record, records]);

  // 途中の夜も1手ごとに残す（読み込み直しても、打った手は取り消せない）。まだ打っていない夜では、ほかの夜の続きを消さない
  useEffect(() => {
    if (session.inputs !== '') keeper?.keep({ session, seenBefore });
  }, [session, seenBefore, keeper]);

  const markReach = useCallback(
    (reach: number): void => {
      const filled = fillReach(record, session, reach);
      if (filled === record) return;
      records.save(filled);
      setRecord(filled);
    },
    [record, session, records]
  );

  // どの場面まで済んだか。印が無ければ（場面ができる前の保存データなら）、いまの屏風に届いている場面は済んだものとする
  const [told, setTold] = useState(() => edokoro.load() ?? initialToldOf(record.seen.length));
  useEffect(() => edokoro.save(told), [edokoro, told]);
  const markSceneRead = useCallback((scene: EdokoroScene): void => setTold((current) => toldAfter(current, scene)), []);

  return {
    session,
    isSongArmed,
    record,
    markReach,
    isFirstNight: seenBefore.length === 0,
    addedFans: record.seen.filter((yokai) => !seenBefore.includes(yokai)),
    pendingScenes: pendingScenesOf(told, record.seen.length),
    markSceneRead,
    act,
    toggleSong,
    goToNextHour,
    retry,
    restart,
  };
};
