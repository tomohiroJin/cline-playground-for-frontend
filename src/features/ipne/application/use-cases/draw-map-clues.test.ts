/**
 * 地図の手がかりの描画のテスト
 */
import { createMockCanvasContext } from '../../__tests__/test-utils';
import { MapHint } from '../../domain/types/world';
import { drawMapClues, getHintAnchor } from './draw-map-clues';

const hint = (x: number, y: number): MapHint => ({
  targetId: 'a', kind: 'key', origin: { x: 19, y: 9 }, direction: { x, y },
});

describe('方角の印の位置', () => {
  it('開始位置からその方角へ伸ばした、地図の縁に置く', () => {
    expect(getHintAnchor(hint(1, 0), 40, 40)).toEqual({ x: 1, y: 9.5 / 40 });
    expect(getHintAnchor(hint(0, 1), 40, 40)).toEqual({ x: 19.5 / 40, y: 1 });
    const upperLeft = getHintAnchor(hint(-1, -1), 40, 40);
    expect(upperLeft.x).toBeCloseTo(10 / 40);
    expect(upperLeft.y).toBeCloseTo(0);
  });
});

describe('印の描画', () => {
  const countShapes = (landmarkCount: number, hints: MapHint[]) => {
    const ctx = createMockCanvasContext() as CanvasRenderingContext2D;
    const landmarks = Array.from({ length: landmarkCount }, (_, i) => ({ id: `${i}`, kind: 'potion' as const, x: i, y: 0 }));
    drawMapClues(ctx, { landmarks, hints }, { x: 0, y: 0, size: 200 }, 5, 40, 40);
    return (ctx.fill as jest.Mock).mock.calls.length;
  };

  it('見たものは1つずつ、方角は印と矢じりで描く', () => {
    expect(countShapes(0, [])).toBe(0);
    expect(countShapes(3, [])).toBe(3);
    expect(countShapes(0, [hint(1, 0)])).toBe(2);
  });
});
