import React, { useState, useEffect, useRef } from 'react';
import { useAtom } from 'jotai';
import {
  PuzzlePageContainer,
  Instructions,
  InstructionsTitle,
  InstructionsList,
  BackToTitleButton,
} from './PuzzlePage.styles';
import ClearHistoryList from './components/ClearHistoryList';
import { getClearHistory, ClearHistory } from '../infrastructure/storage/clear-history-store';
import { migrateClearHistory } from '../infrastructure/storage/migrate-clear-history';
import { PuzzleRecord, ThemeId } from '../domain/types';
import { SetupSectionComponent } from './components/SetupSection';
import { GameSectionComponent } from './components/GameSection';
import { useGameFlow } from './hooks/use-game-flow';
import { LocalPuzzleRecordStorage } from '../infrastructure/storage/puzzle-records-store';
import { LocalTotalClearsStorage } from '../infrastructure/storage/total-clears-store';
import TitleScreen from './components/TitleScreen';
import CollectionView from './components/CollectionView';
import { themes } from '../domain/theme/themes';
import { decideNextStep, findLatestArtwork } from '../domain/collection/next-step';
import { LocalDailyRecordStorage } from '../infrastructure/storage/daily-records-store';
import { LocalMedalStorage } from '../infrastructure/storage/medal-store';
import { LocalKeptThemesStorage } from '../infrastructure/storage/kept-themes-store';
import {
  DailyRecordStorage,
  KeptThemesStorage,
  MedalStorage,
  PuzzleRecordStorage,
  TotalClearsStorage,
} from '../application/ports/storage-port';
import { selectDailyPuzzle } from '../application/use-cases/select-daily-puzzle';
import { DailyStatus, getDailyStatus } from '../application/use-cases/get-daily-status';
import { keepUnlockedThemes } from '../application/use-cases/keep-unlocked-themes';
import { recordDailyClear } from '../application/use-cases/record-daily-clear';
import { recordChallengeMedal } from '../application/use-cases/record-challenge-medal';
import { dateStringToSeed } from '../domain/puzzle/value-objects/seed';
import { getImageSize } from '../infrastructure/image/get-image-size';
import { evaluateChallenge, MedalRecord } from '../domain/puzzle/services/challenge-evaluator';
import { ChallengeBanner, DailyBanner } from './components/ModeBanner';
import { dailyDateAtom, nextStepAtom, PuzzleMode, puzzleModeAtom } from './store/game-atoms';
import { toDateKey } from './utils/date-key';

/** デフォルトのストレージインスタンス（コンポーネント外で生成してリレンダリングを防ぐ） */
const defaultRecordStorage = new LocalPuzzleRecordStorage();
const defaultTotalClearsStorage = new LocalTotalClearsStorage();
const defaultDailyRecordStorage = new LocalDailyRecordStorage();
const defaultMedalStorage = new LocalMedalStorage();
const defaultKeptThemesStorage = new LocalKeptThemesStorage();

interface PuzzlePageProps {
  /** パズル記録ストレージ（テスト時のモック差し替え用） */
  readonly recordStorage?: PuzzleRecordStorage;
  /** 累計クリア数ストレージ（テスト時のモック差し替え用） */
  readonly totalClearsStorage?: TotalClearsStorage;
  /** 「本日の一枚」の記録ストレージ（テスト時のモック差し替え用） */
  readonly dailyRecordStorage?: DailyRecordStorage;
  /** 鑑定メダルのストレージ（テスト時のモック差し替え用） */
  readonly medalStorage?: MedalStorage;
  /** 条件が変わる前に解放していたテーマのストレージ（テスト時のモック差し替え用） */
  readonly keptThemesStorage?: KeptThemesStorage;
}

/**
 * パズルゲームページコンポーネント
 */
const PuzzlePage: React.FC<PuzzlePageProps> = ({
  recordStorage = defaultRecordStorage,
  totalClearsStorage = defaultTotalClearsStorage,
  dailyRecordStorage = defaultDailyRecordStorage,
  medalStorage = defaultMedalStorage,
  keptThemesStorage = defaultKeptThemesStorage,
}) => {
  // タイトル画面の状態
  const [showTitle, setShowTitle] = useState(true);
  const [debugMode, setDebugMode] = useState(false);
  // 収蔵目録（コレクション画面）の表示状態
  const [showCollection, setShowCollection] = useState(false);
  // 現在のモード（通常 / 本日の一枚 / 鑑定チャレンジ）
  // 盤面と同じく、ページを離れて戻っても続きから遊べるよう atom に持つ
  const [mode, setMode] = useAtom(puzzleModeAtom);
  const [dailyDate, setDailyDate] = useAtom(dailyDateAtom);

  // クリア履歴の状態
  const [clearHistory, setClearHistory] = useState<ClearHistory[]>([]);
  const [puzzleRecords, setPuzzleRecords] = useState<PuzzleRecord[]>([]);
  const [totalClears, setTotalClears] = useState(0);
  const [keptThemeIds, setKeptThemeIds] = useState<ThemeId[]>([]);
  const [medals, setMedals] = useState<MedalRecord[]>([]);
  const [dailyStatus, setDailyStatus] = useState<DailyStatus>();
  // 完成したときに添えるひとこと
  const [completionNote, setCompletionNote] = useState<string>();
  const [nextStep, setNextStep] = useAtom(nextStepAtom);

  // 新しいゲームフロー制御フック
  const {
    gamePhase,
    imageUrl,
    imageSize,
    division,
    boardState,
    elapsedTime,
    score,
    isBestScore,
    hintModeEnabled,
    correctRate,
    emptyPanelClicks,
    toggleHintMode,
    handleImageSelect,
    clearImage,
    handleDifficultyChange,
    handleStartGame,
    handlePieceMove,
    handleResetGame,
    handleEndGame,
    handleEmptyPanelClick,
    completeForDebug,
  } = useGameFlow({
    recordStorage,
    totalClearsStorage,
    onComplete: ({ imageId, score: result, before }) => {
      setNextStep(
        decideNextStep({
          themes,
          imageId,
          before: { ...before, keptThemeIds },
          after: {
            totalClears: totalClearsStorage.get(),
            records: recordStorage.getAll(),
            keptThemeIds,
          },
        })
      );
      if (mode === 'daily' && dailyDate) {
        const { streak } = recordDailyClear(
          { date: dailyDate, imageId, score: result },
          dailyRecordStorage
        );
        setCompletionNote(`本日の一枚を達成。連続 ${streak}日`);
      } else if (mode === 'challenge') {
        recordChallengeMedal(imageId, result, medalStorage);
        setCompletionNote('獲得したメダルは収蔵目録に残ります（難易度ごとに一番上のもの）');
      } else {
        setCompletionNote(undefined);
      }
    },
  });

  const gameStarted = gamePhase === 'playing';

  // 設定画面を下までスクロールして始めても、盤面が画面に入るようにする
  const pageRef = useRef<HTMLDivElement>(null);
  const boardVisible = gameStarted && !showTitle;
  useEffect(() => {
    // jsdom には scrollIntoView が無い
    if (boardVisible) pageRef.current?.scrollIntoView?.();
  }, [boardVisible]);

  /** タイトルから遊び方を選んで進む。別の遊び方の途中だった盤面は終わらせる */
  const enterMode = (next: PuzzleMode) => {
    if (mode !== next) {
      handleEndGame();
      if (mode === 'daily') clearImage();
    }
    setMode(next);
    setShowTitle(false);
  };

  /** 作品を読み込んでから、設定画面を通らずに始める */
  const startArtwork = async (filename: string, start: () => void) => {
    const url = `${window.location.origin}/images/default/${filename}`;
    try {
      const { width, height } = await getImageSize(url);
      handleImageSelect(url, width, height);
      start();
    } catch (err) {
      console.error('作品の読み込みに失敗しました:', err);
    }
  };

  const handleStartDaily = () => {
    const today = toDateKey(new Date());
    const seed = dateStringToSeed(today);
    const daily = selectDailyPuzzle(themes, seed);
    return startArtwork(daily.filename, () => {
      setMode('daily');
      setDailyDate(today);
      setShowTitle(false);
      handleStartGame({ division: daily.division, seed });
    });
  };

  /** 結果から次の作品を始める。難易度は同じまま。「本日の一枚」の次は通常の遊び方にする */
  const handleStartNext = () => {
    if (!nextStep?.artwork) return undefined;
    return startArtwork(nextStep.artwork.filename, () => {
      if (mode === 'daily') setMode('normal');
      handleStartGame();
    });
  };

  /** タイトルへ戻る */
  const backToTitle = () => {
    handleEndGame();
    // 「本日の一枚」の作品は、まだ開いていない展示室のこともある。通常の設定へ持ち越さない
    if (mode === 'daily') clearImage();
    setMode('normal');
    setShowTitle(true);
  };

  // 初回マウント時にデータマイグレーション実行
  useEffect(() => {
    migrateClearHistory();
    setKeptThemeIds(keepUnlockedThemes(keptThemesStorage, totalClearsStorage));
  }, [keptThemesStorage, totalClearsStorage]);

  // ゲームの状態が変わったときにクリア履歴を更新
  // 記録・累計クリア数の読み取りは書き込みと同じポート経由に統一する（単一の真実源）
  useEffect(() => {
    const history = getClearHistory();
    setClearHistory(history);
    setPuzzleRecords(recordStorage.getAll());
    setTotalClears(totalClearsStorage.get());
    setMedals(medalStorage.getAll());
    setDailyStatus(getDailyStatus(themes, toDateKey(new Date()), dailyRecordStorage));
  }, [gameStarted, showTitle, recordStorage, totalClearsStorage, medalStorage, dailyRecordStorage]);

  // 鑑定チャレンジの今回の判定（これまでの最高は medalStorage に残る）
  const challengeMedal =
    mode === 'challenge' && score
      ? evaluateChallenge({
          elapsedSeconds: score.elapsedTime,
          actualMoves: score.moveCount,
          division: score.division,
        })
      : undefined;

  const playingDivision = boardState?.division ?? division;
  const gameBanner =
    mode === 'daily' && dailyDate ? (
      <DailyBanner date={dailyDate} division={playingDivision} />
    ) : mode === 'challenge' ? (
      <ChallengeBanner
        division={playingDivision}
        progress={{
          moves: boardState?.moveCount ?? 0,
          seconds: elapsedTime,
          completed: boardState?.isCompleted ?? false,
        }}
      />
    ) : undefined;

  return (
    <PuzzlePageContainer ref={pageRef}>
      {showCollection ? (
        <CollectionView
          themes={themes}
          records={puzzleRecords}
          totalClears={totalClears}
          medals={medals}
          keptThemeIds={keptThemeIds}
          onBack={() => setShowCollection(false)}
        />
      ) : showTitle ? (
        <TitleScreen
          onStart={() => enterMode('normal')}
          onDebugActivate={() => setDebugMode(true)}
          onOpenCollection={() => setShowCollection(true)}
          onStartDaily={handleStartDaily}
          onStartChallenge={() => enterMode('challenge')}
          dailyStatus={dailyStatus}
          latestArtwork={findLatestArtwork(themes, puzzleRecords)}
        />
      ) : !gameStarted ? (
        <SetupSectionComponent
          handleImageSelect={handleImageSelect}
          handleDifficultyChange={handleDifficultyChange}
          handleStartGame={() => handleStartGame()}
          imageUrl={imageUrl}
          originalImageSize={imageSize}
          division={division}
          records={puzzleRecords}
          totalClears={totalClears}
          keptThemeIds={keptThemeIds}
          banner={mode === 'challenge' ? <ChallengeBanner division={division} /> : undefined}
        />
      ) : (
        <GameSectionComponent
          imageUrl={imageUrl}
          originalImageSize={imageSize}
          pieces={boardState ? [...boardState.pieces] : []}
          division={playingDivision}
          elapsedTime={elapsedTime}
          completed={boardState?.isCompleted ?? false}
          hintModeEnabled={hintModeEnabled}
          emptyPosition={boardState?.emptyPosition ?? { row: 0, col: 0 }}
          moveCount={boardState?.moveCount ?? 0}
          correctRate={correctRate}
          score={score}
          isBestScore={isBestScore}
          challengeMedal={challengeMedal}
          handlePieceMove={handlePieceMove}
          handleResetGame={handleResetGame}
          toggleHintMode={toggleHintMode}
          handleEmptyPanelClick={handleEmptyPanelClick}
          handleEndGame={mode === 'daily' ? backToTitle : handleEndGame}
          exitLabel={mode === 'daily' ? 'タイトルに戻る' : undefined}
          banner={gameBanner}
          completionNote={completionNote}
          nextStep={nextStep}
          onStartNext={handleStartNext}
          emptyPanelClicks={emptyPanelClicks}
          onCompletePuzzleForDebug={completeForDebug}
          debugMode={debugMode}
        />
      )}
      {!showTitle && !showCollection && (
        <>
          <Instructions>
            <InstructionsTitle>遊び方</InstructionsTitle>
            <InstructionsList>
              <li>デフォルト画像から選択して、難易度を選択します。</li>
              <li>「パズルを開始」ボタンをクリックすると、パズルが始まります。</li>
              <li>空白の隣にあるピースをクリックすると、そのピースが空白の位置に移動します。</li>
              <li>すべてのピースを正しい位置に戻すと、パズルが完成します。完成した絵は、結果の「この絵を動かす」で動き出します。</li>
              <li>「ヒントを表示」ボタンをクリックすると、完成した絵の見本が盤面のそばに出ます。使うと鑑定評価が少し下がります。</li>
              <li>「本日の一枚」は日替わりの1問です。やり直しても同じ配置で、解いた日が続くと連続日数が伸びます。</li>
              <li>「鑑定チャレンジ」は、手数と時間の条件でメダルを狙います。獲得したメダルは収蔵目録に残ります。</li>
            </InstructionsList>
          </Instructions>

          {/* クリア履歴・ベストスコアの表示 */}
          {!gameStarted && <BackToTitleButton onClick={backToTitle}>タイトルに戻る</BackToTitleButton>}
          {!gameStarted && <ClearHistoryList history={clearHistory} records={puzzleRecords} />}
        </>
      )}
    </PuzzlePageContainer>
  );
};

export default PuzzlePage;
