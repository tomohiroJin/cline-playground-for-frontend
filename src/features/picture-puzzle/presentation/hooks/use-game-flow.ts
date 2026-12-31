/**
 * ゲームフロー制御フック
 *
 * ゲームのフェーズ管理（開始・完成・リセット・終了）を担当する。
 * スコア計算・保存はユースケース経由で行う。
 */
import { useAtom, useSetAtom } from 'jotai';
import { useCallback, useEffect, useRef } from 'react';
import {
  gamePhaseAtom,
  selectedImageUrlAtom,
  selectedImageSizeAtom,
  gameScoreAtom,
  isBestScoreAtom,
  gameElapsedTimeAtom,
  puzzleDivisionAtom,
  puzzleStartTimeAtom,
  puzzleSeedAtom,
} from '../store/game-atoms';
import {
  emptyPanelClicksAtom,
  hintModeEnabledAtom,
  hintUsedAtom,
  videoPlaybackEnabledAtom,
  videoUrlAtom,
} from '../store/ui-atoms';
import { usePuzzleGame } from './use-puzzle-game';
import { completePuzzleUseCase } from '../../application/use-cases/complete-puzzle';
import { PuzzleRecordStorage, TotalClearsStorage } from '../../application/ports/storage-port';
import { extractImageName } from '../utils/extract-image-name';
import { PuzzleScore } from '../../domain/types';
import { UnlockProgress } from '../../domain/theme/theme-unlock-service';
import { calculateCorrectRate } from '../../domain/puzzle/aggregates/puzzle-board';

/** ゲームフロー制御フックのオプション（DI 用） */
export interface UseGameFlowOptions {
  readonly recordStorage: PuzzleRecordStorage;
  readonly totalClearsStorage: TotalClearsStorage;
  /** 完成して記録した後に1回だけ呼ばれる（遊び方ごとの記録に使う） */
  readonly onComplete?: (result: {
    imageId: string;
    score: PuzzleScore;
    /** この完成を記録する前の進み具合 */
    before: UnlockProgress;
  }) => void;
}

/**
 * ゲームフロー制御フック
 *
 * @param options ストレージの注入（DIP: ポート経由で依存）
 */
export const useGameFlow = (options: UseGameFlowOptions) => {
  const { recordStorage, totalClearsStorage } = options;

  const [gamePhase, setGamePhase] = useAtom(gamePhaseAtom);
  const [imageUrl, setImageUrl] = useAtom(selectedImageUrlAtom);
  const [imageSize, setImageSize] = useAtom(selectedImageSizeAtom);
  const [division, setDivision] = useAtom(puzzleDivisionAtom);
  const [score, setScore] = useAtom(gameScoreAtom);
  const [isBestScore, setIsBestScore] = useAtom(isBestScoreAtom);
  const [elapsedTime, setElapsedTime] = useAtom(gameElapsedTimeAtom);
  const [startTime, setStartTime] = useAtom(puzzleStartTimeAtom);
  const [seed, setSeed] = useAtom(puzzleSeedAtom);
  const [emptyPanelClicks, setEmptyPanelClicks] = useAtom(emptyPanelClicksAtom);
  const [hintUsed, setHintUsed] = useAtom(hintUsedAtom);
  const [hintModeEnabled, setHintModeEnabled] = useAtom(hintModeEnabledAtom);

  const setVideoPlaybackEnabled = useSetAtom(videoPlaybackEnabledAtom);
  const setVideoUrl = useSetAtom(videoUrlAtom);

  const { boardState, initialize, move, reset, completeForDebug } = usePuzzleGame();

  // 完成したままページを離れて戻ったとき、同じ完成をもう一度数えないよう、今の状態から始める
  const prevCompletedRef = useRef(boardState?.isCompleted ?? false);
  const onCompleteRef = useRef(options.onComplete);
  onCompleteRef.current = options.onComplete;
  // 完成時の Effect で最新値を参照するための Ref（依存配列から除外するため）
  const elapsedTimeRef = useRef(elapsedTime);
  elapsedTimeRef.current = elapsedTime;

  // タイマー: ゲーム開始後、完了するまで毎秒経過時間を更新
  useEffect(() => {
    if (!startTime || boardState?.isCompleted) return;

    const intervalId = setInterval(() => {
      const elapsed = Math.floor((Date.now() - startTime) / 1000);
      setElapsedTime(elapsed);
    }, 1000);

    return () => clearInterval(intervalId);
  }, [startTime, boardState?.isCompleted, setElapsedTime]);

  // パズル完成時にスコアを計算し記録する
  useEffect(() => {
    if (boardState?.isCompleted && !prevCompletedRef.current) {
      const imageId = imageUrl ? extractImageName(imageUrl) : 'unknown';
      const before: UnlockProgress = {
        totalClears: totalClearsStorage.get(),
        records: recordStorage.getAll(),
      };
      const result = completePuzzleUseCase({
        imageId,
        actualMoves: boardState.moveCount,
        elapsedSeconds: elapsedTimeRef.current,
        hintUsed,
        division: boardState.division,
        recordStorage,
        totalClearsStorage,
      });
      setScore(result.score);
      setIsBestScore(result.isBestScore);
      onCompleteRef.current?.({ imageId, score: result.score, before });
    }
    prevCompletedRef.current = boardState?.isCompleted ?? false;
  }, [boardState?.isCompleted, boardState?.moveCount, boardState?.division, hintUsed, imageUrl, recordStorage, totalClearsStorage, setScore, setIsBestScore]);

  /** ヒントモードのトグル */
  const toggleHintMode = useCallback(() => {
    setHintModeEnabled(prev => {
      // ヒントを有効化する場合、使用フラグを立てる（スコア計算のペナルティ用）
      if (!prev) setHintUsed(true);
      return !prev;
    });
  }, [setHintModeEnabled, setHintUsed]);

  /** 画像を選択する */
  const handleImageSelect = useCallback(
    (url: string, width: number, height: number) => {
      setImageUrl(url);
      setImageSize({ width, height });
    },
    [setImageUrl, setImageSize]
  );

  /** 画像の選択を外す */
  const clearImage = useCallback(() => {
    setImageUrl(null);
    setImageSize(null);
  }, [setImageUrl, setImageSize]);

  /** 難易度を変更する */
  const handleDifficultyChange = useCallback(
    (newDivision: number) => {
      setDivision(newDivision);
    },
    [setDivision]
  );

  /** 前の回の成績と表示の状態を、次の回へ持ち越さないよう戻す */
  const resetRound = useCallback(() => {
    setScore(null);
    setIsBestScore(false);
    setEmptyPanelClicks(0);
    setHintModeEnabled(false);
    setVideoPlaybackEnabled(false);
    setVideoUrl(null);
    setElapsedTime(0);
    setStartTime(Date.now());
  }, [setScore, setIsBestScore, setEmptyPanelClicks, setHintModeEnabled, setVideoPlaybackEnabled, setVideoUrl, setElapsedTime, setStartTime]);

  /** ゲームを開始する（options で難易度・シードを明示注入可能） */
  const handleStartGame = useCallback(
    (options?: { division?: number; seed?: number }) => {
      const startDivision = options?.division ?? division;
      resetRound();
      if (options?.division !== undefined) {
        setDivision(options.division);
      }
      setSeed(options?.seed ?? null);
      initialize(startDivision, options?.seed);
      setGamePhase('playing');
    },
    [initialize, resetRound, division, setDivision, setSeed, setGamePhase]
  );

  /** ピースを移動する */
  const handlePieceMove = useCallback(
    (pieceId: number) => {
      move(pieceId);
    },
    [move]
  );

  /** ゲームをリセットする（シード付きで始めたときは同じ配置、それ以外は新しい配置） */
  const handleResetGame = useCallback(() => {
    resetRound();
    prevCompletedRef.current = false;
    reset(division, seed ?? undefined);
  }, [reset, resetRound, division, seed]);

  /** ゲームを終了する */
  const handleEndGame = useCallback(() => {
    setGamePhase('setup');
  }, [setGamePhase]);

  /** 空パネルクリック */
  const handleEmptyPanelClick = useCallback(() => {
    if (!boardState?.isCompleted) {
      setEmptyPanelClicks(prev => prev + 1);
    }
  }, [boardState?.isCompleted, setEmptyPanelClicks]);

  // ドメインから正解率を導出
  const correctRate = boardState ? calculateCorrectRate(boardState) : 0;

  return {
    gamePhase,
    setGamePhase,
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
  };
};
