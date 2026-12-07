/**
 * 灰燼の城壁 - 一覧の下端が足元の帯の下に隠れているかを測るフック
 *
 * 文書全体がスクロールする画面（デッキを組む画面）向け。スクロール・窓の大きさの変化・
 * 一覧や帯の高さの変化（帯の折り返し、エラーの行）のたびに測り直す。
 */
import { useCallback, useEffect, useState, type RefObject } from 'react';
import { isContentHiddenBelow } from './deck-footer';

export const useContentHiddenBelow = (
  contentRef: RefObject<HTMLElement | null>,
  footerRef: RefObject<HTMLElement | null>
): boolean => {
  const [isHidden, setIsHidden] = useState(false);
  const recheck = useCallback(() => {
    const content = contentRef.current;
    const footer = footerRef.current;
    if (!content || !footer) return;
    setIsHidden(isContentHiddenBelow(content.getBoundingClientRect().bottom, footer.getBoundingClientRect().top));
  }, [contentRef, footerRef]);

  useEffect(() => {
    recheck();
    window.addEventListener('scroll', recheck, { passive: true });
    window.addEventListener('resize', recheck);
    const observer = typeof ResizeObserver === 'undefined' ? undefined : new ResizeObserver(recheck);
    if (contentRef.current) observer?.observe(contentRef.current);
    if (footerRef.current) observer?.observe(footerRef.current);
    return () => {
      window.removeEventListener('scroll', recheck);
      window.removeEventListener('resize', recheck);
      observer?.disconnect();
    };
  }, [recheck, contentRef, footerRef]);

  return isHidden;
};
