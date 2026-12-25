/**
 * 百鬼うつし・宵 ― 絵巻を写す
 * 導入 → 絵巻 → 問題 の3画面。絵巻の枠から問題を開き、謎かけを手がかりに、途中でいつでも正体を見立てられる。
 * 写し終えると、名前と朱印と解説文を表示する。進行と設定は localStorage に保存し、開き直しても続きから遊べる。
 * `?dev=1&sample=15` のときだけ、開発用の 15×15 の試し盤を開く（進行もログも保存しない）。
 */
import React, { useCallback, useEffect, useReducer, useState } from 'react';
import styled from 'styled-components';
import type { PlacedMark } from '../domain/board';
import { PUZZLES } from '../domain/puzzles';
import { SOLVE_ORDER } from '../domain/solve-order';
import { ROSTER } from '../domain/roster';
import { SAMPLE_WIDE_PUZZLE } from '../domain/sample-wide-puzzle';
import { snapshotSession } from '../domain/saved-progress';
import { buildScrollFrames } from '../domain/scroll';
import { SEAL_LABELS } from '../domain/seal';
import { canRedo, canUndo, getMitate, getNextIndex, getSeal, isPuzzleSolved, judgeGuess } from '../domain/session';
import { findCommentary } from '../domain/texts';
import { appendMitateLog, readMitateLog } from '../infrastructure/play-log-storage';
import type { MitateLogEntry } from '../infrastructure/play-log-storage';
import { readProgress, writeProgress } from '../infrastructure/progress-storage';
import { manifest } from '../manifest';
import CommentaryPanel from './CommentaryPanel';
import EmakiScroll from './EmakiScroll';
import { createGameState, getVisibleBoard, reduceGame } from './game-reducer';
import type { Check, GameState } from './game-reducer';
import HistoryButtons from './HistoryButtons';
import IntroScreen from './IntroScreen';
import MitatePanel from './MitatePanel';
import ModeSwitch from './ModeSwitch';
import NonogramBoard from './NonogramBoard';
import PlayLogPanel from './PlayLogPanel';
import { COLORS, CONTROL_SIZE_PX } from './theme';

const Screen = styled.div`
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 10px;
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

const Riddle = styled.p`
  margin: 0;
  font-size: 1.125rem;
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

// 完成の前後で盤面が動かないよう、表示の高さを先に確保する
const Result = styled.div`
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
  min-height: ${CONTROL_SIZE_PX + 48}px;
`;

const Completion = styled.p`
  display: flex;
  align-items: center;
  gap: 12px;
  min-height: 1.5em;
  margin: 0;
  color: ${COLORS.shu};
  font-size: 1.5rem;
  font-weight: bold;
`;

// 落款ふうの枠。朱印の種類は色ではなく文字で伝える
const SealStamp = styled.span`
  padding: 2px 8px;
  border: 2px solid ${COLORS.shu};
  color: ${COLORS.kinari};
  font-size: 1rem;
  transform: rotate(-4deg);
`;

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

const BackButton = styled.button`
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

const ResultActions = styled.div`
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 8px;
`;

// 設定。ラベル全体を押せるようにし、当たり判定の高さを確保する
const Setting = styled.label`
  display: flex;
  align-items: center;
  gap: 8px;
  min-height: ${CONTROL_SIZE_PX}px;
  font-size: 0.875rem;
  cursor: pointer;

  input {
    width: 20px;
    height: 20px;
    accent-color: ${COLORS.shu};
  }
`;

const ScrollGuide = styled.p`
  margin: 0;
  font-size: 0.875rem;
`;

const describeCheck = ({ checked, contradictions }: Check): string => {
  const count = contradictions.rows.length + contradictions.cols.length;
  if (!checked) return '';
  return count === 0 ? '数字と矛盾する行・列はありません' : `数字と矛盾する行・列が ${count} 本あります`;
};

/** 開発用の表示（プレイログ）を出すか。URL に ?dev=1 を付けたときだけ出す */
const isDevMode = (): boolean => new URLSearchParams(window.location.search).get('dev') === '1';

/** 開発用の 15×15 の試し盤を開くか。?dev=1&sample=15 のときだけ */
const isSampleMode = (): boolean => isDevMode() && new URLSearchParams(window.location.search).get('sample') === '15';

/** 試し盤は、進行を読まずに、その1問だけを開いた状態で始める（設定だけは引き継ぐ） */
const createSampleState = (): GameState =>
  reduceGame(
    createGameState([SAMPLE_WIDE_PUZZLE], { introSeen: true, puzzles: {}, autoCross: readProgress().autoCross }),
    { type: 'puzzleSelected', index: 0 },
  );

const createInitialState = (sample: boolean): GameState =>
  sample ? createSampleState() : createGameState(PUZZLES, readProgress(), SOLVE_ORDER);

const HyakkiYoiPage: React.FC = () => {
  const [sample] = useState(isSampleMode);
  const [state, dispatch] = useReducer(reduceGame, sample, createInitialState);
  const [mode, setMode] = useState<PlacedMark>('filled');
  const [logEntries, setLogEntries] = useState<ReadonlyArray<MitateLogEntry>>(() => readMitateLog());

  const { session, screen, introSeen, autoCross } = state;
  const { currentIndex } = session;
  const puzzle = session.puzzles[currentIndex];
  const solved = isPuzzleSolved(session, currentIndex);
  const seal = getSeal(session, currentIndex);
  const commentary = puzzle === undefined ? undefined : findCommentary(puzzle.id);
  const nextIndex = getNextIndex(session, currentIndex);

  // 進行が変わるたびに保存する（なぞっている途中の一筆は、離して確定してから保存される）
  useEffect(() => {
    if (!sample) writeProgress({ introSeen, puzzles: snapshotSession(session), autoCross });
  }, [sample, introSeen, session, autoCross]);

  const startStroke = useCallback(
    (row: number, col: number, tool: PlacedMark) => dispatch({ type: 'strokeStarted', row, col, tool }),
    [],
  );
  const moveStroke = useCallback((row: number, col: number) => dispatch({ type: 'strokeMoved', row, col }), []);
  const endStroke = useCallback(() => dispatch({ type: 'strokeEnded' }), []);
  const moveCursor = useCallback((row: number, col: number) => dispatch({ type: 'cursorMoved', row, col }), []);

  /** 見立てる。判定用のログ（見立てた時点の塗り進み具合）を残してから、進行に反映する */
  const guess = (yokaiId: string) => {
    const record = judgeGuess(session, yokaiId);
    if (record === undefined) return;
    if (!sample) {
      const entry: MitateLogEntry = { ...record, at: new Date().toISOString() };
      appendMitateLog(entry);
      setLogEntries((entries) => [...entries, entry]);
    }
    dispatch({ type: 'guessed', yokaiId });
  };

  const renderScroll = () => (
    <>
      <ScrollGuide>右から左へ。枠を選んで写す。</ScrollGuide>
      <EmakiScroll
        frames={buildScrollFrames(session, ROSTER)}
        onOpen={(index) => dispatch({ type: 'puzzleSelected', index })}
      />
    </>
  );

  const renderPuzzle = () => (
    <>
      <BackButton type="button" onClick={() => dispatch({ type: 'scrollOpened' })}>
        絵巻へ戻る
      </BackButton>
      {puzzle !== undefined && <Riddle>謎かけ「{puzzle.riddle}」</Riddle>}
      <Controls>
        <ModeSwitch mode={mode} onChange={setMode} />
        <HistoryButtons
          canUndo={canUndo(session)}
          canRedo={canRedo(session)}
          onUndo={() => dispatch({ type: 'undone' })}
          onRedo={() => dispatch({ type: 'redone' })}
        />
        <CheckButton type="button" onClick={() => dispatch({ type: 'contradictionsChecked' })}>
          矛盾を見る
        </CheckButton>
      </Controls>
      <CheckResult aria-live="polite">{describeCheck(state.check)}</CheckResult>
      {puzzle !== undefined && (
        <NonogramBoard
          clues={puzzle.clues}
          board={getVisibleBoard(state)}
          contradictions={state.check.contradictions}
          locked={solved}
          tool={mode}
          cursor={state.cursor}
          onCursorMove={moveCursor}
          onStrokeStart={startStroke}
          onStrokeMove={moveStroke}
          onStrokeEnd={endStroke}
          onPaint={(row, col) => dispatch({ type: 'cellMarked', row, col, mark: mode })}
          onCross={(row, col) => dispatch({ type: 'cellMarked', row, col, mark: 'crossed' })}
        />
      )}
      <MitatePanel
        key={puzzle?.id}
        roster={ROSTER}
        closed={solved || getMitate(session, currentIndex).hitProgress !== undefined}
        lastGuess={state.lastGuess}
        onGuess={guess}
      />
      <Result>
        <Completion role="status">
          {solved && puzzle !== undefined && <span>完成 ― {puzzle.name}</span>}
          {seal !== undefined && <SealStamp>朱印：{SEAL_LABELS[seal]}</SealStamp>}
        </Completion>
        {solved && commentary !== undefined && <CommentaryPanel commentary={commentary} />}
        {solved && nextIndex !== undefined && (
          <ResultActions>
            <NextButton type="button" onClick={() => dispatch({ type: 'puzzleSelected', index: nextIndex })}>
              次の問題へ
            </NextButton>
          </ResultActions>
        )}
      </Result>
      <Setting>
        <input type="checkbox" checked={autoCross} onChange={() => dispatch({ type: 'autoCrossToggled' })} />
        完成した行・列に×を付ける
      </Setting>
    </>
  );

  return (
    <Screen>
      <Title>{manifest.title}</Title>
      {screen === 'intro' && <IntroScreen onClose={() => dispatch({ type: 'introClosed' })} />}
      {screen === 'scroll' && renderScroll()}
      {screen === 'puzzle' && renderPuzzle()}
      {isDevMode() && <PlayLogPanel entries={logEntries} />}
    </Screen>
  );
};

export default HyakkiYoiPage;
