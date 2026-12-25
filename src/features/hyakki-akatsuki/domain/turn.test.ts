import { createInitialState, resolveTurn } from './turn';
import type { GameState, PlayerAction, TurnResult } from './turn';
import type { HourBoard } from './boar-hour';

const WAIT: PlayerAction = { kind: 'wait' };
const move = (direction: 'up' | 'down' | 'left' | 'right'): PlayerAction => ({ kind: 'move', direction });

// 鬼が上の行を右から左へ歩くだけの、テスト用の小さな設定（3手で終わる）
const board: HourBoard = {
  turnLimit: 3,
  playerStart: { x: 3, y: 4 },
  terrainAt: (position) => (position.y === 0 ? 'wall' : 'ground'),
  procession: {
    yokai: 'oni',
    path: [
      { x: 6, y: 2 },
      { x: 5, y: 2 },
      { x: 4, y: 2 },
      { x: 3, y: 2 },
    ],
  },
};

const unwrap = (result: TurnResult): GameState => {
  if (!result.ok) throw new Error(`手が解決できなかった: ${result.error}`);
  return result.value;
};

const play = (actions: ReadonlyArray<PlayerAction>): GameState =>
  actions.reduce((state, action) => unwrap(resolveTurn(board, state, action)), createInitialState(board));

describe('turn（1手の解決）', () => {
  describe('createInitialState', () => {
    it('プレイヤーは開始位置にいて、0手目で、続行中である', () => {
      expect(createInitialState(board)).toEqual({ player: { x: 3, y: 4 }, step: 0, status: 'playing' });
    });
  });

  describe('resolveTurn', () => {
    it('移動すると、プレイヤーが1マス動き、手数が1つ進む', () => {
      expect(play([move('down')])).toEqual({ player: { x: 3, y: 5 }, step: 1, status: 'playing' });
    });

    it('待機すると、プレイヤーは動かず、手数だけが1つ進む', () => {
      expect(play([WAIT])).toEqual({ player: { x: 3, y: 4 }, step: 1, status: 'playing' });
    });

    it('行列が進んだあとの配置で危険マスにいれば、見つかって終了する', () => {
      // 2手目のあと鬼は (4,2)。プレイヤーは (3,3) で斜めの隣
      expect(play([WAIT, move('up')])).toEqual({ player: { x: 3, y: 3 }, step: 2, status: 'caught' });
    });

    it('動く前は鬼の隣でも、行列が進んで離れれば見つからない', () => {
      // 鬼は (5,2) から (6,2) へ離れていく。プレイヤーは (4,3) へ入る（動く前の鬼からは斜めの隣）
      const leaving: HourBoard = {
        ...board,
        procession: { yokai: 'oni', path: [{ x: 5, y: 2 }, { x: 6, y: 2 }] },
      };
      const state: GameState = { player: { x: 4, y: 4 }, step: 0, status: 'playing' };

      expect(unwrap(resolveTurn(leaving, state, move('up')))).toEqual({
        player: { x: 4, y: 3 },
        step: 1,
        status: 'playing',
      });
    });

    it('手数の上限まで見つからなければ、生き延びて終了する', () => {
      expect(play([move('down'), WAIT, WAIT])).toEqual({ player: { x: 3, y: 5 }, step: 3, status: 'survived' });
    });

    it('最後の手で見つかったときは、生き延びたことにならない', () => {
      expect(play([WAIT, WAIT, move('up')]).status).toBe('caught');
    });

    it('盤面の外へは動けず、手数は進まない', () => {
      const atEdge: GameState = { player: { x: 0, y: 6 }, step: 0, status: 'playing' };

      expect(resolveTurn(board, atEdge, move('left'))).toEqual({ ok: false, error: 'blocked' });
      expect(resolveTurn(board, atEdge, move('down'))).toEqual({ ok: false, error: 'blocked' });
    });

    it('塀へは動けない', () => {
      const belowWall: GameState = { player: { x: 0, y: 1 }, step: 0, status: 'playing' };

      expect(resolveTurn(board, belowWall, move('up'))).toEqual({ ok: false, error: 'blocked' });
    });

    it.each(['caught', 'survived'] as const)('%s で終了したあとは、手を受け付けない', (status) => {
      expect(resolveTurn(board, { player: { x: 3, y: 5 }, step: 3, status }, WAIT)).toEqual({
        ok: false,
        error: 'finished',
      });
    });

    it('同じ状態と同じ手からは、いつも同じ結果になる（乱数を使わない）', () => {
      const state = createInitialState(board);

      expect(resolveTurn(board, state, move('left'))).toEqual(resolveTurn(board, state, move('left')));
    });

    it('渡した状態を書き換えない', () => {
      const state = createInitialState(board);
      const snapshot = JSON.parse(JSON.stringify(state));

      resolveTurn(board, state, move('down'));

      expect(state).toEqual(snapshot);
    });
  });

  describe('亥の刻の盤面', () => {
    it('決まった手順で12手生き延びられる', async () => {
      const { BOAR_HOUR } = await import('./boar-hour');
      const actions: ReadonlyArray<PlayerAction> = [
        move('down'), move('down'), move('down'), WAIT, WAIT, WAIT,
        move('left'), move('right'), WAIT, WAIT, move('up'), move('up'),
      ];

      const final = actions.reduce(
        (state, action) => unwrap(resolveTurn(BOAR_HOUR, state, action)),
        createInitialState(BOAR_HOUR)
      );

      expect(final).toEqual({ player: { x: 3, y: 4 }, step: 12, status: 'survived' });
    });

    it('その場で待ち続けると、鬼に見つかる', async () => {
      const { BOAR_HOUR } = await import('./boar-hour');
      const states = Array.from({ length: BOAR_HOUR.turnLimit }).reduce<ReadonlyArray<GameState>>((history) => {
        const result = resolveTurn(BOAR_HOUR, history[history.length - 1], WAIT);
        return result.ok ? [...history, result.value] : history;
      }, [createInitialState(BOAR_HOUR)]);

      expect(states[states.length - 1].status).toBe('caught');
    });
  });
});
