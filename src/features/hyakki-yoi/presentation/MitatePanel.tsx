/**
 * 見立て。解いている途中でいつでも、名簿の12体から1つ選べる。外しても罰はない。
 */
import React, { useState } from 'react';
import styled from 'styled-components';
import type { Yokai } from '../domain/roster';
import { MISS_TEXT } from '../domain/texts';
import type { GuessOutcome } from './game-reducer';
import { fitWideText } from './text-width';
import { COLORS, CONTROL_SIZE_PX } from './theme';

type MitatePanelProps = {
  readonly roster: ReadonlyArray<Yokai>;
  /** 見立てに正解したか、写し終えたあとは true（もう見立てられない） */
  readonly closed: boolean;
  readonly lastGuess: GuessOutcome | undefined;
  readonly onGuess: (yokaiId: string) => void;
};

const OUTCOME_TEXT: Readonly<Record<GuessOutcome, string>> = {
  hit: '見立てどおり',
  miss: MISS_TEXT,
};

const Panel = styled.div`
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

const Outcome = styled.p`
  flex-basis: 100%;
  min-height: 1.5em;
  margin: 0;
  font-size: 0.875rem;
`;

const MitatePanel: React.FC<MitatePanelProps> = ({ roster, closed, lastGuess, onGuess }) => {
  const [selectedId, setSelectedId] = useState('');

  return (
    <Panel>
      <ChoicesLabel htmlFor="hyakki-yoi-mitate">見立て</ChoicesLabel>
      <Choices
        id="hyakki-yoi-mitate"
        value={selectedId}
        disabled={closed}
        onChange={(event) => setSelectedId(event.target.value)}
      >
        <option value="">（選ぶ）</option>
        {roster.map((yokai) => (
          <option key={yokai.id} value={yokai.id}>
            {yokai.name}
          </option>
        ))}
      </Choices>
      <GuessButton type="button" disabled={closed || selectedId === ''} onClick={() => onGuess(selectedId)}>
        見立てる
      </GuessButton>
      <Outcome aria-live="polite">{lastGuess === undefined ? '' : OUTCOME_TEXT[lastGuess]}</Outcome>
    </Panel>
  );
};

export default MitatePanel;
