import { MAX_PLAY_LOGS, recordTurn, summarizePlayLogs, upsertPlayLog } from './play-log';
import type { PlayLog, TurnLog } from './play-log';
import type { HourBoard } from '../domain/hour-board';
import { createInitialState, resolveTurn } from '../domain/turn';
import type { GameState } from '../domain/turn';
import { BOARD_BASE } from '../test-helpers';

// 狐（斜め4マスが危険）が3行目を右から左へ歩く
const foxBoard: HourBoard = {
  ...BOARD_BASE,
  turnLimit: 5,
  playerStart: { x: 5, y: 5 },
  terrainAt: () => 'ground',
  path: [
    { x: 6, y: 3 },
    { x: 5, y: 3 },
    { x: 4, y: 3 },
  ],
  members: [{ yokai: 'kitsune', delay: 0 }],
};

const turn = (overrides: Partial<TurnLog>): TurnLog => ({
  step: 1,
  action: 'wait',
  safeMoves: 5,
  memorizeMoves: 0,
  sighted: [],
  ...overrides,
});

const playLog = (id: string, turns: ReadonlyArray<TurnLog> = [turn({})]): PlayLog => ({
  id,
  status: 'playing',
  score: 0,
  turns,
});

describe('play-log（判定用のプレイログ）', () => {
  describe('recordTurn', () => {
    it('どの刻の何手目か、手を打つ前の選択肢の数、打った手、その手で見覚えた妖怪を記録する', () => {
      const before = createInitialState(foxBoard);
      const result = resolveTurn(foxBoard, before, { kind: 'move', direction: 'up' });
      const after: GameState = result.ok ? result.value : before;

      expect(recordTurn(foxBoard, before, { kind: 'move', direction: 'up' }, after)).toEqual({
        hour: 'boar',
        step: 1,
        action: 'up',
        safeMoves: 5,
        memorizeMoves: 1,
        sighted: ['kitsune'],
      });
    });

    it('待機は wait として記録する', () => {
      const before = createInitialState(foxBoard);

      expect(recordTurn(foxBoard, before, { kind: 'wait' }, { ...before, step: 1 })).toMatchObject({
        action: 'wait',
        sighted: [],
      });
    });

    it('歌いながらの手と、襟の守りが身代わりになった手には、印を付ける', () => {
      const before = createInitialState(foxBoard);

      expect(recordTurn(foxBoard, before, { kind: 'wait', song: true }, { ...before, step: 1 })).toMatchObject({ song: true });
      expect(recordTurn(foxBoard, before, { kind: 'wait' }, { ...before, step: 1, guarded: true })).toMatchObject({
        guarded: true,
      });
    });

    it('どちらでもない手には、印の項目を持たせない', () => {
      const before = createInitialState(foxBoard);
      const turn = recordTurn(foxBoard, before, { kind: 'wait' }, { ...before, step: 1 });

      expect(Object.keys(turn).sort()).toEqual(['action', 'hour', 'memorizeMoves', 'safeMoves', 'sighted', 'step']);
    });
  });

  describe('upsertPlayLog', () => {
    it('新しい id のログは末尾に足す', () => {
      expect(upsertPlayLog([playLog('a')], playLog('b')).map((log) => log.id)).toEqual(['a', 'b']);
    });

    it('同じ id のログは、その場で置き換える', () => {
      const updated = upsertPlayLog([playLog('a'), playLog('b')], { ...playLog('a'), score: 100 });

      expect(updated.map((log) => [log.id, log.score])).toEqual([
        ['a', 100],
        ['b', 0],
      ]);
    });

    it('上限を超えたら、古いものから捨てる', () => {
      const full = Array.from({ length: MAX_PLAY_LOGS }, (_, index) => playLog(`old-${index}`));

      const updated = upsertPlayLog(full, playLog('new'));

      expect(updated).toHaveLength(MAX_PLAY_LOGS);
      expect(updated[0].id).toBe('old-1');
      expect(updated[updated.length - 1].id).toBe('new');
    });
  });

  describe('summarizePlayLogs', () => {
    it('「見覚えできる手と安全な手が分かれていた」手番の割合を出す', () => {
      const logs = [
        playLog('a', [
          turn({ safeMoves: 5, memorizeMoves: 1 }), // 分かれていた
          turn({ safeMoves: 4, memorizeMoves: 0 }), // 見覚えできる手がない
        ]),
        playLog('b', [
          turn({ safeMoves: 1, memorizeMoves: 1 }), // 安全な手が見覚えの手しかない
          turn({ safeMoves: 3, memorizeMoves: 2 }), // 分かれていた
        ]),
      ];

      expect(summarizePlayLogs(logs)).toEqual({ plays: 2, turns: 4, splitTurns: 2, splitRate: 0.5 });
    });

    it('ログがなければ、割合は 0 である', () => {
      expect(summarizePlayLogs([])).toEqual({ plays: 0, turns: 0, splitTurns: 0, splitRate: 0 });
    });
  });
});
