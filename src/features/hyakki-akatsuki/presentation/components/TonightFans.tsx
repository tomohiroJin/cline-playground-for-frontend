/**
 * 今夜の見覚えを示す、十二の小さな扇。初めはどれも白く、見覚えた手で、その扇に絵が入る。
 * 並びは屏風と同じ（名簿の順に、右端が一番目）。高さは親が決める。
 */
import React from 'react';
import styled, { css, keyframes } from 'styled-components';
import { YOKAI_IDS } from '../../domain/yokai';
import type { YokaiId } from '../../domain/yokai';
import { COLORS } from '../colors';
import { FAN_INK_DELAY_MS } from '../timing';
import { YOKAI_FUDA } from '../yokai-fuda';
import { Fan } from './Fan';

const inkIn = keyframes`
  from { opacity: 0; }
  to { opacity: 1; }
`;

const Strip = styled.ul`
  display: flex;
  flex: 1;
  flex-direction: row-reverse;
  gap: 2px;
  min-width: 0;
  height: 100%;
  margin: 0;
  padding: 0;
  list-style: none;
`;

// 覚えた扇は、上下に金具の帯を付ける（色だけにしない）
const Slot = styled.li<{ $isSeen: boolean; $isNew: boolean; $opensLeft: boolean }>`
  flex: 1;
  min-width: 0;
  margin-left: ${({ $opensLeft }) => ($opensLeft ? '6px' : 0)};
  box-sizing: border-box;
  border: solid ${({ $isSeen }) => ($isSeen ? COLORS.oudo : COLORS.sumi)};
  border-width: ${({ $isSeen }) => ($isSeen ? '3px 1px' : '1px')};

  img {
    filter: brightness(1.3);
    ${({ $isNew }) =>
      $isNew &&
      css`
        animation: ${inkIn} 250ms ease-in ${FAN_INK_DELAY_MS}ms 1 backwards;
      `}

    @media (prefers-reduced-motion: reduce) {
      animation: none;
    }
  }
`;

// 絵の下に重ねずに、読み上げにだけ札の字を渡す
const ReadOnly = styled.span`
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip-path: inset(50%);
  white-space: nowrap;
`;

type TonightFansProps = {
  /** 今夜見覚えた妖怪 */
  readonly memorized: ReadonlyArray<YokaiId>;
  /** 直前の手で見覚えた妖怪 */
  readonly added: ReadonlyArray<YokaiId>;
};

export const TonightFans: React.FC<TonightFansProps> = ({ memorized, added }) => (
  <Strip aria-label="見覚えた妖怪">
    {YOKAI_IDS.map((yokai, index) => {
      const isSeen = memorized.includes(yokai);
      return (
        <Slot
          key={yokai}
          // 白い扇は、読み上げの数に入れない
          aria-hidden={isSeen ? undefined : 'true'}
          data-memorized={isSeen ? yokai : undefined}
          data-tonight-fan={isSeen ? 'ink' : 'white'}
          $isSeen={isSeen}
          $isNew={added.includes(yokai)}
          $opensLeft={index === YOKAI_IDS.length / 2 - 1}
        >
          <Fan yokai={yokai} isSeen={isSeen} />
          {isSeen && <ReadOnly>{YOKAI_FUDA[yokai]}</ReadOnly>}
        </Slot>
      );
    })}
  </Strip>
);
