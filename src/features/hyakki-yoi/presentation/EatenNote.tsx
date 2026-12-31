/**
 * 虫に喰われた控え。写す前は前半だけが読め、続きのところは穴だけが並ぶ。
 * 塗りが50%を超えると、行か列がそろうたびに、続きの字が1つずつ浮かび上がる（riddle.ts）。写し終えると、すべて読める。
 * 1字も読めないうちの穴の並びは、どの控えでも同じ（続きの長さや正体の手がかりにしない）。
 * 写している途中は、紙の幅と高さを決めておき、字が現れても盤を動かさない。
 */
import React, { useState } from 'react';
import styled, { keyframes } from 'styled-components';
import type { RiddleSlot } from '../domain/riddle';
import { COLORS } from './theme';

type EatenNoteProps = {
  readonly hint: string;
  /** 控えの続き。写し終えたときだけ渡す */
  readonly riddle?: string | undefined;
  /** 写している途中の、続きの1字ずつ。1字も読めなければ、渡さないのと同じ */
  readonly slots?: ReadonlyArray<RiddleSlot> | undefined;
};

const Paper = styled.p`
  display: inline-flex;
  align-items: center;
  gap: 0.5em;
  max-width: 100%;
  margin: 0;
  padding: 2px 12px;
  background: ${COLORS.washi};
  color: ${COLORS.shikkoku};
  font-size: 1.125rem;

  /* 続きが読めたら、前半の下に並べる */
  &[data-whole='true'] {
    flex-direction: column;
    align-items: flex-start;
    gap: 0;
    text-align: left;
  }

  /* 写している途中。いちばん長い控えと続きが1行に収まる幅を、どの控えでも同じように取る */
  &[data-whole='false'] {
    box-sizing: border-box;
    justify-content: center;
    width: 366px;
    height: 32px;
    white-space: nowrap;
  }
`;

// 喰われたところ。紙に開いた穴から、漆黒の地がのぞく
const Holes = styled.span`
  flex: none;
  width: 4.5em;
  height: 1.3em;
  background:
    radial-gradient(ellipse 0.55em 0.42em at 0.7em 0.55em, ${COLORS.shikkoku} 96%, transparent),
    radial-gradient(ellipse 0.3em 0.24em at 1.45em 0.95em, ${COLORS.shikkoku} 94%, transparent),
    radial-gradient(ellipse 0.62em 0.36em at 2.3em 0.5em, ${COLORS.shikkoku} 96%, transparent),
    radial-gradient(ellipse 0.24em 0.3em at 3.1em 0.85em, ${COLORS.shikkoku} 94%, transparent),
    radial-gradient(ellipse 0.42em 0.5em at 3.85em 0.6em, ${COLORS.shikkoku} 96%, transparent);
`;

const Slots = styled.span`
  display: inline-flex;
  font-size: 1rem;
`;

const surface = keyframes`
  from { background-color: ${COLORS.shikkoku}; color: ${COLORS.washiLit}; }
  40% { background-color: ${COLORS.shuInk}; color: ${COLORS.washiLit}; }
  to { background-color: transparent; color: ${COLORS.shikkoku}; }
`;

// 続きの1字ぶんの場所。読めない字は、1つの穴にする。読めた字は、穴が明けるように浮かび上がる
const Slot = styled.span`
  width: 1.05em;
  text-align: center;

  &[data-fresh='true'] {
    animation: ${surface} 0.9s ease-out;
  }

  &[data-readable='false'] {
    background: radial-gradient(ellipse 0.4em 0.46em at center, ${COLORS.shikkoku} 94%, transparent);
  }

  @media (prefers-reduced-motion: reduce) {
    &[data-fresh='true'] {
      animation: none;
    }
  }
`;

const describe = (hint: string, riddle: string | undefined, slots: ReadonlyArray<RiddleSlot>): string => {
  if (riddle !== undefined) return `控え「${hint}」「${riddle}」`;
  if (slots.length === 0) return `控え「${hint}」（続きは虫に喰われている）`;
  const text = slots.map(({ char, readable }) => (readable ? char : '○')).join('');
  return slots.every(({ readable }) => readable) ? `控え「${hint}」「${text}」` : `控え「${hint}」「${text}」（○は虫に喰われている）`;
};

const EatenNote: React.FC<EatenNoteProps> = ({ hint, riddle, slots = [] }) => {
  // 開いたときにもう読めていた字は、動かさない
  const [known] = useState(slots);
  const shown = slots.some(({ readable }) => readable) ? slots : [];
  const renderRest = () => {
    if (riddle !== undefined) return <span>{riddle}</span>;
    if (shown.length === 0) return <Holes aria-hidden="true" />;
    return (
      <Slots>
        {shown.map(({ char, readable }, index) => (
          <Slot key={`${index}-${readable}`} data-readable={readable} data-fresh={readable && known[index]?.readable !== true}>
            {readable ? char : ''}
          </Slot>
        ))}
      </Slots>
    );
  };
  return (
    <Paper role="note" aria-label={describe(hint, riddle, shown)} data-whole={riddle !== undefined}>
      <span>{hint}</span>
      {renderRest()}
    </Paper>
  );
};

export default EatenNote;
