/**
 * 一夜（四刻の通し）を遊ぶ画面。刻ごとの盤面は親（ページ）がシードから作って渡す。
 * 刻を生き延びるたびに、次の刻の盤面へ進む。
 * 文章（刻の告げ、見覚えの直後の図鑑文、見つかったときの一言、結末）は、どれも手を止めずに読み飛ばせる形で出す。
 * 刻の場面・絵所の場面・屏風は、盤面の代わりに出す（そのあいだ、キーは1手にならない）。
 */
import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import styled from 'styled-components';
import type { EdokoroRepository } from '../../application/edokoro';
import { upsertPlayLog } from '../../application/play-log';
import type { PlayLogRepository } from '../../application/play-log';
import type { RecordRepository } from '../../application/record';
import { hourScoresOf, isRetried, nightStatusOf, toPlayLog } from '../../application/session';
import type { Session } from '../../application/session';
import type { NightStatus } from '../../application/session';
import type { HourBoard } from '../../domain/hour-board';
import { countChoices } from '../../domain/choices';
import type { BestNight } from '../../domain/hour-scores';
import type { EdokoroScene } from '../../domain/story';
import { HOUR_RULES } from '../../domain/rules';
import { CAUGHT_CLOSING, CAUGHT_LINES, HOUR_CALLS, HOUR_SCENES, ZUKAN_NOTES, endingOf } from '../../domain/story';
import { COLORS } from '../colors';
import { describeStreak } from '../gain-text';
import { useAkatsukiGame } from '../hooks/use-akatsuki-game';
import { useYokaiFocus } from '../hooks/use-yokai-focus';
import { MINCHO, YOKAI_FUDA } from '../yokai-fuda';
import { Board } from './Board';
import { ByobuView } from './ByobuView';
import { DevLogPanel } from './DevLogPanel';
import { HourScoreTable } from './HourScoreTable';
import { NightByobu } from './NightByobu';
import { ScenePicture } from './ScenePicture';
import { SceneView } from './SceneView';

// 並べ方は親（ページ）に任せる。E2E 用の data-status を付けるための入れ物
const Game = styled.div`
  display: contents;
`;

const Status = styled.p`
  margin: 0;
  min-height: 1.5em;
  font-size: 1.125rem;
  line-height: 1.5;
`;

const BestScore = styled.p`
  margin: 0;
  font-size: 1rem;
`;

// 見覚えた札の1枚の大きさ。6枚を1段に並べて、得点の横に収まる幅にする
const FUDA_SIZE = 'clamp(21px, calc((100vw - 210px) / 6), 30px)';
const FUDA_GAP_PX = 4;
const FUDA_PER_ROW = 6;

// 札が12体まで増えても、連続の回数が出ても、盤面の位置が動かないよう、最初から2段ぶんの高さを取る
// （夜が終わったあとは、結果を画面に収めるために詰める）
const Tally = styled.div<{ $isOver: boolean }>`
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 4px;
  width: min(100%, 392px);
  height: ${({ $isOver }) => ($isOver ? 'auto' : `calc(${FUDA_SIZE} * 2 + ${FUDA_GAP_PX}px)`)};
  line-height: 30px;
  white-space: nowrap;
`;

const ScoreArea = styled.div`
  text-align: left;
`;

const StreakCount = styled.span`
  display: block;
  color: ${COLORS.oudo};
  font-size: 0.875rem;
  font-weight: 700;
  line-height: 1.5;
`;

const MemorizedArea = styled.div`
  display: flex;
  align-items: flex-start;
  gap: 4px;
`;

const MemorizedList = styled.ul`
  display: grid;
  grid-template-columns: repeat(${FUDA_PER_ROW}, ${FUDA_SIZE});
  gap: ${FUDA_GAP_PX}px;
  margin: 0;
  padding: 0;
  list-style: none;
`;

const MemorizedFuda = styled.li`
  display: flex;
  align-items: center;
  justify-content: center;
  box-sizing: border-box;
  height: ${FUDA_SIZE};
  border: 2px solid ${COLORS.kinari};
  border-radius: 6px;
  font-family: ${MINCHO};
  font-size: calc(${FUDA_SIZE} * 0.66);
  line-height: 1;
`;

const Charms = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  width: min(100%, 392px);
  font-size: 0.9375rem;
`;

// 構えているあいだは、枠を二重にして地を反転する（色だけにしない）
const SongButton = styled.button<{ $armed: boolean }>`
  min-height: 44px;
  padding: 6px 12px;
  border: ${({ $armed }) => ($armed ? `4px double ${COLORS.shikkoku}` : `2px solid ${COLORS.kinari}`)};
  border-radius: 8px;
  background: ${({ $armed }) => ($armed ? COLORS.kinari : COLORS.kuro)};
  color: ${({ $armed }) => ($armed ? COLORS.shikkoku : COLORS.kinari)};
  font-size: 0.9375rem;
  cursor: pointer;

  &:disabled {
    border-style: dashed;
    cursor: default;
    opacity: 0.6;
  }
`;

const Notice = styled.p`
  margin: 0;
  min-height: 1.5em;
  font-size: 0.9375rem;
`;

const Buttons = styled.div`
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 8px;
`;

const ActionButton = styled.button`
  min-width: 104px;
  min-height: 48px;
  padding: 8px 12px;
  border: 2px solid ${COLORS.kinari};
  border-radius: 8px;
  background: ${COLORS.kuro};
  color: ${COLORS.kinari};
  font-size: 1rem;
  cursor: pointer;

  &:disabled {
    border-style: dashed;
    cursor: default;
    opacity: 0.6;
  }
`;

const Legend = styled.p`
  max-width: 392px;
  margin: 0;
  font-size: 0.875rem;
  line-height: 1.6;
`;

const SeedLabel = styled.p`
  margin: 0;
  font-size: 0.8125rem;
`;

// 行の高さは、明朝体が読み込まれる前と後で盤面の位置が動かないよう、字体に任せずに決める
const HourLabel = styled.p`
  margin: 0;
  outline: none;
  font-family: ${MINCHO};
  font-size: 1.125rem;
  line-height: 1.5;
`;

// 物語の文章（見つかったときの一言、結末）
const Story = styled.p<{ $isBeside?: boolean }>`
  width: ${({ $isBeside }) => ($isBeside ? 'auto' : 'min(92vw, 420px)')};
  margin: 0;
  font-family: ${MINCHO};
  font-size: 1rem;
  line-height: 1.8;
  text-align: left;
`;

// 見つかったときは、盤面（見つけた妖怪の危険範囲）も同じ画面に収めたいので、絵を文の横に置く
const CaughtScene = styled.div`
  display: grid;
  grid-template-columns: 1fr 132px;
  align-items: center;
  gap: 12px;
  width: min(100%, 392px);
`;

const EndingPicture = styled.div`
  width: min(92vw, 420px);
`;

// 襟の守りと歌の行と同じ高さ。見つかったあとは、その行と入れ替える
const RetryRow = styled.div`
  display: flex;
  align-items: center;
  gap: 10px;
  width: min(100%, 392px);
`;

const RetryButton = styled(ActionButton)`
  flex: none;
  white-space: nowrap;
`;

const RetryNote = styled.p`
  margin: 0;
  font-size: 0.8125rem;
  line-height: 1.5;
  text-align: left;
`;

// 見覚えの直後の図鑑文。盤面やボタンの位置を動かさないよう、ボタンの下に出す
const NoteCard = styled.div`
  display: flex;
  align-items: flex-start;
  gap: 8px;
  width: min(92vw, 420px);
  padding: 8px 12px;
  box-sizing: border-box;
  border: 1px solid ${COLORS.oudo};
  border-radius: 8px;
  background: ${COLORS.kuro};
  text-align: left;
`;

const NoteFuda = styled.span`
  display: flex;
  flex: none;
  align-items: center;
  justify-content: center;
  width: 32px;
  height: 32px;
  border: 1px solid ${COLORS.kinari};
  border-radius: 6px;
  font-family: ${MINCHO};
  font-size: 1.25rem;
`;

const NoteText = styled.p`
  flex: 1;
  margin: 0;
  font-family: ${MINCHO};
  font-size: 0.9375rem;
  line-height: 1.7;
`;

const CloseButton = styled.button`
  flex: none;
  min-width: 48px;
  min-height: 48px;
  border: 1px solid ${COLORS.kinari};
  border-radius: 8px;
  background: ${COLORS.shikkoku};
  color: ${COLORS.kinari};
  font-size: 0.875rem;
  cursor: pointer;
`;

const describeStatus = (status: NightStatus, board: HourBoard, step: number): string => {
  switch (status) {
    case 'playing':
      return `残り ${board.turnLimit - step} 手`;
    case 'hour-cleared':
      return `${HOUR_RULES[board.hour].name}の刻、${board.turnLimit}手を生き延びた。`;
    case 'survived':
      return '夜明けまで生き延びた。';
    case 'caught':
      return '見つかった。';
  }
};

const toPercent = (score: number, bestScore: number): number => (bestScore > 0 ? Math.round((score / bestScore) * 100) : 0);

type AkatsukiGameProps = {
  /** 刻ごとの盤面（亥・子・丑・寅の順） */
  readonly boards: ReadonlyArray<HourBoard>;
  /**
   * 今夜の最善点と、その手順の刻ごとの成績（御札も使って、夜明けまで生き延びたときの最高得点）。
   * 関数を渡すと、夜が終わってから数える（数えるのに時間がかかるので、最初には数えない）。
   * 関数が「小分けに進む計算」を返すと、数ミリ秒ずつ進めて、あいだに画面へ制御を返す。
   */
  readonly bestScore: BestNight | (() => BestNight | BestScoreJob);
  /** 盤面の番号（シード） */
  readonly seed: number;
  readonly repository: PlayLogRepository;
  /** 屏風と記録の保存先 */
  readonly records: RecordRepository;
  /** 絵所の場面を、どこまで読んだかの保存先 */
  readonly edokoro: EdokoroRepository;
  readonly showDevLog: boolean;
  readonly onNextBoard?: () => void;
  /** 夜が終わったとき（夜明けまで生き延びたか、見つかったとき）に、その回を知らせる */
  readonly onNightOver?: (session: Session) => void;
};

/**
 * 最善点を数え始めるまでの待ち時間（ミリ秒）。
 * 最後の手の結果と「数えている…」の表示が先に描かれるよう、1コマぶんより長く待つ。
 */
export const BEST_SCORE_DELAY_MS = 60;

/** 小分けに進む、最善点の計算。next() のたびに少し進み、終わると最善点を返す */
export type BestScoreJob = Iterator<unknown, BestNight, undefined>;

/** 最善点の計算を、1度に続けて進める長さ（ミリ秒）。これを過ぎたら、いったん画面へ制御を返す */
export const BEST_SCORE_SLICE_MS = 8;

/**
 * 計算を budgetMs のあいだだけ進める。終われば最善点を、まだなら undefined を返す。
 * 時計（now）を渡せるのは、テストのため。
 */
export const runBestScoreSlice = (job: BestScoreJob, budgetMs: number, now: () => number): BestNight | undefined => {
  const startedAt = now();
  do {
    const step = job.next();
    if (step.done) return step.value;
  } while (now() - startedAt < budgetMs);
  return undefined;
};

const readClock = (): number => performance.now();

// 夜が終わったら、最善点を求める。関数で渡されたときは、結果の表示を先に出してから数える
const useBestScore = (bestScore: BestNight | (() => BestNight | BestScoreJob), isOver: boolean): BestNight | undefined => {
  const [counted, setCounted] = useState<BestNight | undefined>(undefined);
  useEffect(() => {
    if (!isOver || typeof bestScore !== 'function' || counted !== undefined) return undefined;
    const timer: { id?: number } = {};
    const advance = (job: BestScoreJob): void => {
      const night = runBestScoreSlice(job, BEST_SCORE_SLICE_MS, readClock);
      if (night !== undefined) setCounted(night);
      // まだ終わっていなければ、画面の描画と操作を先に通してから続ける
      else timer.id = window.setTimeout(() => advance(job), 0);
    };
    timer.id = window.setTimeout(() => {
      const started = bestScore();
      if ('next' in started) advance(started);
      else setCounted(started);
    }, BEST_SCORE_DELAY_MS);
    return () => window.clearTimeout(timer.id);
  }, [isOver, bestScore, counted]);
  return typeof bestScore !== 'function' ? bestScore : counted;
};

/** 絵所の場面を出しきったあとにすること（result: 夜の終わりの画面へ戻る） */
type AfterEdokoro = 'result' | 'restart' | 'next-board';

/** いま出しているもの。board のほかは、盤面の代わりに出す */
type View =
  | { readonly kind: 'board' }
  | { readonly kind: 'hour-scene' }
  | { readonly kind: 'edokoro'; readonly then: AfterEdokoro }
  /** scrollY: もどったときに戻す、画面の位置 */
  | { readonly kind: 'byobu'; readonly scrollY: number };

const BOARD_VIEW: View = { kind: 'board' };

export const RETRY_NOTE = 'やり直した夜は、暦と最高点に残らない。';

export const AkatsukiGame: React.FC<AkatsukiGameProps> = ({
  boards,
  bestScore,
  seed,
  repository,
  records,
  edokoro,
  showDevLog,
  onNextBoard,
  onNightOver,
}) => {
  const [view, setView] = useState<View>(BOARD_VIEW);
  const {
    session,
    isSongArmed,
    record,
    addedFans,
    pendingScenes,
    markSceneRead,
    act,
    toggleSong,
    goToNextHour,
    retry,
    restart,
  } = useAkatsukiGame(boards, seed, repository, records, edokoro, view.kind !== 'board');
  const focus = useYokaiFocus();
  const { game, hourIndex } = session;
  const board = boards[hourIndex];
  const status = nightStatusOf(session);
  const isPlaying = status === 'playing';
  const isOver = status === 'survived' || status === 'caught';
  const best = useBestScore(bestScore, isOver);
  useEffect(() => {
    if (isOver) onNightOver?.(session);
  }, [isOver, session, onNightOver]);
  // 夜が終わったら、結果（結末、見つかったときの一言、「この刻からもう一度」）のある画面の上から見せる
  useLayoutEffect(() => {
    if (isOver && window.scrollY > 0) window.scrollTo(0, 0);
  }, [isOver]);
  // 図鑑文は、閉じた手番のあいだだけ隠す（次に新しく見覚えたら、また出す）
  const [closedAt, setClosedAt] = useState<string | undefined>(undefined);
  const turnKey = `${session.playId}:${session.turns.length}`;
  const notes = closedAt === turnKey ? [] : session.newlyMemorized;
  const nextHour = status === 'hour-cleared' ? HOUR_RULES[boards[hourIndex + 1].hour] : undefined;

  // 盤面へ戻ったら、場面からなら刻の告げへ、屏風からなら元の位置と押したボタンへ戻す
  const hourLabelRef = useRef<HTMLParagraphElement>(null);
  const nightByobuRef = useRef<HTMLButtonElement>(null);
  const byobuButtonRef = useRef<HTMLButtonElement>(null);
  const previousView = useRef<View>(BOARD_VIEW);
  useLayoutEffect(() => {
    const from = previousView.current;
    previousView.current = view;
    if (view.kind !== 'board' || from.kind === 'board') return;
    if (from.kind === 'byobu') {
      if (from.scrollY > 0) window.scrollTo(0, from.scrollY);
      (nightByobuRef.current ?? byobuButtonRef.current)?.focus({ preventScroll: true });
    } else {
      hourLabelRef.current?.focus();
    }
  }, [view]);

  const showBoard = (): void => setView(BOARD_VIEW);
  const openByobu = (): void => setView({ kind: 'byobu', scrollY: window.scrollY });
  const finishEdokoro = (then: AfterEdokoro): void => {
    showBoard();
    if (then === 'restart') restart();
    if (then === 'next-board') onNextBoard?.();
  };
  // 夜の終わりの画面を離れるとき、まだ読んでいない絵所の場面があれば、先に出す
  const leaveNight = (then: AfterEdokoro): void =>
    isOver && pendingScenes.length > 0 ? setView({ kind: 'edokoro', then }) : finishEdokoro(then);

  if (view.kind === 'hour-scene') {
    return (
      <Game data-status={status} data-hour={board.hour}>
        <SceneView scene={HOUR_SCENES[board.hour]} heading={HOUR_CALLS[board.hour]} nextLabel="辻へ出る" onNext={showBoard} />
      </Game>
    );
  }
  if (view.kind === 'edokoro' && pendingScenes.length > 0) {
    const [scene, ...rest] = pendingScenes;
    const { then } = view;
    const readUpTo = (last: EdokoroScene): void => {
      markSceneRead(last);
      if (last === pendingScenes[pendingScenes.length - 1]) finishEdokoro(then);
    };
    return (
      <Game data-status={status} data-hour={board.hour}>
        <SceneView
          scene={scene}
          heading={scene.title}
          nextLabel="次へ"
          onNext={() => readUpTo(scene)}
          skip={rest.length > 0 ? { label: '飛ばす', onSkip: () => readUpTo(rest[rest.length - 1]) } : undefined}
        />
      </Game>
    );
  }
  if (view.kind === 'byobu') {
    return (
      <Game data-status={status} data-hour={board.hour}>
        <ByobuView record={record} added={addedFans} onReadScene={markSceneRead} onClose={showBoard} />
      </Game>
    );
  }

  const ending = endingOf(game.memorized.length, record.seen.length);
  // 夜明けなら結末のすぐ下に、見つかったなら盤面とボタンの下に置く
  const nightByobu = (
    <>
      <NightByobu seen={record.seen} added={addedFans} onOpen={openByobu} buttonRef={nightByobuRef} />
      {pendingScenes.length > 0 && (
        <ActionButton type="button" onClick={() => leaveNight('result')}>
          絵所へ
        </ActionButton>
      )}
    </>
  );

  return (
    <Game data-status={status} data-hour={board.hour}>
      <HourLabel ref={hourLabelRef} tabIndex={-1} data-testid="hour">
        {HOUR_CALLS[board.hour]}（{hourIndex + 1}/{boards.length}）
      </HourLabel>
      <Status role="status">{describeStatus(status, board, game.step)}</Status>
      {nextHour && (
        <ActionButton
          type="button"
          onClick={() => {
            goToNextHour();
            setView({ kind: 'hour-scene' });
          }}
        >
          {nextHour.name}の刻へ
        </ActionButton>
      )}
      {status === 'caught' && (
        <CaughtScene>
          <Story $isBeside data-testid="caught-line" data-caught-by={session.caughtBy}>
            {session.caughtBy && CAUGHT_LINES[session.caughtBy]}
            {CAUGHT_CLOSING}
          </Story>
          <ScenePicture scene="caught" />
        </CaughtScene>
      )}
      {status === 'survived' && (
        <>
          {ending.hasPicture && (
            <EndingPicture>
              <ScenePicture scene={`ending-${ending.kind}`} />
            </EndingPicture>
          )}
          <Story data-testid="ending" data-ending={ending.kind}>
            {ending.text}
          </Story>
          {nightByobu}
        </>
      )}
      <Tally $isOver={isOver}>
        <ScoreArea>
          得点 <strong data-testid="score">{game.score}</strong>
          {isPlaying && game.streak >= 2 && <StreakCount data-testid="streak">{describeStreak(game.streak)}</StreakCount>}
        </ScoreArea>
        <MemorizedArea>
          <span aria-hidden="true">見覚え</span>
          {game.memorized.length === 0 && <span aria-hidden="true">―</span>}
          <MemorizedList aria-label="見覚えた妖怪">
            {game.memorized.map((yokai) => (
              <MemorizedFuda key={yokai} data-memorized={yokai}>
                {YOKAI_FUDA[yokai]}
              </MemorizedFuda>
            ))}
          </MemorizedList>
        </MemorizedArea>
      </Tally>
      {status === 'caught' ? (
        <RetryRow>
          <RetryButton type="button" onClick={retry}>
            この刻からもう一度
          </RetryButton>
          <RetryNote data-testid="retry-note">{RETRY_NOTE}</RetryNote>
        </RetryRow>
      ) : (
        <Charms>
          <span>
            襟の守り ×<span data-testid="collar">{game.charms.collar}</span>
          </span>
          <SongButton
            type="button"
            aria-pressed={isSongArmed}
            $armed={isSongArmed}
            disabled={!isPlaying || game.charms.song === 0}
            onClick={toggleSong}
          >
            酔ったふりの歌 ×<span data-testid="song">{game.charms.song}</span>
          </SongButton>
        </Charms>
      )}
      {/* 夜が終わったら、知らせのないときの空きを詰めて、盤面と「もう一度」を画面に収めやすくする */}
      {(!isOver || game.guarded) && (
        <Notice role="note">
          {game.guarded && <span data-testid="guarded">襟の守りが身代わりになった。</span>}
          {isSongArmed && <span data-testid="song-chant">カタシハヤ ― 次の手は、どの危険も効かない。</span>}
        </Notice>
      )}
      <Board
        board={board}
        state={game}
        focus={focus}
        gains={session.gains}
        foundCells={session.caughtCells}
        onMove={(direction) => act({ kind: 'move', direction })}
      />
      <Buttons>
        <ActionButton type="button" disabled={!isPlaying} onClick={() => act({ kind: 'wait' })}>
          どっこいしょ
        </ActionButton>
        <ActionButton type="button" onClick={() => leaveNight('restart')}>
          もう一度
        </ActionButton>
        <ActionButton type="button" onClick={() => leaveNight('next-board')}>
          別の盤面
        </ActionButton>
      </Buttons>
      {status !== 'caught' && isRetried(session) && <RetryNote data-testid="retry-note">{RETRY_NOTE}</RetryNote>}
      {status === 'caught' && nightByobu}
      {isOver && (
        <BestScore data-testid="best-score">
          {best === undefined
            ? '今夜の最善点を数えている…'
            : `今夜の最善点 ${best.score} 点。あなたは ${game.score} 点（${toPercent(game.score, best.score)}%）`}
        </BestScore>
      )}
      {isOver && best && <HourScoreTable mine={hourScoresOf(boards, session)} best={best.hours} />}
      {notes.map((yokai) => (
        <NoteCard key={yokai} data-testid="zukan-note" data-yokai={yokai}>
          <NoteFuda aria-hidden="true">{YOKAI_FUDA[yokai]}</NoteFuda>
          <NoteText>{ZUKAN_NOTES[yokai]}</NoteText>
          <CloseButton type="button" aria-label="図鑑文を閉じる" onClick={() => setClosedAt(turnKey)}>
            閉じる
          </CloseButton>
        </NoteCard>
      ))}

      <SeedLabel>
        盤面の番号 <span data-testid="seed">{seed}</span>
      </SeedLabel>
      {/* 屏風のボタンは、盤面の下のボタン3つを1段に保つため、ここに置く */}
      <ActionButton ref={byobuButtonRef} type="button" onClick={openByobu}>
        屏風
      </ActionButton>
      <Legend>
        妖怪の上下左右の隣で手を終えると、形を見覚えて100点。続けて見覚えると、2手目から点が足される。朱の斜線と「×」は、次の手で危険になるマス。角丸の札は行列、四角い札は辻の妖怪。見覚えた妖怪は「!」が付き、次の手だけ上下左右の隣も危険になる。札にマウスを乗せるか長押しすると、その妖怪のぶんを破線で囲み、次の3手分の位置に数字を出す。盤面をなぞっても動ける。襟の守りは、見つかったとき1度だけ身代わりになる。酔ったふりの歌は、新しい妖怪を3体見覚えるごとに1回分もらえ、押してから打った手は危険が効かない。
      </Legend>
      {showDevLog && (
        <DevLogPanel
          logs={upsertPlayLog(repository.load(), toPlayLog(session)).filter((log) => log.turns.length > 0)}
          current={countChoices(board, game)}
        />
      )}
    </Game>
  );
};
