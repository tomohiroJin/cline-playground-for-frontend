import { useMemo, useState } from 'react';
import { createQualityGovernor, QUALITY_LEVELS, readFixedQuality } from './quality';

/** 画質。URL で決めてあればそれを使い、無ければ描画の速さに合わせて下げていく */
export const useQuality = () => {
  const fixed = useMemo(() => readFixedQuality(window.location.search), []);
  const governor = useMemo(() => createQualityGovernor(), []);
  const [level, setLevel] = useState(fixed ?? governor.level());
  const reportFrame = (frameMs: number) => { if (!fixed) setLevel(governor.sample(frameMs)); };
  return { quality: QUALITY_LEVELS[level], reportFrame };
};
