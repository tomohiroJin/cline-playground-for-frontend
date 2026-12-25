import { createInitialState, resolveTurn } from './turn';
import type { GameState, PlayerAction, TurnResult } from './turn';
import type { HourBoard } from './boar-hour';
import type { Direction } from './position';

const WAIT: PlayerAction = { kind: 'wait' };
const move = (direction: Direction): PlayerAction => ({ kind: 'move', direction });

// 鬼が2行目を右から左へ歩くだけの、テスト用の小さな設定（3手で終わる）
const oniBoard: HourBoard = {
  turnLimit: 3,
  playerStart: { x: 3, y: 4 },
  terrainAt: (position) => (position.y === 0 ? 'wall' : 'ground'),
  path: [
    { x: 6, y: 2 },
    { x: 5, y: 2 },
    { x: 4, y: 2 },
    { x: 3, y: 2 },
  ],
  members: [{ yokai: 'oni', delay: 0 }],
};

// 狐（斜め4マスが危険）が3行目を右から左へ歩く。上下左右の隣は、ふだんは安全
const foxBoard: HourBoard = {
  turnLimit: 5,
  playerStart: { x: 3, y: 5 },
  terrainAt: () => 'ground',
  path: [
    { x: 6, y: 3 },
    { x: 5, y: 3 },
    { x: 4, y: 3 },
    { x: 3, y: 3 },
    { x: 2, y: 3 },
    { x: 1, y: 3 },
  ],
  members: [{ yokai: 'kitsune', delay: 0 }],
};

const unwrap = (result: TurnResult): GameState => {
  if (!result.ok) throw new Error(`手が解決できなかった: ${result.error}`);
  return result.value;
};

const play = (board: HourBoard, actions: ReadonlyArray<PlayerAction>, from = createInitialState(board)): GameState =>
  actions.reduce((state, action) => unwrap(resolveTurn(board, state, action)), from);

describe('turn（1手の解決）', () => {
  describe('createInitialState', () => {
    it('開始位置にいて、0手目、0点で、何も見覚えていない', () => {
      expect(createInitialState(oniBoard)).toEqual({
        player: { x: 3, y: 4 },
        step: 0,
        status: 'playing',
        score: 0,
        streak: 0,
        memorized: [],
        alerted: [],
      });
    });
  });

  describe('移動と待機', () => {
    it('移動すると、プレイヤーが1マス動き、手数が1つ進む', () => {
      expect(play(oniBoard, [move('down')])).toMatchObject({ player: { x: 3, y: 5 }, step: 1, status: 'playing' });
    });

    it('待機すると、プレイヤーは動かず、手数だけが1つ進む', () => {
      expect(play(oniBoard, [WAIT])).toMatchObject({ player: { x: 3, y: 4 }, step: 1, status: 'playing' });
    });

    it('盤面の外へは動けず、手数は進まない', () => {
      const atEdge: GameState = { ...createInitialState(oniBoard), player: { x: 0, y: 6 } };

      expect(resolveTurn(oniBoard, atEdge, move('left'))).toEqual({ ok: false, error: 'blocked' });
      expect(resolveTurn(oniBoard, atEdge, move('down'))).toEqual({ ok: false, error: 'blocked' });
    });

    it('塀へは動けない', () => {
      const belowWall: GameState = { ...createInitialState(oniBoard), player: { x: 0, y: 1 } };

      expect(resolveTurn(oniBoard, belowWall, move('up'))).toEqual({ ok: false, error: 'blocked' });
    });
  });

  describe('見つかる', () => {
    it('行列が進んだあとの配置で危険マスにいれば、見つかって終了する', () => {
      // 2手目のあと鬼は (4,2)。プレイヤーは (3,3) で斜めの隣
      expect(play(oniBoard, [WAIT, move('up')])).toMatchObject({ player: { x: 3, y: 3 }, step: 2, status: 'caught' });
    });

    it('動く前は鬼の隣でも、行列が進んで離れれば見つからない', () => {
      // 鬼は (5,2) から (6,2) へ離れていく。プレイヤーは (4,3) へ入る（動く前の鬼からは斜めの隣）
      const leaving: HourBoard = { ...oniBoard, path: [{ x: 5, y: 2 }, { x: 6, y: 2 }] };
      const state: GameState = { ...createInitialState(leaving), player: { x: 4, y: 4 } };

      expect(unwrap(resolveTurn(leaving, state, move('up')))).toMatchObject({ player: { x: 4, y: 3 }, status: 'playing' });
    });

    it('見つかった手では、見覚えも得点もない', () => {
      // 1手目のあと狐は (5,3)。(4,4) は斜めの隣
      const state: GameState = { ...createInitialState(foxBoard), player: { x: 4, y: 5 } };

      expect(unwrap(resolveTurn(foxBoard, state, move('up')))).toMatchObject({
        status: 'caught',
        score: 0,
        memorized: [],
        alerted: [],
      });
    });
  });

  describe('見覚え', () => {
    // 2手目のあと狐は (4,3)。(4,4) はその真下（上下左右の隣）
    const besideFox = (): GameState => play(foxBoard, [move('right'), move('up')]);

    it('見つからず、上下左右の隣に妖怪がいれば、その形を見覚えて 100 点を得る', () => {
      expect(besideFox()).toMatchObject({
        player: { x: 4, y: 4 },
        status: 'playing',
        score: 100,
        streak: 1,
        memorized: ['kitsune'],
        alerted: ['kitsune'],
      });
    });

    it('見覚えた妖怪は、次の1手に限り、上下左右の隣も危険になる（気づかれる）', () => {
      // 3手目のあと狐は (3,3)。(3,4) は真下で、ふだんは安全だが、気づかれているので見つかる
      expect(unwrap(resolveTurn(foxBoard, besideFox(), move('left')))).toMatchObject({ status: 'caught' });
    });

    it('気づかれるのは次の1手だけで、その次の手では隣に戻れる', () => {
      // 3手目は (4,5) へ離れ、4手目は (3,5) へ動く。どちらも狐の隣ではない
      const state = play(foxBoard, [move('down'), move('left')], besideFox());

      expect(state).toMatchObject({ step: 4, status: 'playing', alerted: [], streak: 0 });
      // (2,4) から左へ。5手目のあと狐は (1,3) で、(1,4) はその真下
      const again = play(foxBoard, [move('left')], { ...state, player: { x: 2, y: 4 } });
      expect(again).toMatchObject({ player: { x: 1, y: 4 }, memorized: ['kitsune'], alerted: ['kitsune'] });
    });

    it('見覚え済みの種にもう一度だと 10 点で、見覚えた一覧は増えない', () => {
      const known: GameState = { ...createInitialState(foxBoard), player: { x: 5, y: 4 }, memorized: ['kitsune'], score: 100 };

      // 1手目のあと狐は (5,3)。(5,4) は真下
      expect(unwrap(resolveTurn(foxBoard, known, WAIT))).toMatchObject({ score: 110, memorized: ['kitsune'] });
    });

    it('2手続けて見覚えると、連続の点（10 × 連続回数）が加わる', () => {
      // 前の手でも見覚えていた（連続回数 1）状態から始める
      const streaking: GameState = { ...createInitialState(foxBoard), player: { x: 5, y: 4 }, streak: 1 };

      expect(unwrap(resolveTurn(foxBoard, streaking, WAIT))).toMatchObject({ score: 100 + 20, streak: 2 });
    });

    it('見覚えのない手で、連続回数は 0 に戻る', () => {
      const streaking: GameState = { ...createInitialState(foxBoard), streak: 2 };

      expect(unwrap(resolveTurn(foxBoard, streaking, WAIT))).toMatchObject({ streak: 0, alerted: [] });
    });
  });

  describe('終了', () => {
    it('手数の上限まで見つからなければ、生き延びて 50 点を得る', () => {
      expect(play(oniBoard, [move('down'), WAIT, WAIT])).toMatchObject({ step: 3, status: 'survived', score: 50 });
    });

    it('最後の手で見つかったときは、生き延びたことにならない', () => {
      expect(play(oniBoard, [WAIT, WAIT, move('up')])).toMatchObject({ status: 'caught', score: 0 });
    });

    it.each(['caught', 'survived'] as const)('%s で終了したあとは、手を受け付けない', (status) => {
      expect(resolveTurn(oniBoard, { ...createInitialState(oniBoard), status }, WAIT)).toEqual({
        ok: false,
        error: 'finished',
      });
    });
  });

  describe('決定論', () => {
    it('同じ状態と同じ手からは、いつも同じ結果になる（乱数を使わない）', () => {
      const state = createInitialState(foxBoard);

      expect(resolveTurn(foxBoard, state, move('left'))).toEqual(resolveTurn(foxBoard, state, move('left')));
    });

    it('渡した状態を書き換えない', () => {
      const state = createInitialState(foxBoard);
      const snapshot = JSON.parse(JSON.stringify(state));

      resolveTurn(foxBoard, state, move('right'));

      expect(state).toEqual(snapshot);
    });
  });
});
