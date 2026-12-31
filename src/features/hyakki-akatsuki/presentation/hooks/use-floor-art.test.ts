import { act, renderHook } from '@testing-library/react';
import { useFloorArt } from './use-floor-art';
import { FLOOR_SOURCES } from '../floor-art';

type FakeImage = { src: string; onload?: () => void; onerror?: () => void };

describe('use-floor-art（盤の地の絵の読み込み）', () => {
  const original = window.Image;
  const images: FakeImage[] = [];

  beforeEach(() => {
    images.length = 0;
    window.Image = class {
      src = '';
      constructor() {
        images.push(this as FakeImage);
      }
    } as unknown as typeof Image;
  });
  afterEach(() => {
    window.Image = original;
  });

  it('読み込むまでは空。絵がそろった刻だけを返し、1枚でも欠けた刻（丑）は、絵の無い盤面のままにする', async () => {
    const { result } = renderHook(() => useFloorArt());
    expect(images).toHaveLength(Object.values(FLOOR_SOURCES).flat().length);
    expect([...result.current]).toEqual([]);

    // 並びは 亥・子・丑（地・川・橋）・寅
    await act(async () => images.forEach((image, index) => (index === 3 ? image.onerror?.() : image.onload?.())));

    expect([...result.current].sort()).toEqual(['boar', 'rat', 'tiger']);
  });
});
