import { NO_CHARMS, createInitialState, finderOf, foundCellsOf, gainsOf, nextDangerCellsOf, okamiPositionOf, resolveTurn } from './turn';
import type { GameState, PlayerAction, TurnResult } from './turn';
import type { HourBoard } from './hour-board';
import type { Direction } from './position';
import { BOARD_BASE } from '../test-helpers';

const WAIT: PlayerAction = { kind: 'wait' };
const move = (direction: Direction): PlayerAction => ({ kind: 'move', direction });

// 鬼が2行目を右から左へ歩くだけの、テスト用の小さな設定（3手で終わる）
const oniBoard: HourBoard = {
  ...BOARD_BASE,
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
  ...BOARD_BASE,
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

// 御札のない状態から始める（御札の動きは「御札」の節で確かめる）
const start = (board: HourBoard): GameState => createInitialState(board, NO_CHARMS);

const play = (board: HourBoard, actions: ReadonlyArray<PlayerAction>, from = start(board)): GameState =>
  actions.reduce((state, action) => unwrap(resolveTurn(board, state, action)), from);

describe('turn（1手の解決）', () => {
  describe('createInitialState', () => {
    it('開始位置にいて、0手目、0点で、何も見覚えていない。御札は襟の守りが1枚', () => {
      expect(createInitialState(oniBoard)).toEqual({
        player: { x: 3, y: 4 },
        step: 0,
        status: 'playing',
        score: 0,
        streak: 0,
        memorized: [],
        alerted: [],
        charms: { collar: 1, song: 0 },
        guarded: false,
        waitStreak: 0,
        trail: [],
      });
    });

    it('前の刻までの得点と見覚えた種を、持ち越して始められる', () => {
      expect(createInitialState(oniBoard, { collar: 0, song: 2 }, { score: 430, memorized: ['kasa', 'me'] })).toMatchObject({
        step: 0,
        score: 430,
        streak: 0,
        memorized: ['kasa', 'me'],
        charms: { collar: 0, song: 2 },
      });
    });

    it('御札の枚数を指定して始められる（御札なしの判定に使う）', () => {
      expect(createInitialState(oniBoard, NO_CHARMS).charms).toEqual({ collar: 0, song: 0 });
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
      const atEdge: GameState = { ...start(oniBoard), player: { x: 0, y: 6 } };

      expect(resolveTurn(oniBoard, atEdge, move('left'))).toEqual({ ok: false, error: 'blocked' });
      expect(resolveTurn(oniBoard, atEdge, move('down'))).toEqual({ ok: false, error: 'blocked' });
    });

    it('塀へは動けない', () => {
      const belowWall: GameState = { ...start(oniBoard), player: { x: 0, y: 1 } };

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
      const state: GameState = { ...start(leaving), player: { x: 4, y: 4 } };

      expect(unwrap(resolveTurn(leaving, state, move('up')))).toMatchObject({ player: { x: 4, y: 3 }, status: 'playing' });
    });

    it('見つかった手では、見覚えも得点もない', () => {
      // 1手目のあと狐は (5,3)。(4,4) は斜めの隣
      const state: GameState = { ...start(foxBoard), player: { x: 4, y: 5 } };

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
      const known: GameState = { ...start(foxBoard), player: { x: 5, y: 4 }, memorized: ['kitsune'], score: 100 };

      // 1手目のあと狐は (5,3)。(5,4) は真下
      expect(unwrap(resolveTurn(foxBoard, known, WAIT))).toMatchObject({ score: 110, memorized: ['kitsune'] });
    });

    it('2手続けて見覚えると、連続の点（10 × 連続回数）が加わる', () => {
      // 前の手でも見覚えていた（連続回数 1）状態から始める
      const streaking: GameState = { ...start(foxBoard), player: { x: 5, y: 4 }, streak: 1 };

      expect(unwrap(resolveTurn(foxBoard, streaking, WAIT))).toMatchObject({ score: 100 + 20, streak: 2 });
    });

    it('見覚えのない手で、連続回数は 0 に戻る', () => {
      const streaking: GameState = { ...start(foxBoard), streak: 2 };

      expect(unwrap(resolveTurn(foxBoard, streaking, WAIT))).toMatchObject({ streak: 0, alerted: [] });
    });
  });

  describe('襟の守り', () => {
    // 2手目のあと鬼は (4,2)。(3,3) は斜めの隣で危険
    const intoDanger = (): GameState => play(oniBoard, [WAIT, move('up')], createInitialState(oniBoard));

    it('危険マスに入っても、守りが1枚あれば自動で身代わりになり、続行する', () => {
      expect(intoDanger()).toMatchObject({
        player: { x: 3, y: 3 },
        step: 2,
        status: 'playing',
        charms: { collar: 0, song: 0 },
        guarded: true,
      });
    });

    it('身代わりになった手では、見覚えも得点もなく、連続回数は 0 に戻る', () => {
      // 1手目のあと狐は (5,3)。(4,4) は斜めの隣（危険）
      const state: GameState = { ...createInitialState(foxBoard), player: { x: 4, y: 5 }, streak: 2 };

      expect(unwrap(resolveTurn(foxBoard, state, move('up')))).toMatchObject({
        status: 'playing',
        score: 0,
        streak: 0,
        memorized: [],
        alerted: [],
        guarded: true,
      });
    });

    it('守りは1回だけで、次に危険マスに入ると見つかる', () => {
      // 3手目のあと鬼は (3,2)。(3,3) に居続けると真下で危険
      expect(play(oniBoard, [WAIT], intoDanger())).toMatchObject({ status: 'caught', charms: { collar: 0 } });
    });

    it('身代わりの印は、その手だけに付く', () => {
      const next = play(foxBoard, [WAIT], { ...createInitialState(foxBoard), player: { x: 0, y: 5 }, guarded: true });

      expect(next.guarded).toBe(false);
    });

    it('最後の手で身代わりになったときは、生き延びたことになる', () => {
      const last: GameState = { ...createInitialState(oniBoard), step: 2, player: { x: 3, y: 4 } };

      // 3手目のあと鬼は (3,2)。(3,3) は真下で危険
      expect(unwrap(resolveTurn(oniBoard, last, move('up')))).toMatchObject({
        status: 'survived',
        score: 50,
        guarded: true,
      });
    });
  });

  describe('酔ったふりの歌', () => {
    const withSong = (board: HourBoard, overrides: Partial<GameState> = {}): GameState => ({
      ...createInitialState(board, { collar: 0, song: 1 }),
      ...overrides,
    });
    const sing = (action: PlayerAction): PlayerAction => ({ ...action, song: true });

    it('歌いながらの手では、危険マスに入っても見つからず、歌を1回分使う', () => {
      // 1手目のあと狐は (5,3)。(4,4) は斜めの隣（危険）
      const state = withSong(foxBoard, { player: { x: 4, y: 5 } });

      expect(unwrap(resolveTurn(foxBoard, state, sing(move('up'))))).toMatchObject({
        player: { x: 4, y: 4 },
        status: 'playing',
        charms: { collar: 0, song: 0 },
        guarded: false,
      });
    });

    it('歌いながらなら、鬼の隣でも見覚えできる', () => {
      // 1手目のあと鬼は (5,2)。(5,3) はその真下
      const state = withSong(oniBoard, { player: { x: 5, y: 4 } });

      expect(unwrap(resolveTurn(oniBoard, state, sing(move('up'))))).toMatchObject({
        status: 'playing',
        score: 100,
        memorized: ['oni'],
        alerted: ['oni'],
      });
    });

    it('歌は自分で使う。使わなければ減らず、危険マスでは見つかる', () => {
      const state = withSong(foxBoard, { player: { x: 4, y: 5 } });

      expect(unwrap(resolveTurn(foxBoard, state, move('up')))).toMatchObject({ status: 'caught', charms: { song: 1 } });
    });

    it('歌を持っていないのに歌おうとすると、手を受け付けず、手数は進まない', () => {
      expect(resolveTurn(foxBoard, createInitialState(foxBoard), sing(WAIT))).toEqual({ ok: false, error: 'no-song' });
    });

    it('歌いながらでも、入れないマスへは動けず、歌は減らない', () => {
      const atEdge = withSong(foxBoard, { player: { x: 0, y: 6 } });

      expect(resolveTurn(foxBoard, atEdge, sing(move('down')))).toEqual({ ok: false, error: 'blocked' });
    });

    describe('歌をもらう', () => {
      // 1手目のあと狐は (5,3)。(5,4) で待つと真下で見覚える
      const besideFox = (overrides: Partial<GameState>): GameState => ({
        ...createInitialState(foxBoard, NO_CHARMS),
        player: { x: 5, y: 4 },
        ...overrides,
      });

      it('新しい種を3体見覚えると、1回分もらう', () => {
        const state = besideFox({ memorized: ['kasa', 'me'] });

        expect(unwrap(resolveTurn(foxBoard, state, WAIT))).toMatchObject({
          memorized: ['kasa', 'me', 'kitsune'],
          charms: { collar: 0, song: 1 },
        });
      });

      it('2体目までは、もらえない', () => {
        expect(unwrap(resolveTurn(foxBoard, besideFox({ memorized: ['kasa'] }), WAIT)).charms.song).toBe(0);
      });

      it('見覚え済みの種をもう一度見ても、もらえない', () => {
        const state = besideFox({ memorized: ['kasa', 'me', 'kitsune'] });

        expect(unwrap(resolveTurn(foxBoard, state, WAIT)).charms.song).toBe(0);
      });

      it('御札は合わせて2枚まで。守りが1枚残っていれば、歌は1回分まで', () => {
        const state = besideFox({ memorized: ['kasa', 'me'], charms: { collar: 1, song: 1 } });

        expect(unwrap(resolveTurn(foxBoard, state, WAIT)).charms).toEqual({ collar: 1, song: 1 });
      });

      it('守りを使ったあとなら、歌を2回分まで持てる', () => {
        const state = besideFox({ memorized: ['kasa', 'me'], charms: { collar: 0, song: 1 } });

        expect(unwrap(resolveTurn(foxBoard, state, WAIT)).charms).toEqual({ collar: 0, song: 2 });
      });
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
      expect(resolveTurn(oniBoard, { ...start(oniBoard), status }, WAIT)).toEqual({
        ok: false,
        error: 'finished',
      });
    });
  });

  describe('決定論', () => {
    it('同じ状態と同じ手からは、いつも同じ結果になる（乱数を使わない）', () => {
      const state = start(foxBoard);

      expect(resolveTurn(foxBoard, state, move('left'))).toEqual(resolveTurn(foxBoard, state, move('left')));
    });

    it('渡した状態を書き換えない', () => {
      const state = start(foxBoard);
      const snapshot = JSON.parse(JSON.stringify(state));

      resolveTurn(foxBoard, state, move('right'));

      expect(state).toEqual(snapshot);
    });
  });

  describe('持ち越しと夜明け', () => {
    it('前の刻で見覚えた種は、もう新しい種に数えない（10点）', () => {
      // 2手目のあと狐は (4,3)。真下の (4,4) で見覚える
      const carried = createInitialState(foxBoard, NO_CHARMS, { score: 300, memorized: ['kitsune'] });
      const state = play(foxBoard, [move('right'), move('up')], carried);

      expect(state).toMatchObject({ score: 310, memorized: ['kitsune'], alerted: ['kitsune'] });
    });

    it('最後の刻を生き延びると、刻の 50 点に夜明けの 200 点が加わる', () => {
      const lastHour: HourBoard = { ...oniBoard, hour: 'tiger', surviveBonus: 250 };

      expect(play(lastHour, [WAIT, WAIT, WAIT])).toMatchObject({ status: 'survived', score: 250 });
    });
  });

  describe('送り狼', () => {
    // 送り狼だけがいる盤面（行列はいない）
    const okamiBoard: HourBoard = {
      ...BOARD_BASE,
      hour: 'ox',
      turnLimit: 8,
      playerStart: { x: 3, y: 3 },
      terrainAt: () => 'ground',
      path: [],
      members: [],
      tsuji: { kind: 'okami' },
    };

    it('2手目が済むと、プレイヤーの2手前の位置（開始位置）に現れる', () => {
      expect(okamiPositionOf(okamiBoard, play(okamiBoard, [move('right')]))).toBeUndefined();
      expect(okamiPositionOf(okamiBoard, play(okamiBoard, [move('right'), move('right')]))).toEqual({ x: 3, y: 3 });
    });

    it('そのあとも、プレイヤーの2手前の位置をたどる', () => {
      const state = play(okamiBoard, [move('right'), move('right'), move('down')]);

      expect(state.player).toEqual({ x: 5, y: 4 });
      expect(okamiPositionOf(okamiBoard, state)).toEqual({ x: 4, y: 3 });
    });

    it('送り狼のいない刻では、どこにもいない', () => {
      expect(okamiPositionOf(foxBoard, play(foxBoard, [WAIT, WAIT]))).toBeUndefined();
    });

    it('動き続けているあいだは隣に来ないので、見覚えない', () => {
      const state = play(okamiBoard, [move('right'), move('right'), move('down'), move('down')]);

      expect(state).toMatchObject({ score: 0, memorized: [] });
    });

    it('1度待機すると隣に来て、見覚える（新しい種の 100 点）。待機の1手目は襲われない', () => {
      const state = play(okamiBoard, [move('right'), move('right'), WAIT]);

      expect(okamiPositionOf(okamiBoard, state)).toEqual({ x: 4, y: 3 });
      expect(state).toMatchObject({ status: 'playing', score: 100, memorized: ['okami'], waitStreak: 1 });
    });

    it('見覚えたあとは、隣にいても見覚えに数えない（点も連続も増えない）', () => {
      // 待機の次に動くと、狼は待機していたマス（隣）に来る
      const state = play(okamiBoard, [move('right'), move('right'), WAIT, move('up')]);

      expect(okamiPositionOf(okamiBoard, state)).toEqual({ x: 5, y: 3 });
      expect(state).toMatchObject({ score: 100, streak: 0, alerted: [] });
    });

    it('見覚えられても気づかない（次の手で隣にいても危険にならない）', () => {
      const state = play(okamiBoard, [move('right'), move('right'), WAIT, move('up'), move('up')]);

      expect(state.status).toBe('playing');
    });

    it('待機を2手続けると襲われる（御札がなければ終了）', () => {
      const state = play(okamiBoard, [move('right'), move('right'), WAIT, WAIT]);

      expect(state).toMatchObject({ status: 'caught', step: 4 });
    });

    it('襟の守りがあれば、襲われても身代わりになって続く', () => {
      const withCollar = createInitialState(okamiBoard);
      const state = play(okamiBoard, [move('right'), move('right'), WAIT, WAIT], withCollar);

      expect(state).toMatchObject({ status: 'playing', guarded: true, charms: { collar: 0, song: 0 } });
    });

    it('歌いながらの待機なら、襲われない', () => {
      const withSong = createInitialState(okamiBoard, { collar: 0, song: 1 });
      const state = play(okamiBoard, [move('right'), move('right'), WAIT, { kind: 'wait', song: true }], withSong);

      expect(state).toMatchObject({ status: 'playing', guarded: false });
    });

    it('あいだに1手動けば、また1度は待機できる', () => {
      const state = play(okamiBoard, [move('right'), move('right'), WAIT, move('up'), WAIT, move('up'), WAIT]);

      expect(state.status).toBe('playing');
    });

    it('狼が現れる前（1・2手目）の待機2手は襲われないが、3手目も待機すると襲われる', () => {
      expect(play(okamiBoard, [WAIT, WAIT]).status).toBe('playing');
      expect(play(okamiBoard, [WAIT, WAIT, WAIT]).status).toBe('caught');
    });

    it('送り狼のいない刻では、何手待機しても襲われない', () => {
      expect(play(foxBoard, [WAIT, WAIT, WAIT]).status).toBe('playing');
    });

    it('次の待機で襲われるときは、いまいるマスが「次の手で危険になるマス」に入る', () => {
      const moved = play(okamiBoard, [move('right'), move('right')]);
      const waited = play(okamiBoard, [move('right'), move('right'), WAIT]);

      expect(nextDangerCellsOf(okamiBoard, moved)).toEqual([]);
      expect(nextDangerCellsOf(okamiBoard, waited)).toEqual([{ x: 5, y: 3 }]);
    });
  });

  // 1手ずつ進めて、最後の手の前後の状態を返す
  const lastTurn = (board: HourBoard, actions: ReadonlyArray<PlayerAction>, from = start(board)): readonly [GameState, GameState] => {
    const before = play(board, actions.slice(0, -1), from);
    return [before, unwrap(resolveTurn(board, before, actions[actions.length - 1]))];
  };

  describe('finderOf（見つけた妖怪）', () => {
    it('遊んでいる途中は undefined', () => {
      const [before, after] = lastTurn(oniBoard, [WAIT]);

      expect(finderOf(oniBoard, before, after)).toBeUndefined();
    });

    it('危険マスで見つかったら、そのマスを危険にしていた妖怪', () => {
      // 鬼（周囲8マス）の真下へ入る
      const [before, after] = lastTurn(oniBoard, [move('up'), WAIT]);

      expect(after.status).toBe('caught');
      expect(finderOf(oniBoard, before, after)).toBe('oni');
    });

    it('気づかれた妖怪の隣で見つかったら、その妖怪', () => {
      // 2手目に狐の真下で見覚え、3手目も真下へついて行く（狐の隣は、気づかれているあいだだけ危険）
      const [before, after] = lastTurn(foxBoard, [move('right'), move('up'), move('left')]);

      expect(after.status).toBe('caught');
      expect(finderOf(foxBoard, before, after)).toBe('kitsune');
    });

    it('危険マスが重なっていたら、行列の前にいる妖怪', () => {
      const pair: HourBoard = { ...oniBoard, members: [{ yokai: 'kitsune', delay: 0 }, { yokai: 'oni', delay: 1 }] };
      // 2手目: 狐は (4,2)、鬼は (5,2)。(5,3) は狐の斜めで、鬼の真下
      const board = { ...pair, playerStart: { x: 5, y: 4 } };
      const [before, after] = lastTurn(board, [WAIT, move('up')]);

      expect(after.status).toBe('caught');
      expect(finderOf(board, before, after)).toBe('kitsune');
    });

    it('待機を続けて襲われたら、送り狼', () => {
      const okamiBoard: HourBoard = { ...BOARD_BASE, turnLimit: 8, playerStart: { x: 3, y: 3 }, terrainAt: () => 'ground', path: [], members: [], tsuji: { kind: 'okami' } };
      const [before, after] = lastTurn(okamiBoard, [move('right'), move('right'), WAIT, WAIT]);

      expect(after.status).toBe('caught');
      expect(finderOf(okamiBoard, before, after)).toBe('okami');
    });
  });

  describe('foundCellsOf（見つけた妖怪の危険マス）', () => {
    const keysOf = (cells: ReadonlyArray<{ readonly x: number; readonly y: number }>): ReadonlyArray<string> =>
      cells.map(({ x, y }) => `${x},${y}`).sort();

    it('見つかったら、見つけた妖怪の危険マスだけを返す。自分のいるマスを含む', () => {
      const [before, after] = lastTurn(oniBoard, [move('up'), WAIT]);

      // 2手目の鬼は (4,2)。周囲8マスと自分のマス
      expect(keysOf(foundCellsOf(oniBoard, before, after))).toEqual(['3,1', '3,2', '3,3', '4,1', '4,2', '4,3', '5,1', '5,2', '5,3']);
      expect(after.player).toEqual({ x: 3, y: 3 });
    });

    it('気づかれた妖怪に見つかったら、上下左右の隣も含める', () => {
      const [before, after] = lastTurn(foxBoard, [move('right'), move('up'), move('left')]);

      expect(foundCellsOf(foxBoard, before, after)).toContainEqual(after.player);
    });

    it('送り狼に襲われたら、襲われたマスだけを返す', () => {
      const okamiBoard: HourBoard = { ...BOARD_BASE, turnLimit: 8, playerStart: { x: 3, y: 3 }, terrainAt: () => 'ground', path: [], members: [], tsuji: { kind: 'okami' } };
      const [before, after] = lastTurn(okamiBoard, [move('right'), move('right'), WAIT, WAIT]);

      expect(foundCellsOf(okamiBoard, before, after)).toEqual([after.player]);
    });

    it('見つかっていなければ空', () => {
      const [before, after] = lastTurn(oniBoard, [WAIT]);

      expect(foundCellsOf(oniBoard, before, after)).toEqual([]);
    });
  });

  describe('gainsOf（増えた得点の理由）', () => {
    it('見覚えた手では、見覚えの理由を返す', () => {
      const [before, after] = lastTurn(foxBoard, [move('right'), move('up')]);

      expect(after.memorized).toEqual(['kitsune']);
      expect(gainsOf(foxBoard, before, after)).toEqual([{ kind: 'new', count: 1, points: 100 }]);
    });

    it('刻の最後の手では、生き延びた点も理由に加える', () => {
      const [before, after] = lastTurn(oniBoard, [WAIT, WAIT, WAIT]);

      expect(after.status).toBe('survived');
      expect(gainsOf(oniBoard, before, after)).toEqual([{ kind: 'survived', count: 1, points: 50 }]);
    });

    it('見覚えのない手、身代わりになった手、見つかった手では、理由がない', () => {
      const guarded = lastTurn(oniBoard, [move('up'), WAIT], createInitialState(oniBoard));
      const caught = lastTurn(oniBoard, [move('up'), WAIT]);
      const quiet = lastTurn(oniBoard, [WAIT]);

      expect([guarded[1].guarded, caught[1].status, quiet[1].status]).toEqual([true, 'caught', 'playing']);
      expect([guarded, caught, quiet].map(([before, after]) => gainsOf(oniBoard, before, after))).toEqual([[], [], []]);
    });
  });
});
