/**
 * 虫に喰われた控え。写す前は前半だけが読め、続きのところは穴だけが並ぶ。写し終えると続きが読める。
 * 穴の並びは、どの控えでも同じ（続きの長さや正体の手がかりにしない）。
 */
import React from 'react';
import styled from 'styled-components';
import { COLORS } from './theme';

type EatenNoteProps = {
  readonly hint: string;
  /** 控えの続き。写し終えたときだけ渡す */
  readonly riddle?: string | undefined;
};

const Paper = styled.p`
  display: inline-flex;
  align-items: center;
  gap: 0.6em;
  max-width: 100%;
  margin: 0;
  padding: 4px 14px;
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

const EatenNote: React.FC<EatenNoteProps> = ({ hint, riddle }) => (
  <Paper
    role="note"
    aria-label={riddle === undefined ? `控え「${hint}」（続きは虫に喰われている）` : `控え「${hint}」「${riddle}」`}
    data-whole={riddle !== undefined}
  >
    <span>{hint}</span>
    {riddle === undefined ? <Holes aria-hidden="true" /> : <span>{riddle}</span>}
  </Paper>
);

export default EatenNote;
