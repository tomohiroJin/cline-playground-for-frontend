import { ALL_ACTIONS, countChoices } from './choices';
import type { HourBoard } from './hour-board';
import { NO_CHARMS, STARTING_CHARMS, createInitialState } from './turn';
import type { GameState } from './turn';
import { BOARD_BASE } from '../test-helpers';

// 狐（斜め4マスが危険）が3行目を右から左へ歩く
const foxBoard: HourBoard = {
  ...BOARD_BASE,
  turnLimit: 5,
  playerStart: { x: 0, y: 6 },
  terrainAt: () => 'ground',
  path: [
    { x: 6, y: 3 },
    { x: 5, y: 3 },
    { x: 4, y: 3 },
    { x: 3, y: 3 },
  ],
  members: [{ yokai: 'kitsune', delay: 0 }],
};

const stateAt = (x: number, y: number, charms = NO_CHARMS): GameState => ({
  ...createInitialState(foxBoard, charms),
  player: { x, y },
});

describe('choices（判定用の、手番ごとの選択肢の数）', () => {
  it('選べる手は、上下左右と待機の5つである', () => {
    expect(ALL_ACTIONS).toHaveLength(5);
  });

  it('妖怪から遠ければ、動ける手がすべて安全で、見覚えできる手はない', () => {
    // 左下の隅では、左と下へは動けない。残りは上・右・待機
    expect(countChoices(foxBoard, stateAt(0, 6))).toEqual({ safeMoves: 3, memorizeMoves: 0 });
  });

  it('見つかる手は安全な手に数えず、見覚えできる手は安全な手のうちに数える', () => {
    // 次の狐は (5,3)。(5,5) からは、上 (5,4) が見覚え、ほかの4手は安全なだけ
    expect(countChoices(foxBoard, stateAt(5, 5))).toEqual({ safeMoves: 5, memorizeMoves: 1 });
    // (4,5) からは、上 (4,4) が斜めの隣で見つかる
    expect(countChoices(foxBoard, stateAt(4, 5))).toEqual({ safeMoves: 4, memorizeMoves: 0 });
  });

  it('襟の守りが身代わりになる手は、安全な手に数えない', () => {
    expect(countChoices(foxBoard, stateAt(4, 5, STARTING_CHARMS))).toEqual({ safeMoves: 4, memorizeMoves: 0 });
  });

  it('歌を持っていても、歌いながらの手は数えない', () => {
    expect(countChoices(foxBoard, stateAt(4, 5, { collar: 0, song: 1 }))).toEqual({ safeMoves: 4, memorizeMoves: 0 });
  });

  it('終了したあとは、どちらも 0 である', () => {
    expect(countChoices(foxBoard, { ...stateAt(0, 6), status: 'caught' })).toEqual({ safeMoves: 0, memorizeMoves: 0 });
  });
});
