/**
 * 結末（3場面、縦書き）。12体がそろうと出す。飛ばせて、絵巻の赤い円から読み返せる。
 * 赤い円は、朝日とも守りの火とも決めない（design.md「進行と演出」）。
 * 最後の場面で、次に写す者への控えをひとつ選ぶ。読み返せば選び直せる。
 */
import React from 'react';
import styled, { keyframes } from 'styled-components';
import { ENDING_SCENES, OWN_NOTE_AFTER_TEXT, OWN_NOTES } from '../domain/stories';
import type { OwnNoteId } from '../domain/stories';
import StoryScreen from './StoryScreen';
import { COLORS, CONTROL_SIZE_PX } from './theme';

type EndingScreenProps = {
  readonly ownNote: OwnNoteId | undefined;
  readonly onChooseNote: (id: OwnNoteId) => void;
  readonly onClose: () => void;
};

const rise = keyframes`
  from { opacity: 0; transform: translateY(32px); }
  to { opacity: 1; transform: translateY(0); }
`;

// 巻末に置く赤い円。動きを減らす設定では、昇らせずに最初から置く
const Sun = styled.div`
  flex: none;
  width: 72px;
  height: 72px;
  border-radius: 50%;
  background: ${COLORS.shu};
  animation: ${rise} 2.4s ease-out both;

  @media (prefers-reduced-motion: reduce) {
    animation: none;
  }
`;

const Choices = styled.div`
  display: flex;
  flex: none;
  flex-direction: row-reverse;
  gap: 6px;
`;

// 控えの紙片。選んだものは朱の枠と太字で示す
const NoteButton = styled.button`
  min-width: ${CONTROL_SIZE_PX - 2}px;
  height: 14.5em;
  padding: 10px 0;
  border: 2px solid ${COLORS.washi};
  border-radius: 0;
  background: ${COLORS.washi};
  color: ${COLORS.shikkoku};
  font-size: 1rem;
  letter-spacing: 0.08em;
  cursor: pointer;
  touch-action: manipulation;

  span {
    display: inline-block;
    writing-mode: vertical-rl;
  }

  &[aria-pressed='true'] {
    border-color: ${COLORS.shu};
    box-shadow: inset 0 0 0 2px ${COLORS.shu};
    font-weight: bold;
  }

  &:focus-visible {
    outline: 3px solid ${COLORS.shu};
    outline-offset: 2px;
  }
`;

// 選んだ後の一行。選んだときに紙片が動かないよう、場所を先に取っておく
const AfterText = styled.p`
  flex: none;
  width: 3.8em;
  height: 100%;
  margin: 0;
  font-size: 0.9375rem;
  line-height: 1.9;
  text-align: left;
  writing-mode: vertical-rl;
`;

const EndingScreen: React.FC<EndingScreenProps> = ({ ownNote, onChooseNote, onClose }) => {
  const renderNotes = () => (
    <>
      <Choices role="group" aria-label="残す控え">
        {OWN_NOTES.map(({ id, text }) => (
          <NoteButton key={id} type="button" aria-pressed={ownNote === id} onClick={() => onChooseNote(id)}>
            <span>{text}</span>
          </NoteButton>
        ))}
      </Choices>
      <AfterText aria-live="polite">{ownNote === undefined ? '' : OWN_NOTE_AFTER_TEXT}</AfterText>
    </>
  );

  const renderBeside = (sceneIndex: number) => {
    if (sceneIndex === 0) return <Sun role="img" aria-label="巻末の赤い円" />;
    return sceneIndex === ENDING_SCENES.length - 1 ? renderNotes() : undefined;
  };

  return (
    <StoryScreen
      label="結末"
      scenes={ENDING_SCENES}
      closeLabel="絵巻へ戻る"
      onClose={onClose}
      vertical
      renderBeside={renderBeside}
    />
  );
};

export default EndingScreen;
