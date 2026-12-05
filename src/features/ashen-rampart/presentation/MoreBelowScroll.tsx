/**
 * 灰燼の城壁 - 欄の中だけのスクロールと「続きがあります」（反復7 画面の寸法・設計書 §3.2）
 *
 * 情報の列が高さに収まらないときは、敵の一覧の欄だけ列の中でスクロールする（ユーザー決定 (ア)）。
 * 本人の不満の中心は「下にあるものに気付かない」だったので、スクロールバーの有無だけに頼らず
 * 欄の外（すぐ下）に「続きがあります」を出す。行の高さは常に予約し、visibility で出し入れする
 * （出し入れで欄の高さが揺れない）。
 */
import React, { useCallback, useEffect, useRef, useState } from 'react';
import styled from 'styled-components';
import { MEDIA_SIDE_BY_SIDE, MORE_BELOW_LINE_PX } from './layout-constants';
import { COLORS } from './theme';

export const MORE_BELOW_TEXT = '続きがあります（下へ）';
/** 最後までスクロールしたかの判定の許容（小数の丸めで 1px 残ることがある） */
const BOTTOM_TOLERANCE_PX = 1;

export const isMoreBelow = (el: { scrollTop: number; clientHeight: number; scrollHeight: number }): boolean =>
  el.scrollTop + el.clientHeight < el.scrollHeight - BOTTOM_TOLERANCE_PX;

/**
 * 横並びでは列の残りの高さを取り、欄の中だけ縦にスクロールする。
 * flex: 1 1 0 にするのは、1 1 auto では中身の高さが基準になり欄が伸びるため（設計書 §3.2 の検証者の実測）
 */
const ScrollBox = styled.div`
  @media ${MEDIA_SIDE_BY_SIDE} {
    flex: 1 1 0;
    min-height: 0;
    overflow-y: auto;
  }
`;

const Hint = styled.p<{ $shown: boolean }>`
  margin: 0;
  flex: none;
  height: ${MORE_BELOW_LINE_PX}px;
  line-height: ${MORE_BELOW_LINE_PX}px;
  font-size: 11px;
  color: ${COLORS.opportunity};
  visibility: ${({ $shown }) => ($shown ? 'visible' : 'hidden')};
`;

interface Props {
  children: React.ReactNode;
  scrollTestId: string;
  hintTestId: string;
}

export const MoreBelowScroll: React.FC<Props> = ({ children, scrollTestId, hintTestId }) => {
  const boxRef = useRef<HTMLDivElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  const [isShown, setIsShown] = useState(false);
  const recheck = useCallback(() => {
    const box = boxRef.current;
    if (box) setIsShown(isMoreBelow(box));
  }, []);

  useEffect(() => {
    recheck();
    if (typeof ResizeObserver === 'undefined') return undefined;
    // 欄の大きさの変化（画面の寸法）と、中身の高さの変化（敵の行の増減）の両方で判定し直す。
    // 中身は1つの包みにまとめて observe する（子を個別に observe すると、後から足された子を拾えない）
    const observer = new ResizeObserver(recheck);
    if (boxRef.current) observer.observe(boxRef.current);
    if (contentRef.current) observer.observe(contentRef.current);
    return () => observer.disconnect();
  }, [recheck]);

  return (
    <>
      <ScrollBox ref={boxRef} data-testid={scrollTestId} data-scroll-allowed="true" onScroll={recheck}>
        <div ref={contentRef}>{children}</div>
      </ScrollBox>
      <Hint data-testid={hintTestId} $shown={isShown} aria-hidden={!isShown}>
        {MORE_BELOW_TEXT}
      </Hint>
    </>
  );
};
