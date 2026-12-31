/**
 * 見立ての結果の印。当てたら朱印、外したら墨のしずく。文字を読まなくても、どちらか分かるようにする。
 * 飾りなので読み上げない。結果は、そばの文が伝える。
 */
import React from 'react';
import styled, { keyframes } from 'styled-components';
import type { GuessOutcome } from './game-reducer';
import { COLORS } from './theme';

type InkMarkProps = {
  readonly outcome: GuessOutcome;
  /** 朱印に彫る漢字一文字 */
  readonly card: string;
  /** 一辺（CSS px） */
  readonly size: number;
};

// 彫りの字は紙の色で抜き、内側にもう1本の枠を入れて、落款に見せる
const Stamp = styled.span<{ readonly $size: number }>`
  display: inline-flex;
  flex: none;
  align-items: center;
  justify-content: center;
  box-sizing: border-box;
  width: ${({ $size }) => $size}px;
  height: ${({ $size }) => $size}px;
  border-radius: ${({ $size }) => $size * 0.12}px;
  background: ${COLORS.shuInk};
  box-shadow: inset 0 0 0 ${({ $size }) => $size * 0.06}px ${COLORS.shuInk}, inset 0 0 0 ${({ $size }) => $size * 0.1}px ${COLORS.washiLit};
  color: ${COLORS.washiLit};
  font-size: ${({ $size }) => $size * 0.6}px;
  font-weight: bold;
  line-height: 1;
  transform: rotate(-5deg);
`;

const Blot = styled.svg`
  display: block;
  flex: none;
  fill: ${COLORS.shikkoku};
`;

export const InkMark: React.FC<InkMarkProps> = ({ outcome, card, size }) =>
  outcome === 'hit' ? (
    <Stamp $size={size} data-mark-of="hit" aria-hidden="true">
      {card}
    </Stamp>
  ) : (
    <Blot width={size} height={size} viewBox="0 0 100 100" data-mark-of="miss" aria-hidden="true">
      <path d="M50 14c9 0 12 9 21 11s17 3 18 13-5 13-3 22 1 17-9 20-13-2-21 4-15 7-22 0-8-9-17-11-11-10-7-19-3-13 1-22 13-6 21-9 9-9 18-9z" />
      <circle cx="93" cy="17" r="5" />
      <circle cx="9" cy="25" r="3.5" />
      <circle cx="88" cy="92" r="4" />
      <circle cx="14" cy="91" r="6" />
    </Blot>
  );

/** 盤の上に出しておく時間 */
const SHOWN_MS = 1500;

const press = keyframes`
  0% { opacity: 0; transform: scale(1.9); }
  14% { opacity: 1; transform: scale(0.94); }
  22%, 72% { opacity: 1; transform: scale(1); }
  100% { opacity: 0; transform: scale(1); }
`;

const drop = keyframes`
  0% { opacity: 0; transform: translateY(-110px) scale(0.25, 0.45); }
  8% { opacity: 1; }
  20% { transform: translateY(0) scale(0.35, 0.3); }
  30%, 72% { opacity: 1; transform: translateY(0) scale(1); }
  100% { opacity: 0; transform: translateY(0) scale(1); }
`;

const fade = keyframes`
  0%, 72% { opacity: 1; }
  100% { opacity: 0; }
`;

// 盤に重ねるだけで、場所は取らず、下のマスも押せるままにする
const Overlay = styled.div`
  position: absolute;
  inset: 0;
  z-index: 1;
  display: flex;
  align-items: center;
  justify-content: center;
  pointer-events: none;

  > span {
    animation: ${press} ${SHOWN_MS}ms ease-out both;
  }

  &[data-outcome='miss'] > span {
    animation-name: ${drop};
  }

  @media (prefers-reduced-motion: reduce) {
    > span,
    &[data-outcome='miss'] > span {
      animation-name: ${fade};
    }
  }
`;

/** 見立てた瞬間に、盤のまん中へ大きく出し、少しして消える。残るほうの印は、盤の上の知らせに出す */
export const BoardMark: React.FC<Omit<InkMarkProps, 'size'>> = ({ outcome, card }) => (
  <Overlay data-testid="board-mark" data-outcome={outcome}>
    <span>
      <InkMark outcome={outcome} card={card} size={132} />
    </span>
  </Overlay>
);
