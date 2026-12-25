/**
 * 1回のプレイ（application の session）を画面の状態につなぐ。
 * キーボード（矢印キーと WASD）の入力と、判定用のログの保存もここで行う。
 */
import { useCallback, useEffect, useReducer, useRef } from 'react';
import { upsertPlayLog } from '../../application/play-log';
import type { PlayLogRepository } from '../../application/play-log';
import { advanceSession, startSession, toPlayLog } from '../../application/session';
import type { Session } from '../../application/session';
import type { HourBoard } from '../../domain/boar-hour';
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
  | { readonly type: 'restart'; readonly playId: string };

export type AkatsukiGame = {
  readonly session: Session;
  readonly act: (action: PlayerAction) => void;
  readonly restart: () => void;
};

export const useAkatsukiGame = (board: HourBoard, seed: number, repository: PlayLogRepository): AkatsukiGame => {
  // 回ごとの id。開いた時刻と通し番号から作る（ログの中で回を見分けるためだけに使う）
  const openedAt = useRef(Date.now().toString(36));
  const playCount = useRef(0);
  const createPlayId = useCallback((): string => {
    playCount.current += 1;
    return `${openedAt.current}-${playCount.current}`;
  }, []);

  const [session, dispatch] = useReducer(
    (current: Session, event: SessionEvent): Session =>
      event.type === 'act' ? advanceSession(board, current, event.action) : startSession(board, event.playId, seed),
    undefined,
    () => startSession(board, createPlayId(), seed)
  );

  const act = useCallback((action: PlayerAction): void => dispatch({ type: 'act', action }), []);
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

  return { session, act, restart };
};
