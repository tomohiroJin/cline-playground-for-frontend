import { placementMaskOf } from './placement-mask';
import { PLAINS_MAP } from '../domain/board/stage-map';

const ALL = PLAINS_MAP.width * PLAINS_MAP.height;
const cell = (x: number, y: number) => ({ x, y });

describe('placementMaskOf（画面の寸法の設計書 §3.5）', () => {
  it('配置の要る札を選んでいないときは何も出さない', () => {
    const mask = placementMaskOf({ map: PLAINS_MAP, placeable: [cell(0, 0)], occupied: [], isPlacing: false, isWaiting: false });
    expect(mask).toEqual({ visiblePlaceable: [], blocked: [] });
  });

  it('置けないセル = 置けるセルの補集合から設置物のあるセルを除いたもの', () => {
    const placeable = [cell(0, 0), cell(1, 0)];
    const occupied = [cell(2, 0)];
    const mask = placementMaskOf({ map: PLAINS_MAP, placeable, occupied, isPlacing: true, isWaiting: false });
    expect(mask.visiblePlaceable).toEqual(placeable);
    expect(mask.blocked).toHaveLength(ALL - placeable.length - occupied.length);
    expect(mask.blocked).not.toContainEqual(cell(0, 0));
    expect(mask.blocked).not.toContainEqual(cell(2, 0));
    expect(mask.blocked).toContainEqual(cell(3, 0));
  });

  it('魔力炉の配置待ちの間は置けるセルを見せず、設置物の無いすべてのセルを置けないとする', () => {
    const mask = placementMaskOf({
      map: PLAINS_MAP,
      placeable: [cell(0, 0), cell(1, 0)],
      occupied: [cell(2, 0)],
      isPlacing: true,
      isWaiting: true,
    });
    expect(mask.visiblePlaceable).toEqual([]);
    expect(mask.blocked).toHaveLength(ALL - 1);
    expect(mask.blocked).not.toContainEqual(cell(2, 0));
  });
});
