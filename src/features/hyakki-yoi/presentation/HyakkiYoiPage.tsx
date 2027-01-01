/**
 * 百鬼うつし・宵 ― 絵巻を写す
 * 導入 → 絵巻 → 問題 → 結末。途中に幕間（物語の場面）が3つ入る。12体がそろうと、絵巻の左端に赤い円が昇り、結末を出す。
 * 絵巻の枠から問題を開き、虫に喰われた控えと、写しかけの絵を手がかりに、正体を見立てる。
 * 写し終えると、ドット絵が彩色の絵に変わり、名前・朱印・控えの続き・解説文を順に表示する。進行と設定は localStorage に保存し、開き直しても続きから遊べる。
 */
import React, { useCallback, useEffect, useReducer, useRef, useState } from 'react';
import styled from 'styled-components';
import type { PlacedMark } from '../domain/board';
import { PUZZLES } from '../domain/puzzles';
import type { Puzzle } from '../domain/puzzles';
import { listRiddleSlots } from '../domain/riddle';
import { SOLVE_ORDER, SOLVE_ORDER_EDITION } from '../domain/solve-order';
import { findYokai, ROSTER } from '../domain/roster';
import { snapshotSession } from '../domain/saved-progress';
import { buildScrollFrames } from '../domain/scroll';
import { forecastSeal, SEAL_LABELS } from '../domain/seal';
import type { Mitate } from '../domain/seal';
import {
  canRedo,
  canUndo,
  getCurrentBoard,
  getCurrentMitate,
  getCurrentMitateRemaining,
  getMissedIds,
  getNextIndex,
  getReadCount,
  getResumeIndex,
  getSeal,
  hasRecopy,
  isAllSolved,
  isBoardRenewed,
  isCurrentFinished,
  isPuzzleSolved,
  judgeGuess,
} from '../domain/session';
import { findInterlude, findOwnNote, listReadableInterludes } from '../domain/stories';
import { createTalismanPuzzle, toDateKey } from '../domain/talisman';
import {
  describeHint,
  findCommentary,
  NO_CONTRADICTION_TEXT,
  RENEWED_TEXT,
  RIDDLE_OPENED_TEXT,
  TALISMAN_DONE_TEXT,
  TALISMAN_GUIDE,
  TALISMAN_TITLE,
} from '../domain/texts';
import { appendMitateLog, readMitateLog } from '../infrastructure/play-log-storage';
import type { MitateLogEntry } from '../infrastructure/play-log-storage';
import { readProgress, writeProgress } from '../infrastructure/progress-storage';
import { manifest } from '../manifest';
import ClueGuide from './ClueGuide';
import CommentaryPanel from './CommentaryPanel';
import CrestList from './CrestList';
import DrawingPanel from './DrawingPanel';
import EatenNote from './EatenNote';
import EmakiScroll from './EmakiScroll';
import EndingScreen from './EndingScreen';
import FinishedPicture from './FinishedPicture';
import { createGameState, getActiveSession, getStoryProgress, getVisibleBoard, reduceGame } from './game-reducer';
import type { Check, GuessOutcome } from './game-reducer';
import HistoryButtons from './HistoryButtons';
import { findPainting } from './images';
import { BoardMark } from './InkMarks';
import InkPicture from './InkPicture';
import IntroScreen from './IntroScreen';
import MitateNotice, { NOTICE_HEIGHT_PX } from './MitateNotice';
import MitatePanel from './MitatePanel';
import ModeSwitch from './ModeSwitch';
import NonogramBoard from './NonogramBoard';
import { getInkSize } from './picture-size';
import PlayLogPanel from './PlayLogPanel';
import ReadingList from './ReadingList';
import SoundToggle from './SoundToggle';
import StoryScreen from './StoryScreen';
import { fitWideText } from './text-width';
import { COLORS, COMPACT_MAX_WIDTH_PX, CONTROL_SIZE_PX, FONT_FAMILY, LINE_HEIGHT, NARROW_MAX_WIDTH_PX, WIDE_BOARD_MIN_COLS } from './theme';
import Unfold from './Unfold';
import { useSound } from './use-sound';
import ZoomButton from './ZoomButton';

/** 画面の左右の余白（CSS px） */
const SCREEN_PADDING_PX = 8;

const Screen = styled.div`
  /* 音の切り替えを、右上の余白に置くため */
  position: relative;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 8px;
  min-height: 100vh;
  padding: 50px ${SCREEN_PADDING_PX}px 24px;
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

  /* 幅 360px でも、ボタンを2段に収める（3段になると、盤が下がる） */
  @media (max-width: ${NARROW_MAX_WIDTH_PX}px) {
    gap: 8px;
  }
`;

// 矛盾を見る・手がかり
const AidButton = styled.button<{ readonly $chars: number }>`
  min-width: ${({ $chars }) => fitWideText($chars, 12)};
  min-height: ${CONTROL_SIZE_PX}px;
  padding: 0 12px;
  border: 2px solid ${COLORS.kinari};
  border-radius: 4px;
  background: ${COLORS.shikkoku};
  color: ${COLORS.kinari};
  font-size: 1rem;
  cursor: pointer;
  touch-action: manipulation;
`;

// 盤を載せる和紙。知らせ・数字・盤を1枚の紙に収める。幅の狭い画面では、盤の幅を減らさないよう余白を付けない
const Sheet = styled.div`
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
  box-sizing: border-box;
  /* 知らせの文が出入りしても、紙の幅を変えない */
  width: 100%;
  background: ${COLORS.washi};
  color: ${COLORS.shikkoku};

  @media (min-width: ${COMPACT_MAX_WIDTH_PX + 1}px) {
    width: auto;
    min-width: 440px;
    max-width: 100%;
    padding: 0 20px 14px;
  }

  /* 15×15 の盤は、行の数字まで収めるために、スマホでは画面の端まで使う */
  @media (max-width: ${COMPACT_MAX_WIDTH_PX}px) {
    &[data-wide='true'] {
      width: calc(100% + ${SCREEN_PADDING_PX * 2}px);
      margin: 0 -${SCREEN_PADDING_PX}px;
    }
  }
`;

// 見立ての印を、盤のまん中に重ねるための枠
const BoardArea = styled.div`
  position: relative;
  max-width: 100%;
`;

// 盤のすぐ上の1行。左に見立ての知らせ、右に矛盾を調べた結果。高さを決めておき、中身が変わっても盤を動かさない
const BoardNotes = styled.div`
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  width: 100%;
  max-width: 420px;
  min-height: ${NOTICE_HEIGHT_PX}px;
  /* 列の数字がいちばん高い鵺の盤も、スマホの1画面に収まるように、上下のすき間を詰める */
  margin: 0 0 -6px;

  /* 画面の端まで使う盤でも、知らせとボタンは端から離す */
  @media (max-width: ${COMPACT_MAX_WIDTH_PX}px) {
    ${Sheet}[data-wide='true'] & {
      box-sizing: border-box;
      padding: 0 6px;
    }
  }
`;

const CheckResult = styled.p`
  flex: 1;
  margin: 0;
  font-size: 0.875rem;
  line-height: 1.4;
  /* 2行になるとき、語の途中で折れにくいように長さをそろえる */
  text-wrap: balance;

  /* 手がかりは2文あるので、文の切れ目で折る */
  &[data-hint='true'] {
    word-break: keep-all;
    overflow-wrap: anywhere;
  }

  /* 知らせと拡大ボタンにはさまれても2行に収める（3行になると、盤を押し下げる） */
  @media (max-width: ${NARROW_MAX_WIDTH_PX}px) {
    font-size: 0.8125rem;
  }
`;

const Result = styled.div`
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
`;

// 書いてある間だけ中身が入る。写し終えたことを読み上げるよう、入れ物は先に置いておく
const Completion = styled.div`
  min-height: 1.5em;
  margin: 0;
  color: ${COLORS.shu};
  font-size: 1.5rem;
  font-weight: bold;
`;

const NameAndSeal = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: center;
  gap: 4px 12px;
`;

// 写したドット絵と、続きの読めるようになった控えを、横に並べる
const Copied = styled.div`
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 10px;
  max-width: 100%;
`;

const DotCopy = styled.div`
  flex: none;
  padding: 4px;
  background: ${COLORS.washi};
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

const describeCheck = ({ contradictions }: Check): string => {
  const count = contradictions.rows.length + contradictions.cols.length;
  return count === 0 ? NO_CONTRADICTION_TEXT : `数字と矛盾する行・列が ${count} 本あります`;
};

/** この盤での見立ての結果。外したあとに当てたら、当てたほうを見せる */
const describeOutcome = ({ missCount, hitProgress }: Mitate): GuessOutcome | undefined => {
  if (hitProgress !== undefined) return 'hit';
  return missCount > 0 ? 'miss' : undefined;
};

/** 写し終えた直後に、絵（彩色は 0.7秒から）のあとへ続けて見せる順の、待ち時間（ミリ秒） */
const UNFOLD_DELAY_MS = { name: 1100, note: 1400, commentary: 1700 } as const;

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

  const sound = useSound(state.cue);

  const { session, screen, introSeen, autoCross, endingSeen, seenInterludes, ownNote, talisman, crestDates, finishing } = state;
  const complete = isAllSolved(session);
  const { currentIndex } = session;
  const isTalisman = screen === 'talisman';
  // 盤面まわりは、いま操作している進行（12問か、護符の紋か）を見る
  const active = getActiveSession(state);
  const puzzle = active.puzzles[active.currentIndex];
  const finished = isCurrentFinished(active);
  const talismanSolved = isPuzzleSolved(talisman, 0);
  const mitate = getCurrentMitate(session);
  const outcome = describeOutcome(mitate);
  const card = puzzle === undefined ? '' : (findYokai(puzzle.id)?.card ?? '');
  const seal = getSeal(session, currentIndex);
  const commentary = puzzle === undefined || isTalisman ? undefined : findCommentary(puzzle.id);
  const nextIndex = getNextIndex(session, currentIndex);
  const readCount = getReadCount(session);
  const wide = puzzle !== undefined && puzzle.clues.cols.length >= WIDE_BOARD_MIN_COLS;
  const interlude = state.interlude === undefined ? undefined : findInterlude(state.interlude.id);

  // 画面や問題を移ったら、上端から見せる（前の画面を下まで送っていても、盤や場面の絵が隠れないように）
  const topRef = useRef<HTMLDivElement>(null);
  const { recopying } = session;
  const shownRef = useRef({ screen, currentIndex, recopying });
  useEffect(() => {
    const shown = shownRef.current;
    shownRef.current = { screen, currentIndex, recopying };
    // 写し直しを写し終えたときは、絵のほうが見える位置へ送る（FinishedPicture）
    const restarted = recopying && !shown.recopying;
    if (shown.screen === screen && shown.currentIndex === currentIndex && !restarted) return;
    topRef.current?.scrollIntoView?.({ block: 'start' });
  }, [screen, currentIndex, recopying]);

  // 進行が変わるたびに保存する（なぞっている途中の一筆は、離して確定してから保存される）
  useEffect(() => {
    writeProgress({
      introSeen,
      puzzles: snapshotSession(session),
      autoCross,
      endingSeen,
      talisman: snapshotSession(talisman),
      ...(seenInterludes.length > 0 ? { seenInterludes } : {}),
      ...(ownNote === undefined ? {} : { ownNote }),
      solveOrder: SOLVE_ORDER_EDITION,
      ...(crestDates.length > 0 ? { crestDates } : {}),
    });
  }, [introSeen, session, autoCross, endingSeen, talisman, seenInterludes, ownNote, crestDates]);

  const startStroke = useCallback(
    (row: number, col: number, tool: PlacedMark) => dispatch({ type: 'strokeStarted', row, col, tool }),
    [],
  );
  const moveStroke = useCallback((row: number, col: number) => dispatch({ type: 'strokeMoved', row, col }), []);
  const endStroke = useCallback(() => dispatch({ type: 'strokeEnded' }), []);
  const moveCursor = useCallback((row: number, col: number) => dispatch({ type: 'cursorMoved', row, col }), []);

  /** 見立ての欄へ移る。盤もなるべく見えたままになるよう、欄が収まるところまでだけ送る */
  const mitateRef = useRef<HTMLDivElement>(null);
  const goToMitate = useCallback(() => {
    // 札そのものには移さない（Enter を押し続けて、そのまま見立ててしまわないように）
    mitateRef.current?.focus({ preventScroll: true });
    mitateRef.current?.scrollIntoView?.({ block: 'nearest' });
  }, []);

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
        ownNote={findOwnNote(ownNote)?.text}
      />
      <ReadingList
        interludes={listReadableInterludes(getStoryProgress(session), seenInterludes)}
        seen={seenInterludes}
        onOpenIntro={() => dispatch({ type: 'introOpened' })}
        onOpenInterlude={(id) => dispatch({ type: 'interludeOpened', id })}
      />
      <TalismanButton type="button" onClick={() => dispatch({ type: 'talismanOpened' })}>
        {TALISMAN_TITLE}
        {talismanSolved ? '（写した）' : ''}
      </TalismanButton>
      <CrestList dates={crestDates} />
    </>
  );

  const step = state.hint?.hint.kind === 'step' ? state.hint.hint : undefined;
  const shownHint = step === undefined ? undefined : { line: step.line, cell: state.hint?.revealed === true ? step.cell : undefined };

  /** 盤面。見立てた瞬間の印を重ねる */
  const renderBoard = ({ clues }: Puzzle) => (
    <BoardArea>
      <NonogramBoard
        clues={clues}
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
        ink={state.ink}
        hint={shownHint}
      />
      {state.lastGuess !== undefined && !isTalisman && (
        <BoardMark key={`${state.lastGuess}-${mitate.missCount}`} outcome={state.lastGuess} card={card} />
      )}
    </BoardArea>
  );

  /** 盤のすぐ上の一言。手がかりと調べた結果が先で、無ければ、盤が白紙に戻ったこと・控えが読めはじめたこと */
  const describeNote = (): string => {
    if (state.hint !== undefined) return describeHint(state.hint.hint, state.hint.revealed);
    if (state.check.checked) return describeCheck(state.check);
    if (isBoardRenewed(active)) return RENEWED_TEXT;
    return !isTalisman && !session.recopying && readCount === 1 ? RIDDLE_OPENED_TEXT : '';
  };

  /** 写している途中の、控えの続き。写し直しでは前に読めているので、はじめからすべて見せる */
  const listSlots = ({ riddle, riddleOrder }: Puzzle) =>
    session.recopying
      ? [...riddle].map((char) => ({ char, readable: true }))
      : listRiddleSlots(riddle, riddleOrder, readCount);

  /** 写している途中の、操作のボタンと盤面と見立て */
  const renderDrawing = () => (
    <>
      {!isTalisman && puzzle?.id === SOLVE_ORDER[0] && <ClueGuide />}
      <Controls>
        <ModeSwitch mode={mode} onChange={setMode} />
        <AidButton $chars={4} type="button" onClick={() => dispatch({ type: 'hintAsked' })}>
          手がかり
        </AidButton>
        <HistoryButtons
          canUndo={canUndo(active)}
          canRedo={canRedo(active)}
          onUndo={() => dispatch({ type: 'undone' })}
          onRedo={() => dispatch({ type: 'redone' })}
        />
        <AidButton $chars={5} type="button" onClick={() => dispatch({ type: 'contradictionsChecked' })}>
          矛盾を見る
        </AidButton>
      </Controls>
      <Sheet data-wide={wide}>
        <BoardNotes>
          {puzzle !== undefined && !isTalisman && (
            <MitateNotice
              key={puzzle.id}
              remaining={getCurrentMitateRemaining(session)}
              outcome={outcome}
              card={card}
              onGo={goToMitate}
            />
          )}
          <CheckResult aria-live="polite" data-hint={state.hint !== undefined}>
            {describeNote()}
          </CheckResult>
          {wide && <ZoomButton zoomed={zoomed} onToggle={() => setZoomed((current) => !current)} />}
        </BoardNotes>
        {puzzle !== undefined && renderBoard(puzzle)}
      </Sheet>
      {puzzle !== undefined && !isTalisman && (
        <MitatePanel
          key={puzzle.id}
          panelRef={mitateRef}
          candidates={(puzzle.candidates ?? []).flatMap((id) => findYokai(id) ?? [])}
          hitId={mitate.hitProgress === undefined ? undefined : puzzle.id}
          missedIds={getMissedIds(session)}
          remaining={getCurrentMitateRemaining(session)}
          lastGuess={state.lastGuess}
          forecast={forecastSeal(getCurrentBoard(session), puzzle.solution, mitate)}
          missed={mitate.missCount > 0}
          keptSeal={session.recopying ? getSeal(session, currentIndex) : undefined}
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
      {puzzle !== undefined && !isTalisman && !finished && <EatenNote key={`${puzzle.id}-${session.recopying}`} hint={puzzle.hint} slots={listSlots(puzzle)} />}
      {isTalisman && (
        <>
          <TalismanHeading>{TALISMAN_TITLE}</TalismanHeading>
          <ScrollGuide>{TALISMAN_GUIDE}</ScrollGuide>
        </>
      )}
      {finished && puzzle !== undefined ? (
        <FinishedPicture
          picture={puzzle.solution}
          label={isTalisman ? '写した紋' : `${puzzle.name}の絵`}
          painting={isTalisman ? undefined : findPainting(puzzle.id)}
          finishing={finishing}
          onSettled={settleFinish}
        />
      ) : (
        renderDrawing()
      )}
      <Result>
        <Completion role="status">
          {finished && isTalisman && <span>{TALISMAN_DONE_TEXT}</span>}
          {finished && !isTalisman && puzzle !== undefined && (
            <Unfold finishing={finishing} delayMs={UNFOLD_DELAY_MS.name}>
              <NameAndSeal>
                <span>完成 ― {puzzle.name}</span>
                {seal !== undefined && <SealStamp>朱印：{SEAL_LABELS[seal]}</SealStamp>}
              </NameAndSeal>
            </Unfold>
          )}
        </Completion>
        {finished && !isTalisman && puzzle !== undefined && commentary !== undefined && (
          <>
            <Unfold finishing={finishing} delayMs={UNFOLD_DELAY_MS.note}>
              <Copied>
                <DotCopy role="img" aria-label={`${puzzle.name}のドット絵`}>
                  <InkPicture picture={puzzle.solution} inkSize={getInkSize(puzzle.clues.cols.length) / 2} />
                </DotCopy>
                <EatenNote hint={puzzle.hint} riddle={puzzle.riddle} />
              </Copied>
            </Unfold>
            <Unfold finishing={finishing} delayMs={UNFOLD_DELAY_MS.commentary}>
              <CommentaryPanel commentary={commentary} />
            </Unfold>
          </>
        )}
        {finished && !isTalisman && (
          <ResultActions>
            {nextIndex !== undefined && (
              <NextButton type="button" onClick={() => dispatch({ type: 'nextRequested' })}>
                次の問題へ
              </NextButton>
            )}
            {complete && (
              <NextButton type="button" onClick={() => dispatch({ type: 'endingOpened' })}>
                巻末へ
              </NextButton>
            )}
            <BackButton type="button" onClick={() => dispatch({ type: 'recopyStarted' })}>
              {hasRecopy(session, currentIndex) ? '写し直しを続ける' : 'もう一度写す'}
            </BackButton>
          </ResultActions>
        )}
        {finished && isTalisman && <CrestList dates={crestDates} />}
      </Result>
      {!finished && (
        <Setting>
          <input type="checkbox" checked={autoCross} onChange={() => dispatch({ type: 'autoCrossToggled' })} />
          完成した行・列に×を付ける
        </Setting>
      )}
    </>
  );

  return (
    <Screen ref={topRef}>
      <SoundToggle enabled={sound.enabled} onToggle={sound.toggle} />
      <Title>{manifest.title}</Title>
      {screen === 'intro' && <IntroScreen rereading={introSeen} onClose={() => dispatch({ type: 'introClosed' })} />}
      {screen === 'scroll' && renderScroll()}
      {(screen === 'puzzle' || isTalisman) && renderPuzzle()}
      {screen === 'interlude' && interlude !== undefined && (
        <StoryScreen
          key={interlude.id}
          label="幕間"
          title={interlude.title}
          scenes={[interlude.scene]}
          closeLabel={state.interlude?.nextIndex === undefined ? '絵巻へ戻る' : '次の問題へ'}
          onClose={() => dispatch({ type: 'interludeClosed' })}
        />
      )}
      {screen === 'ending' && (
        <EndingScreen
          ownNote={ownNote}
          onChooseNote={(id) => dispatch({ type: 'ownNoteChosen', id })}
          onClose={() => dispatch({ type: 'endingClosed' })}
        />
      )}
      {isDevMode() && <PlayLogPanel entries={logEntries} />}
      {isDevMode() && <DrawingPanel />}
    </Screen>
  );
};

export default HyakkiYoiPage;
