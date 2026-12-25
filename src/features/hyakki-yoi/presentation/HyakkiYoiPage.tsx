/**
 * 百鬼うつし・宵 ― 絵巻を写す
 * 収録した問題を順に解く。前の問題を解くと次が開き、完成したら名前を表示する。
 */
import React, { useState } from 'react';
import styled from 'styled-components';
import type { PlacedMark } from '../domain/board';
import { findContradictions, NO_CONTRADICTIONS } from '../domain/contradictions';
import type { Contradictions } from '../domain/contradictions';
import { PUZZLES } from '../domain/puzzles';
import {
  createSession,
  getCurrentBoard,
  isPuzzleSolved,
  isPuzzleUnlocked,
  markCurrentCell,
  selectPuzzle,
} from '../domain/session';
import type { Session } from '../domain/session';
import { manifest } from '../manifest';
import ModeSwitch from './ModeSwitch';
import NonogramBoard from './NonogramBoard';
import PuzzleTabs from './PuzzleTabs';
import { COLORS, CONTROL_SIZE_PX } from './theme';

const Screen = styled.div`
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 12px;
  min-height: 100vh;
  padding: 56px 8px 24px;
  background: ${COLORS.shikkoku};
  color: ${COLORS.kinari};
  text-align: center;
`;

const Title = styled.h1`
  margin: 0;
  font-size: 1.25rem;
`;

// 完成の前後で盤面が動かないよう、表示の高さを先に確保する
const Result = styled.div`
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
  min-height: ${CONTROL_SIZE_PX + 48}px;
`;

const Completion = styled.p`
  min-height: 1.5em;
  margin: 0;
  color: ${COLORS.shu};
  font-size: 1.5rem;
  font-weight: bold;
`;

const Controls = styled.div`
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 8px 16px;
`;

const CheckButton = styled.button`
  min-height: ${CONTROL_SIZE_PX}px;
  padding: 0 16px;
  border: 2px solid ${COLORS.kinari};
  border-radius: 4px;
  background: ${COLORS.shikkoku};
  color: ${COLORS.kinari};
  font-size: 1rem;
  cursor: pointer;
  touch-action: manipulation;
`;

const CheckResult = styled.p`
  min-height: 1.5em;
  margin: 0;
  font-size: 0.875rem;
`;

/** 「矛盾を見る」の結果。checked が false の間は、何も表示しない */
type Check = {
  readonly checked: boolean;
  readonly contradictions: Contradictions;
};

const NOT_CHECKED: Check = { checked: false, contradictions: NO_CONTRADICTIONS };

const describeCheck = ({ checked, contradictions }: Check): string => {
  const count = contradictions.rows.length + contradictions.cols.length;
  if (!checked) return '';
  return count === 0 ? '数字と矛盾する行・列はありません' : `数字と矛盾する行・列が ${count} 本あります`;
};

const NextButton = styled.button`
  min-height: ${CONTROL_SIZE_PX}px;
  padding: 0 24px;
  border: 2px solid ${COLORS.kinari};
  border-radius: 4px;
  background: ${COLORS.kinari};
  color: ${COLORS.shikkoku};
  font-size: 1rem;
  font-weight: bold;
  cursor: pointer;
`;

const HyakkiYoiPage: React.FC = () => {
  const [session, setSession] = useState<Session>(() => createSession(PUZZLES));
  const [mode, setMode] = useState<PlacedMark>('filled');
  // 矛盾の表示は、押した時点の盤面のもの。印を置くか問題を移ると消す
  const [check, setCheck] = useState<Check>(NOT_CHECKED);

  const { currentIndex } = session;
  const puzzle = session.puzzles[currentIndex];
  const solved = isPuzzleSolved(session, currentIndex);
  const hasNext = currentIndex + 1 < session.puzzles.length;

  const mark = (row: number, col: number, placed: PlacedMark) => {
    setCheck(NOT_CHECKED);
    setSession((current) => markCurrentCell(current, row, col, placed));
  };
  const select = (index: number) => {
    setCheck(NOT_CHECKED);
    setSession((current) => selectPuzzle(current, index));
  };
  const checkContradictions = () => {
    if (puzzle === undefined) return;
    setCheck({ checked: true, contradictions: findContradictions(getCurrentBoard(session), puzzle.clues) });
  };

  return (
    <Screen>
      <Title>{manifest.title}</Title>
      <PuzzleTabs
        tabs={session.puzzles.map((_, index) => ({
          solved: isPuzzleSolved(session, index),
          unlocked: isPuzzleUnlocked(session, index),
        }))}
        currentIndex={currentIndex}
        onSelect={select}
      />
      <Controls>
        <ModeSwitch mode={mode} onChange={setMode} />
        <CheckButton type="button" onClick={checkContradictions}>
          矛盾を見る
        </CheckButton>
      </Controls>
      <CheckResult aria-live="polite">{describeCheck(check)}</CheckResult>
      {puzzle !== undefined && (
        <NonogramBoard
          clues={puzzle.clues}
          board={getCurrentBoard(session)}
          contradictions={check.contradictions}
          locked={solved}
          onPaint={(row, col) => mark(row, col, mode)}
          onCross={(row, col) => mark(row, col, 'crossed')}
        />
      )}
      <Result>
        <Completion role="status">{solved && puzzle !== undefined ? `完成 ― ${puzzle.name}` : ''}</Completion>
        {solved && hasNext && (
          <NextButton type="button" onClick={() => select(currentIndex + 1)}>
            次の問題へ
          </NextButton>
        )}
      </Result>
    </Screen>
  );
};

export default HyakkiYoiPage;
