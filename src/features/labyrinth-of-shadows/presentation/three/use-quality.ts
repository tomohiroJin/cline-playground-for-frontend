import { useMemo, useState } from 'react';
import { createQualityGovernor, QUALITY_LEVELS, readFixedQuality, type QualityLevel } from './quality';

/** 前に下げた段階。画面が替わっても引き継ぎ、遅い端末で毎回やり直さない */
let remembered: QualityLevel = 'high';

/** 画質。URL で決めてあればそれを使い、無ければ描画の速さに合わせて下げていく */
export const useQuality = () => {
  const fixed = useMemo(() => readFixedQuality(window.location.search), []);
  const governor = useMemo(() => createQualityGovernor(remembered), []);
  const [level, setLevel] = useState(fixed ?? governor.level());
  const reportFrame = (frameMs: number) => {
    if (fixed) return;
    remembered = governor.sample(frameMs);
    setLevel(remembered);
  };
  return { quality: QUALITY_LEVELS[level], reportFrame };
};
