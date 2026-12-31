/**
 * 盤のすぐ上の知らせ。見立てが開くまでの残り、開いたこと、見立ての結果（朱印か墨のしずく）を出す。
 * 見立ての札は盤の下にあり、スマホの大きな盤では画面の外になる。開いた知らせを押すと、札へ移れる。
 * 場所は先に取ってあるので、中身が変わっても盤は動かない。
 */
import React from 'react';
import styled, { keyframes } from 'styled-components';
import type { GuessOutcome } from './game-reducer';
import { InkMark } from './InkMarks';
import { fitWideText } from './text-width';
import { COLORS } from './theme';

type MitateNoticeProps = {
  /** 見立てが開くまでに、あと塗るマスの数。0 なら開いている */
  readonly remaining: number;
  /** この盤での見立ての結果。まだ見立てていなければ無い。外したあとに当てたら hit */
  readonly outcome: GuessOutcome | undefined;
  /** 朱印に彫る漢字一文字 */
  readonly card: string;
  /** 見立ての札へ移る */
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
  0%, 60% { box-shadow: 0 0 0 5px ${COLORS.shuInk}; }
  30%, 100% { box-shadow: 0 0 0 0 ${COLORS.shuInk}; }
`;

const GoButton = styled.button`
  width: 100%;
  height: 100%;
  padding: 0;
  border: 2px solid ${COLORS.shuInk};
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
    outline: 3px solid ${COLORS.shuInk};
    outline-offset: 2px;
  }

  @media (prefers-reduced-motion: reduce) {
    animation: none;
  }
`;

const MitateNotice: React.FC<MitateNoticeProps> = ({ remaining, outcome, card, onGo }) => {
  const renderContent = () => {
    if (outcome !== undefined) return <InkMark outcome={outcome} card={card} size={36} />;
    if (remaining === 0) {
      return (
        <GoButton type="button" onClick={onGo}>
          見立てが開いた
        </GoButton>
      );
    }
    return (
      <Waiting>
        見立てまで
        <br />
        あと{remaining}マス
      </Waiting>
    );
  };
  return <Slot>{renderContent()}</Slot>;
};

export default MitateNotice;
