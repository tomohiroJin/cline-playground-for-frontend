import { recordDefeat } from './defeat';
import { mergeStyles } from './style-merge';
import type { GameState } from './types';

describe('倒れた瞬間の記録', () => {
  it('倒れたレーンと、全レーンの倍率・予告の段数（霧を含む）・避難所・落ちたかを残す', () => {
    const g = {
      lane: 2,
      st: { ...mergeStyles(['standard']), sf: [1] },
      shelterLeft: [2, 1, 2],
      curBf0: [0, 4, 6],
      bfAdj: 0,
      bfAdjLane: -1,
      bfAdjExtra: 0,
      curStgCfg: { cy: 10, spd: 2200, si: 2, fk: false, _fogShift: 1 },
    } as GameState;

    expect(recordDefeat(g, [2, 0])).toEqual({
      lane: 2,
      lanes: [
        { mult: 1, forecast: 7, shelterLeft: 0, fell: true },
        { mult: 2, forecast: 3, shelterLeft: 1, fell: false },
        { mult: 4, forecast: 1, shelterLeft: 0, fell: true },
      ],
    });
  });
});
