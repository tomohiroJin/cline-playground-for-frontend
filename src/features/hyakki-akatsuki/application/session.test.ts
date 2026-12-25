import { advanceSession, startSession, toPlayLog } from './session';
import type { HourBoard } from '../domain/hour-board';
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

describe('session（1回のプレイと、その記録）', () => {
  it('始めたときは、最初の状態で、手番の記録は空である', () => {
    expect(startSession(foxBoard, 'play-1', 7)).toMatchObject({
      playId: 'play-1',
      seed: 7,
      game: { step: 0, status: 'playing' },
      turns: [],
    });
  });

  it('手を打つと、状態が進み、その手番の記録が1つ増える', () => {
    const session = advanceSession(foxBoard, startSession(foxBoard, 'play-1', 7), { kind: 'move', direction: 'up' });

    expect(session.game).toMatchObject({ step: 1, memorized: ['kitsune'] });
    expect(session.turns).toEqual([{ step: 1, action: 'up', safeMoves: 5, memorizeMoves: 1, sighted: ['kitsune'] }]);
  });

  it('解決できない手（入れないマス）では、何も変わらない', () => {
    const session = startSession({ ...foxBoard, playerStart: { x: 0, y: 6 } }, 'play-1', 7);

    expect(advanceSession(foxBoard, session, { kind: 'move', direction: 'down' })).toBe(session);
  });

  it('プレイログに直すと、id・盤面の番号・結果・得点・手番の記録がそろう', () => {
    const session = advanceSession(foxBoard, startSession(foxBoard, 'play-1', 7), { kind: 'move', direction: 'up' });

    expect(toPlayLog(session)).toEqual({ id: 'play-1', seed: 7, status: 'playing', score: 100, turns: session.turns });
  });
});
