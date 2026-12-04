/**
 * 絵の部品のテスト用の補助（テストからだけ使う）
 */

/** 自分→祖先の順で最初に見つかった属性の値。見つからなければ undefined */
export const inheritedAttr = (el: Element, name: string): string | undefined => {
  let current: Element | null = el;
  while (current) {
    const value = current.getAttribute(name);
    if (value !== null) return value;
    current = current.parentElement;
  }
  return undefined;
};

/** 線を引く SVG の要素 */
export const DRAWN_SELECTOR = 'path,rect,circle,ellipse,polygon,polyline,line';

/**
 * 360px の台座は約20px なので、100 の viewBox で 5 以上＝約1px 以上
 */
export const MIN_STROKE = 5;
