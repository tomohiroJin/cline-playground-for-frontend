// 撃ち落としたマスの軌跡を管理するフック

import { useCallback, useRef, useState } from 'react';
import type { CellDrop } from '../../domain/types';
import { EFFECT } from '../../domain/constants';
import { useSafeTimeout } from './use-safe-timeout';

export interface DropTrailItem extends CellDrop {
  id: number;
}

export const useDropTrails = (): { trails: DropTrailItem[]; addTrails: (drops: CellDrop[]) => void } => {
  const [trails, setTrails] = useState<DropTrailItem[]>([]);
  const counterRef = useRef(0);
  const { setSafeTimeout } = useSafeTimeout();

  const addTrails = useCallback(
    (drops: CellDrop[]) => {
      if (!drops.length) return;
      const added = drops.map(drop => ({ ...drop, id: (counterRef.current += 1) }));
      setTrails(prev => [...prev, ...added]);
      setSafeTimeout(() => setTrails(prev => prev.filter(t => !added.includes(t))), EFFECT.dropTrail.duration);
    },
    [setSafeTimeout]
  );

  return { trails, addTrails };
};
