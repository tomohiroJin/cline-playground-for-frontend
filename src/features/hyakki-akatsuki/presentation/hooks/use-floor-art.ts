/**
 * 盤の地の絵を先に読み込み、絵がそろった刻を返す。
 * 読み込むまでと、読み込めないときは、絵の無い盤面のまま遊べる（操作は待たせない）。
 */
import { useEffect, useState } from 'react';
import { HOUR_IDS } from '../../domain/rules';
import type { HourId } from '../../domain/rules';
import { FLOOR_SOURCES } from '../floor-art';

const loadImage = (src: string): Promise<void> =>
  new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve();
    image.onerror = () => reject(new Error(src));
    image.src = src;
  });

export const useFloorArt = (): ReadonlySet<HourId> => {
  const [ready, setReady] = useState<ReadonlySet<HourId>>(new Set());
  useEffect(() => {
    const life = { isOver: false };
    HOUR_IDS.forEach((hour) => {
      Promise.all(FLOOR_SOURCES[hour].map(loadImage)).then(
        () => {
          if (!life.isOver) setReady((current) => new Set([...current, hour]));
        },
        () => undefined
      );
    });
    return () => {
      life.isOver = true;
    };
  }, []);
  return ready;
};
