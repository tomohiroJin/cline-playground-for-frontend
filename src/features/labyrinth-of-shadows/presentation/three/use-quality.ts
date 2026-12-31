import { useMemo, useState } from 'react';
import { hasGpu } from './graphics-support';
import { createQualityGovernor, QUALITY_LEVELS, readFixedQuality, type QualityLevel } from './quality';

/** 前に下げた段階。画面が替わっても引き継ぎ、遅い端末で毎回やり直さない */
let remembered: QualityLevel | undefined;

/** 始めの段階。GPU の無い環境では、重い段階を試さずに軽くする */
const chooseInitialLevel = (): QualityLevel => (remembered ??= hasGpu() ? 'high' : 'low');

/** 画質。URL で決めてあればそれを使い、無ければ描画の速さに合わせて下げていく */
export const useQuality = () => {
  const fixed = useMemo(() => readFixedQuality(window.location.search), []);
  const governor = useMemo(() => createQualityGovernor(chooseInitialLevel()), []);
  const [level, setLevel] = useState(fixed ?? governor.level());
  const reportFrame = (frameMs: number) => {
    if (fixed) return;
    const next = governor.sample(frameMs);
    remembered = next;
    setLevel(next);
  };
  return { quality: QUALITY_LEVELS[level], reportFrame };
};
