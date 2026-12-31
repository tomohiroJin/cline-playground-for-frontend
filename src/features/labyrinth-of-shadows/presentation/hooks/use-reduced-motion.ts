import { useMemo } from 'react';

/** 動きを減らす設定か。matchMedia が無い環境（テストなど）では false */
export const usePrefersReducedMotion = (): boolean =>
  useMemo(
    () =>
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches,
    []
  );
