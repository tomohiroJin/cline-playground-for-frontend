/**
 * 盤のすぐ上の知らせ。見立てが開くまでの残りと、開いたことを出す。
 * 見立ての欄は盤の下にあり、スマホの大きな盤では画面の外になる。押すと、その欄へ移れる。
 * 場所は先に取ってあるので、中身が変わっても盤は動かない。
 */
import React from 'react';
import styled, { keyframes } from 'styled-components';
import { fitWideText } from './text-width';
import { COLORS } from './theme';

type MitateNoticeProps = {
  /** 見立てが開くまでに、あと塗るマスの数。0 なら開いている */
  readonly remaining: number;
  /** 見立てに正解したあとは true（知らせることが無い） */
  readonly closed: boolean;
  /** 見立ての欄へ移る */
  readonly onGo: () => void;
};

/** 知らせの高さ。すぐ下の盤が、スマホの1画面からはみ出さない範囲で、押しやすい大きさにする */
export const NOTICE_HEIGHT_PX = 40;

const Slot = styled.div`
  display: flex;
  flex: none;
  align-items: center;
  justify-content: center;
  width: ${fitWideText(7, 8)};
  height: ${NOTICE_HEIGHT_PX}px;
  font-size: 0.875rem;
`;

const Waiting = styled.p`
  margin: 0;
  line-height: 1.4;
`;

const appear = keyframes`
  0%, 60% { box-shadow: 0 0 0 5px ${COLORS.shu}; }
  30%, 100% { box-shadow: 0 0 0 0 ${COLORS.shu}; }
`;

const GoButton = styled.button`
  width: 100%;
  height: 100%;
  padding: 0;
  border: 2px solid ${COLORS.shu};
  border-radius: 4px;
  background: ${COLORS.kinari};
  color: ${COLORS.shikkoku};
  font-size: inherit;
  font-weight: bold;
  white-space: nowrap;
  cursor: pointer;
  touch-action: manipulation;
  animation: ${appear} 1.2s ease-out;

  &:focus-visible {
    outline: 3px solid ${COLORS.shu};
    outline-offset: 2px;
  }

  @media (prefers-reduced-motion: reduce) {
    animation: none;
  }
`;

const MitateNotice: React.FC<MitateNoticeProps> = ({ remaining, closed, onGo }) => {
  const waiting = remaining > 0;
  return (
    <Slot>
      {!closed && waiting && (
        <Waiting>
          見立てまで
          <br />
          あと{remaining}マス
        </Waiting>
      )}
      {!closed && !waiting && (
        <GoButton type="button" onClick={onGo}>
          見立てが開いた
        </GoButton>
      )}
    </Slot>
  );
};

export default MitateNotice;
