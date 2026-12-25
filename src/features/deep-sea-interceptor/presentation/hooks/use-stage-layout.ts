import { useEffect, useMemo, useState } from 'react';
import { calculateStageLayout } from '../stage-layout';
import type { StageLayout } from '../stage-layout';

const readViewport = () => ({ width: window.innerWidth, height: window.innerHeight });

/** 今の画面の大きさに合わせた舞台の配置を返す */
export function useStageLayout(): StageLayout {
  const [viewport, setViewport] = useState(readViewport);

  useEffect(() => {
    const update = () => setViewport(readViewport());
    window.addEventListener('resize', update);
    return () => window.removeEventListener('resize', update);
  }, []);

  return useMemo(() => calculateStageLayout(viewport.width, viewport.height), [viewport]);
}
