/**
 * 画面の切り替わりでページの先頭に戻すフック
 */
import { useLayoutEffect } from 'react';

/**
 * viewKey が変わるたびに、ページのスクロールを先頭に戻す。
 * 前の画面で下まで送った位置が残ると、次の画面の見出しが上に切れて始まるため。
 */
export function useScrollToTop(viewKey: string): void {
  useLayoutEffect(() => {
    window.scrollTo(0, 0);
  }, [viewKey]);
}
