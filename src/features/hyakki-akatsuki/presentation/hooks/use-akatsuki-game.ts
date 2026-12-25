/**
 * 1回のプレイ（application の session）を画面の状態につなぐ。
 * キーボード（矢印キーと WASD）の入力と、図鑑と記録・判定用のログの保存もここで行う。
 */
import { useCallback, useEffect, useReducer, useRef, useState } from 'react';
import { upsertPlayLog } from '../../application/play-log';
import type { PlayLogRepository } from '../../application/play-log';
import { mergeRecord } from '../../application/record';
import type { AkatsukiRecord, RecordRepository } from '../../application/record';
import { advanceSession, enterNextHour, startSession, toPlayLog } from '../../application/session';
import type { Session } from '../../application/session';
import type { HourBoard } from '../../domain/hour-board';
import type { Direction } from '../../domain/position';
import type { PlayerAction } from '../../domain/turn';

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
  | { readonly type: 'restart'; readonly playId: string };

type Screen = {
  readonly session: Session;
  /** 次の手を、酔ったふりの歌を歌いながら打つか */
  readonly isSongArmed: boolean;
};

export type AkatsukiGame = {
  readonly session: Session;
  readonly isSongArmed: boolean;
  /** 図鑑と記録（これまでに覚えた形と、最高点） */
  readonly record: AkatsukiRecord;
  /** 上下左右か待機の手を打つ。歌を構えていれば、歌いながら打つ */
  readonly act: (action: PlayerAction) => void;
  /** 歌を構える・やめる（歌を持っていて、遊んでいるあいだだけ） */
  readonly toggleSong: () => void;
  /** 刻を生き延びたあと、次の刻へ進む */
  readonly goToNextHour: () => void;
  /** 同じ番号の夜を、亥の刻からやり直す */
  readonly restart: () => void;
};

const canSing = (session: Session): boolean => session.game.status === 'playing' && session.game.charms.song > 0;

export const useAkatsukiGame = (
  boards: ReadonlyArray<HourBoard>,
  seed: number,
  repository: PlayLogRepository,
  records: RecordRepository
): AkatsukiGame => {
  // 回ごとの id。開いた時刻と通し番号から作る（ログの中で回を見分けるためだけに使う）
  const openedAt = useRef(Date.now().toString(36));
  const playCount = useRef(0);
  const createPlayId = useCallback((): string => {
    playCount.current += 1;
    return `${openedAt.current}-${playCount.current}`;
  }, []);

  const [{ session, isSongArmed }, dispatch] = useReducer(
    (current: Screen, event: SessionEvent): Screen => {
      switch (event.type) {
        case 'act': {
          const action = current.isSongArmed ? { ...event.action, song: true } : event.action;
          const next = advanceSession(boards, current.session, action);
          // 解決できなかった手（入れないマスなど）では、歌を構えたままにする
          return next === current.session ? current : { session: next, isSongArmed: false };
        }
        case 'toggle-song':
          return { ...current, isSongArmed: !current.isSongArmed && canSing(current.session) };
        case 'next-hour':
          return { session: enterNextHour(boards, current.session), isSongArmed: false };
        case 'restart':
          return { session: startSession(boards, event.playId, seed), isSongArmed: false };
      }
    },
    undefined,
    (): Screen => ({ session: startSession(boards, createPlayId(), seed), isSongArmed: false })
  );

  const act = useCallback((action: PlayerAction): void => dispatch({ type: 'act', action }), []);
  const toggleSong = useCallback((): void => dispatch({ type: 'toggle-song' }), []);
  const goToNextHour = useCallback((): void => dispatch({ type: 'next-hour' }), []);
  const restart = useCallback((): void => dispatch({ type: 'restart', playId: createPlayId() }), [createPlayId]);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent): void => {
      const direction = directionOfKey(event);
      if (direction === undefined) return;
      // 矢印キーで画面がスクロールしないようにする
      event.preventDefault();
      act({ kind: 'move', direction });
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [act]);

  // 1手ごとに保存する（途中で閉じても、そこまでの手番が残る）
  useEffect(() => {
    if (session.turns.length === 0) return;
    repository.save(upsertPlayLog(repository.load(), toPlayLog(session)));
  }, [session, repository]);

  // 覚えた形は見覚えたその手で、最高点は夜が終わったときに残す（そのあと見つかっても、形は消えない）
  const [record, setRecord] = useState(records.load);
  useEffect(() => {
    const merged = mergeRecord(record, session);
    if (merged === record) return;
    records.save(merged);
    setRecord(merged);
  }, [session, record, records]);

  return { session, isSongArmed, record, act, toggleSong, goToNextHour, restart };
};
