import { calculateStep } from './ai-geometry';

describe('ai-geometry', () => {
  describe('calculateStep', () => {
    it('各軸の単位ステップ（-1/0/+1）を返す', () => {
      expect(calculateStep({ x: 2, y: 2 }, { x: 5, y: 1 })).toEqual({ stepX: 1, stepY: -1 });
    });
    it('同一座標では 0 を返す', () => {
      expect(calculateStep({ x: 3, y: 3 }, { x: 3, y: 3 })).toEqual({ stepX: 0, stepY: 0 });
    });
    it('負方向では -1 を返す', () => {
      expect(calculateStep({ x: 5, y: 5 }, { x: 1, y: 1 })).toEqual({ stepX: -1, stepY: -1 });
    });
  });
});
