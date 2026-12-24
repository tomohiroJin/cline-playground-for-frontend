import { FLOOR_META } from '../../../domain/constants/floor-meta';

describe('FLOOR_META', () => {
  it('フロア1〜5が定義されている', () => {
    for (let i = 1; i <= 5; i++) {
      expect(FLOOR_META[i]).toBeDefined();
      expect(FLOOR_META[i].name).toBeTruthy();
      expect(FLOOR_META[i].desc).toBeTruthy();
      expect(FLOOR_META[i].color).toBeTruthy();
    }
  });
});
