import { CONSTANTS } from './constants';
import { ITEMS } from './config';
import { entityFactory } from './entities';
import { getItemCues } from './item-guide';
import type { Item } from './types';

const { HEIGHT: H } = CONSTANTS.CANVAS;

const itemAt = (y: number, vy: number, index = 0): Item => ({
  ...entityFactory.createItem(() => 0.5, ITEMS[index], true), y, vy,
});

describe('物を通すか止めるかの合図', () => {
  it('自陣を自分のゴールへ向かう物は、その物の色で自分のゴールに合図を出す', () => {
    const item = itemAt(H * 0.75, 2);
    expect(getItemCues([item], CONSTANTS, false)).toEqual([
      { side: 'player', kind: 'receive', color: item.color, closeness: 0.5, item },
    ]);
  });

  it('相手のゴールへ向かう物は、どこにいても警告にする', () => {
    for (const y of [H * 0.75, H * 0.25]) {
      expect(getItemCues([itemAt(y, -2)], CONSTANTS, false)).toMatchObject([{ side: 'cpu', kind: 'warn' }]);
    }
  });

  it('相手の陣地にいて、まだ自陣へ入っていない物には合図を出さない', () => {
    expect(getItemCues([itemAt(H * 0.25, 2)], CONSTANTS, false)).toEqual([]);
  });

  it('同じゴールへ向かう物が2つあるときは、近い方だけに合図を出す', () => {
    const near = itemAt(H * 0.9, 2, 1);
    const cues = getItemCues([itemAt(H * 0.6, 2), near], CONSTANTS, false);
    expect(cues).toHaveLength(1);
    expect(cues[0].item).toBe(near);
  });

  it('2人対戦では警告を出さず、それぞれの陣地へ入った物の色で、その側のゴールに合図を出す', () => {
    const item = itemAt(H * 0.25, -2);
    expect(getItemCues([item], CONSTANTS, true)).toMatchObject([{ side: 'cpu', kind: 'receive', color: item.color }]);
    expect(getItemCues([itemAt(H * 0.75, -2)], CONSTANTS, true)).toEqual([]);
  });
});
