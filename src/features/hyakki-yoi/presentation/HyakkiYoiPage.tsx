/**
 * 百鬼うつし・宵 ― 絵巻を写す
 * 導入 → 絵巻 → 問題 → 結末 の4画面。12体がそろうと、絵巻の左端に赤い円が昇り、結末を出す。
 * 絵巻の枠から問題を開き、虫に喰われた控えと、写しかけの絵を手がかりに、正体を見立てる。
 * 写し終えると、名前と朱印と解説文を表示する。進行と設定は localStorage に保存し、開き直しても続きから遊べる。
 */
import React, { useCallback, useEffect, useReducer, useState } from 'react';
import styled from 'styled-components';
import type { PlacedMark } from '../domain/board';
import { PUZZLES } from '../domain/puzzles';
import { SOLVE_ORDER } from '../domain/solve-order';
import { ROSTER } from '../domain/roster';
import { snapshotSession } from '../domain/saved-progress';
import { buildScrollFrames } from '../domain/scroll';
import { forecastSeal, SEAL_LABELS } from '../domain/seal';
import {
  canRedo,
  canUndo,
  getCurrentBoard,
  getMitate,
  getMitateRemaining,
  getNextIndex,
  getResumeIndex,
  getSeal,
  isAllSolved,
  isPuzzleSolved,
  judgeGuess,
} from '../domain/session';
import { createTalismanPuzzle, toDateKey } from '../domain/talisman';
import { findCommentary, TALISMAN_DONE_TEXT, TALISMAN_GUIDE, TALISMAN_TITLE } from '../domain/texts';
import { appendMitateLog, readMitateLog } from '../infrastructure/play-log-storage';
import type { MitateLogEntry } from '../infrastructure/play-log-storage';
import { readProgress, writeProgress } from '../infrastructure/progress-storage';
import { manifest } from '../manifest';
import ClueGuide from './ClueGuide';
import CommentaryPanel from './CommentaryPanel';
import DrawingPanel from './DrawingPanel';
import EatenNote from './EatenNote';
import EmakiScroll from './EmakiScroll';
import EndingScreen from './EndingScreen';
import FinishedPicture from './FinishedPicture';
import { createGameState, getActiveSession, getVisibleBoard, reduceGame } from './game-reducer';
import type { Check } from './game-reducer';
import HistoryButtons from './HistoryButtons';
import IntroScreen from './IntroScreen';
import MitatePanel from './MitatePanel';
import ModeSwitch from './ModeSwitch';
import NonogramBoard from './NonogramBoard';
import PlayLogPanel from './PlayLogPanel';
import { fitWideText } from './text-width';
import { COLORS, CONTROL_SIZE_PX, FONT_FAMILY, LINE_HEIGHT } from './theme';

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
  font-family: ${FONT_FAMILY};
  line-height: ${LINE_HEIGHT};
  text-align: center;

  /* ボタンや入力欄は、既定では書体も行の高さも引き継がない */
  button,
  select {
    font-family: inherit;
    line-height: inherit;
  }
`;

const Title = styled.h1`
  margin: 0;
  font-size: 1.25rem;
`;

const TalismanHeading = styled.h2`
  margin: 0;
  font-size: 1.125rem;
  font-weight: normal;
`;

const Controls = styled.div`
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 8px 16px;
`;

const CheckButton = styled.button`
  min-width: ${fitWideText(5, 16)};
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

const Result = styled.div`
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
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
  min-width: ${fitWideText(5, 24)};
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
  min-width: ${fitWideText(5, 16)};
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

// 護符の紋（日替わり）を開くボタン。絵巻の下に置く
const TalismanButton = styled.button`
  min-width: ${fitWideText(12, 20)};
  min-height: ${CONTROL_SIZE_PX}px;
  padding: 0 20px;
  border: 2px solid ${COLORS.kinari};
  border-radius: 4px;
  background: transparent;
  color: ${COLORS.kinari};
  font-size: 1rem;
  cursor: pointer;

  &:focus-visible {
    outline: 3px solid ${COLORS.shu};
    outline-offset: 2px;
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

/** 開発用の表示（プレイログと、描画ページ）を出すか。URL に ?dev=1 を付けたときだけ出す */
const isDevMode = (): boolean => new URLSearchParams(window.location.search).get('dev') === '1';

const HyakkiYoiPage: React.FC = () => {
  // 護符の紋は、開いた時点の端末の日付で決める（開いたまま日をまたいでも、その日のうちは変えない）
  const [state, dispatch] = useReducer(reduceGame, undefined, () =>
    createGameState(PUZZLES, readProgress(), SOLVE_ORDER, createTalismanPuzzle(toDateKey(new Date()))),
  );
  const [mode, setMode] = useState<PlacedMark>('filled');
  // 拡大は、問題を移っても引き継ぐ（写し終えると盤面が消えるので、ページで持つ）
  const [zoomed, setZoomed] = useState(false);
  const [logEntries, setLogEntries] = useState<ReadonlyArray<MitateLogEntry>>(() => readMitateLog());

  const { session, screen, introSeen, autoCross, endingSeen, talisman, finishing } = state;
  const complete = isAllSolved(session);
  const { currentIndex } = session;
  const isTalisman = screen === 'talisman';
  // 盤面まわりは、いま操作している進行（12問か、護符の紋か）を見る
  const active = getActiveSession(state);
  const puzzle = active.puzzles[active.currentIndex];
  const solved = isPuzzleSolved(active, active.currentIndex);
  const talismanSolved = isPuzzleSolved(talisman, 0);
  const mitate = getMitate(session, currentIndex);
  const seal = getSeal(session, currentIndex);
  const commentary = puzzle === undefined || isTalisman ? undefined : findCommentary(puzzle.id);
  const nextIndex = getNextIndex(session, currentIndex);

  // 進行が変わるたびに保存する（なぞっている途中の一筆は、離して確定してから保存される）
  useEffect(() => {
    writeProgress({
      introSeen,
      puzzles: snapshotSession(session),
      autoCross,
      endingSeen,
      talisman: snapshotSession(talisman),
    });
  }, [introSeen, session, autoCross, endingSeen, talisman]);

  const startStroke = useCallback(
    (row: number, col: number, tool: PlacedMark) => dispatch({ type: 'strokeStarted', row, col, tool }),
    [],
  );
  const moveStroke = useCallback((row: number, col: number) => dispatch({ type: 'strokeMoved', row, col }), []);
  const endStroke = useCallback(() => dispatch({ type: 'strokeEnded' }), []);
  const moveCursor = useCallback((row: number, col: number) => dispatch({ type: 'cursorMoved', row, col }), []);

  const settleFinish = useCallback(() => dispatch({ type: 'finishSettled' }), []);

  /** 見立てる。判定用のログ（見立てた時点の塗り進み具合）を残してから、進行に反映する */
  const guess = (yokaiId: string) => {
    const record = judgeGuess(session, yokaiId);
    if (record === undefined) return;
    const entry: MitateLogEntry = { ...record, at: new Date().toISOString() };
    appendMitateLog(entry);
    setLogEntries((entries) => [...entries, entry]);
    dispatch({ type: 'guessed', yokaiId });
  };

  const renderScroll = () => (
    <>
      <ScrollGuide>右から左へ。枠を選んで写す。</ScrollGuide>
      <EmakiScroll
        frames={buildScrollFrames(session, ROSTER)}
        resumeIndex={getResumeIndex(session)}
        onOpen={(index) => dispatch({ type: 'puzzleSelected', index })}
        onOpenEnding={complete ? () => dispatch({ type: 'endingOpened' }) : undefined}
      />
      <TalismanButton type="button" onClick={() => dispatch({ type: 'talismanOpened' })}>
        {TALISMAN_TITLE}
        {talismanSolved ? '（写した）' : ''}
      </TalismanButton>
    </>
  );

  /** 写している途中の、操作のボタンと盤面と見立て */
  const renderDrawing = () => (
    <>
      {!isTalisman && puzzle?.id === SOLVE_ORDER[0] && <ClueGuide />}
      <Controls>
        <ModeSwitch mode={mode} onChange={setMode} />
        <HistoryButtons
          canUndo={canUndo(active)}
          canRedo={canRedo(active)}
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
          tool={mode}
          cursor={state.cursor}
          onCursorMove={moveCursor}
          onStrokeStart={startStroke}
          onStrokeMove={moveStroke}
          onStrokeEnd={endStroke}
          onPaint={(row, col) => dispatch({ type: 'cellMarked', row, col, mark: mode })}
          onCross={(row, col) => dispatch({ type: 'cellMarked', row, col, mark: 'crossed' })}
          zoomed={zoomed}
          onZoomToggle={() => setZoomed((current) => !current)}
        />
      )}
      {puzzle !== undefined && !isTalisman && (
        <MitatePanel
          key={puzzle.id}
          roster={ROSTER}
          closed={mitate.hitProgress !== undefined}
          remaining={getMitateRemaining(session, currentIndex)}
          lastGuess={state.lastGuess}
          forecast={forecastSeal(getCurrentBoard(session), puzzle.solution, mitate)}
          missed={mitate.missCount > 0}
          onGuess={guess}
        />
      )}
    </>
  );

  const renderPuzzle = () => (
    <>
      <BackButton type="button" onClick={() => dispatch({ type: 'scrollOpened' })}>
        絵巻へ戻る
      </BackButton>
      {puzzle !== undefined && !isTalisman && <EatenNote hint={puzzle.hint} riddle={solved ? puzzle.riddle : undefined} />}
      {isTalisman && (
        <>
          <TalismanHeading>{TALISMAN_TITLE}</TalismanHeading>
          <ScrollGuide>{TALISMAN_GUIDE}</ScrollGuide>
        </>
      )}
      {solved && puzzle !== undefined ? (
        <FinishedPicture
          picture={puzzle.solution}
          label={isTalisman ? '写した紋' : `${puzzle.name}の絵`}
          finishing={finishing}
          onSettled={settleFinish}
        />
      ) : (
        renderDrawing()
      )}
      <Result>
        <Completion role="status">
          {solved && puzzle !== undefined && <span>{isTalisman ? TALISMAN_DONE_TEXT : `完成 ― ${puzzle.name}`}</span>}
          {!isTalisman && seal !== undefined && <SealStamp>朱印：{SEAL_LABELS[seal]}</SealStamp>}
        </Completion>
        {solved && commentary !== undefined && <CommentaryPanel commentary={commentary} />}
        {solved && !isTalisman && (nextIndex !== undefined || complete) && (
          <ResultActions>
            {nextIndex !== undefined && (
              <NextButton type="button" onClick={() => dispatch({ type: 'puzzleSelected', index: nextIndex })}>
                次の問題へ
              </NextButton>
            )}
            {complete && (
              <NextButton type="button" onClick={() => dispatch({ type: 'endingOpened' })}>
                巻末へ
              </NextButton>
            )}
          </ResultActions>
        )}
      </Result>
      {!solved && (
        <Setting>
          <input type="checkbox" checked={autoCross} onChange={() => dispatch({ type: 'autoCrossToggled' })} />
          完成した行・列に×を付ける
        </Setting>
      )}
    </>
  );

  return (
    <Screen>
      <Title>{manifest.title}</Title>
      {screen === 'intro' && <IntroScreen onClose={() => dispatch({ type: 'introClosed' })} />}
      {screen === 'scroll' && renderScroll()}
      {(screen === 'puzzle' || isTalisman) && renderPuzzle()}
      {screen === 'ending' && <EndingScreen onClose={() => dispatch({ type: 'endingClosed' })} />}
      {isDevMode() && <PlayLogPanel entries={logEntries} />}
      {isDevMode() && <DrawingPanel />}
    </Screen>
  );
};

export default HyakkiYoiPage;
