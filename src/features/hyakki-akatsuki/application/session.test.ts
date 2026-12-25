import { advanceSession, enterNextHour, nightStatusOf, startSession, toPlayLog } from './session';
import type { Session } from './session';
import type { HourBoard } from '../domain/hour-board';
import { NO_CHARMS } from '../domain/turn';
import type { PlayerAction } from '../domain/turn';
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

const BOARDS = [foxBoard, foxBoard];
const UP: PlayerAction = { kind: 'move', direction: 'up' };
const DOWN: PlayerAction = { kind: 'move', direction: 'down' };
const WAIT: PlayerAction = { kind: 'wait' };

const start = (board: HourBoard = foxBoard): Session => startSession([board, board], 'play-1', 7);

describe('session（1回のプレイと、その記録）', () => {
  it('始めたときは、最初の刻の最初の状態で、手番の記録は空である', () => {
    expect(start()).toMatchObject({
      playId: 'play-1',
      seed: 7,
      hourIndex: 0,
      hourCount: 2,
      game: { step: 0, status: 'playing' },
      turns: [],
    });
  });

  it('手を打つと、状態が進み、その手番の記録が1つ増える', () => {
    const session = advanceSession(BOARDS, start(), { kind: 'move', direction: 'up' });

    expect(session.game).toMatchObject({ step: 1, memorized: ['kitsune'] });
    expect(session.turns).toEqual([
      { hour: 'boar', step: 1, action: 'up', safeMoves: 5, memorizeMoves: 1, sighted: ['kitsune'] },
    ]);
  });

  it('解決できない手（入れないマス）では、何も変わらない', () => {
    const cornered = { ...foxBoard, playerStart: { x: 0, y: 6 } };
    const session = start(cornered);

    expect(advanceSession([cornered, cornered], session, { kind: 'move', direction: 'down' })).toBe(session);
  });

  it('プレイログに直すと、id・盤面の番号・結果・得点・手番の記録がそろう', () => {
    const session = advanceSession(BOARDS, start(), { kind: 'move', direction: 'up' });

    expect(toPlayLog(session)).toEqual({ id: 'play-1', seed: 7, status: 'playing', score: 100, turns: session.turns });
  });

  describe('刻の変わり目', () => {
    // 1手目に狐を見覚え、あとは下がって待つ（5手で刻が終わる）
    const clearHour = (session: Session): Session =>
      [UP, DOWN, DOWN, WAIT, WAIT].reduce((current, action) => advanceSession(BOARDS, current, action), session);

    it('遊んでいるあいだは playing、刻を生き延びると hour-cleared になる', () => {
      expect(nightStatusOf(start())).toBe('playing');
      expect(nightStatusOf(clearHour(start()))).toBe('hour-cleared');
    });

    it('刻を生き延びたあとは、次の刻へ移るまで手を打てない', () => {
      const cleared = clearHour(start());

      expect(advanceSession(BOARDS, cleared, WAIT)).toBe(cleared);
    });

    it('次の刻へ移ると、開始位置と0手目に戻り、得点・見覚えた種・御札を持ち越す', () => {
      const cleared = clearHour(start());
      const next = enterNextHour(BOARDS, cleared);

      expect(next).toMatchObject({
        hourIndex: 1,
        game: {
          player: foxBoard.playerStart,
          step: 0,
          status: 'playing',
          score: cleared.game.score,
          streak: 0,
          memorized: ['kitsune'],
          charms: cleared.game.charms,
        },
      });
      expect(next.turns).toEqual(cleared.turns);
    });

    it('遊んでいる途中や、見つかったあとは、次の刻へ移れない', () => {
      const playing = start();

      expect(enterNextHour(BOARDS, playing)).toBe(playing);
    });

    it('最後の刻を生き延びると survived（夜明け）になり、その先へは移れない', () => {
      const dawn = clearHour(enterNextHour(BOARDS, clearHour(start())));

      expect(nightStatusOf(dawn)).toBe('survived');
      expect(enterNextHour(BOARDS, dawn)).toBe(dawn);
      expect(dawn.turns).toHaveLength(10);
    });

    it('プレイログの結果は、刻の変わり目では playing、夜明けでは survived になる', () => {
      const cleared = clearHour(start());

      expect(toPlayLog(cleared).status).toBe('playing');
      expect(toPlayLog(clearHour(enterNextHour(BOARDS, cleared))).status).toBe('survived');
    });

    it('2つ目の刻では、前の刻で見覚えた種は 10 点にしかならない', () => {
      const second = advanceSession(BOARDS, enterNextHour(BOARDS, clearHour(start())), UP);

      expect(second.game.score - clearHour(start()).game.score).toBe(10);
    });
  });

  describe('図鑑文と、見つかったときの一言のための印', () => {
    it('今夜はじめて見覚えた手では、その妖怪を newlyMemorized に入れる', () => {
      expect(advanceSession(BOARDS, start(), UP).newlyMemorized).toEqual(['kitsune']);
    });

    it('次の手で新しい見覚えがなければ、空に戻る', () => {
      const session = [UP, DOWN].reduce((current, action) => advanceSession(BOARDS, current, action), start());

      expect(session.newlyMemorized).toEqual([]);
    });

    it('前の刻で見覚えた妖怪にもう一度会っても、入れない', () => {
      const cleared = [UP, DOWN, DOWN, WAIT, WAIT].reduce((current, action) => advanceSession(BOARDS, current, action), start());
      const next = enterNextHour(BOARDS, cleared);

      expect(next.newlyMemorized).toEqual([]);
      expect(advanceSession(BOARDS, next, UP).newlyMemorized).toEqual([]);
    });

    it('見つかって終わったら、見つけた妖怪を caughtBy に入れる', () => {
      // 襟の守りなしで、1手目に狐の真下で見覚え、2手目も隣へついて行く（気づかれているので見つかる）
      const unguarded: Session = { ...start(), game: { ...start().game, charms: NO_CHARMS } };
      const caught = [UP, { kind: 'move', direction: 'left' } as const].reduce(
        (current, action) => advanceSession(BOARDS, current, action),
        unguarded
      );

      expect(caught.game.status).toBe('caught');
      expect(caught.caughtBy).toBe('kitsune');
    });

    it('遊んでいるあいだは caughtBy は undefined', () => {
      expect(advanceSession(BOARDS, start(), UP).caughtBy).toBeUndefined();
    });
  });
});
