/**
 * 見立て。少し塗って見立てが開いたら、名簿の12体から1つ選べる。外してもそのまま続けられる。
 */
import React, { useState } from 'react';
import styled from 'styled-components';
import type { Yokai } from '../domain/roster';
import { SEAL_LABELS, SEAL_THRESHOLDS } from '../domain/seal';
import type { Seal } from '../domain/seal';
import { MISS_TEXT } from '../domain/texts';
import type { GuessOutcome } from './game-reducer';
import { fitWideText } from './text-width';
import { COLORS, COMPACT_MAX_WIDTH_PX, CONTROL_SIZE_PX } from './theme';

type MitatePanelProps = {
  /** 盤の上の知らせから、この欄へ移るときの行き先 */
  readonly panelRef?: React.Ref<HTMLDivElement>;
  readonly roster: ReadonlyArray<Yokai>;
  /** 見立てに正解したか、写し終えたあとは true（もう見立てられない） */
  readonly closed: boolean;
  /** 見立てが開くまでに、あと塗るマスの数。0 なら開いている */
  readonly remaining: number;
  readonly lastGuess: GuessOutcome | undefined;
  /** いま当てたときの朱印の目安 */
  readonly forecast: Seal;
  /** この問題の見立てを、一度でも外したか */
  readonly missed: boolean;
  readonly onGuess: (yokaiId: string) => void;
};

const OUTCOME_TEXT: Readonly<Record<GuessOutcome, string>> = {
  hit: '見立てどおり',
  miss: MISS_TEXT,
};

const toPercent = (ratio: number): string => `${Math.round(ratio * 100)}%`;

const FORECAST_RANGES: Readonly<Record<Seal, string>> = {
  kinshu: `塗りが${toPercent(SEAL_THRESHOLDS.shu)}に届くまで`,
  shu: `塗りが${toPercent(SEAL_THRESHOLDS.sumi)}に届くまで`,
  sumi: `塗りが${toPercent(SEAL_THRESHOLDS.sumi)}以上`,
};

const describeForecast = (forecast: Seal, missed: boolean): string =>
  missed
    ? `一度外したので、この絵の朱印は${SEAL_LABELS.sumi}になる`
    : `いま当てれば${SEAL_LABELS[forecast]}（${FORECAST_RANGES[forecast]}）`;

const Panel = styled.div`
  scroll-margin: 12px;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: center;
  gap: 8px;
`;

// 見出し。幅を先に決めておく（書体が届いても、右に並ぶ選択欄とボタンが動かないように）
const ChoicesLabel = styled.label`
  display: inline-block;
  min-width: ${fitWideText(3, 0, 0)};
`;

const Choices = styled.select`
  width: ${fitWideText(7, 8)};
  min-height: ${CONTROL_SIZE_PX}px;
  padding: 0 8px;
  border: 2px solid ${COLORS.kinari};
  border-radius: 4px;
  background: ${COLORS.shikkoku};
  color: ${COLORS.kinari};
  font-size: 1rem;
`;

const GuessButton = styled.button`
  min-width: ${fitWideText(4, 16)};
  min-height: ${CONTROL_SIZE_PX}px;
  padding: 0 16px;
  border: 2px solid ${COLORS.kinari};
  border-radius: 4px;
  background: ${COLORS.shikkoku};
  color: ${COLORS.kinari};
  font-size: 1rem;
  cursor: pointer;
  touch-action: manipulation;

  &:disabled {
    border-style: dashed;
    opacity: 0.6;
    cursor: default;
  }
`;

// 朱印の目安か、見立ての結果。幅の狭い画面では、外したときの一言が2行になるので、その分を先に空けておく
const Note = styled.p`
  flex-basis: 100%;
  min-height: 1.5em;
  margin: 0;
  font-size: 0.875rem;

  @media (max-width: ${COMPACT_MAX_WIDTH_PX}px) {
    min-height: 3em;
  }
`;

const MitatePanel: React.FC<MitatePanelProps> = ({
  panelRef,
  roster,
  closed,
  remaining,
  lastGuess,
  forecast,
  missed,
  onGuess,
}) => {
  const [selectedId, setSelectedId] = useState('');
  const waiting = remaining > 0;
  const disabled = closed || waiting;
  // 開くまでは残りのマスの数を、見立てた直後は結果を、まだ見立てられるあいだは朱印の目安を出す
  const forecastNote = closed ? '' : describeForecast(forecast, missed);
  const openNote = lastGuess === undefined ? forecastNote : OUTCOME_TEXT[lastGuess];
  const note = waiting ? `あと${remaining}マス塗ると、見立てられる` : openNote;

  return (
    <Panel ref={panelRef}>
      <ChoicesLabel htmlFor="hyakki-yoi-mitate">見立て</ChoicesLabel>
      <Choices
        id="hyakki-yoi-mitate"
        value={selectedId}
        disabled={disabled}
        onChange={(event) => setSelectedId(event.target.value)}
      >
        <option value="">（選ぶ）</option>
        {roster.map((yokai) => (
          <option key={yokai.id} value={yokai.id}>
            {yokai.name}
          </option>
        ))}
      </Choices>
      <GuessButton type="button" disabled={disabled || selectedId === ''} onClick={() => onGuess(selectedId)}>
        見立てる
      </GuessButton>
      {/* 残りの数は1マスごとに変わるので読み上げず、開いたところから読み上げる */}
      <Note aria-live={waiting ? 'off' : 'polite'}>{note}</Note>
    </Panel>
  );
};

export default MitatePanel;
