/**
 * 一時停止フック
 *
 * ゲーム画面に重ねて出すもの（強化の選択・ヘルプ・一時停止・チュートリアル）の開閉と、
 * そのどれかが開いている間に時間を止める処理をまとめる。
 */
import { useCallback, useLayoutEffect, useState } from 'react';
import { ScreenState, ScreenStateValue } from '../../domain/types/game-state';
import { PausableClock } from '../../infrastructure/clock/pausable-clock';
import { isTutorialCompleted, completeTutorial } from '../../infrastructure/storage/record-storage';

export function usePause(screen: ScreenStateValue, clock: PausableClock, hasLevelPoints: boolean) {
  const [showLevelUpModal, setShowLevelUpModal] = useState(false);
  const [showHelp, setShowHelp] = useState(false);
  const [showPauseMenu, setShowPauseMenu] = useState(false);
  const [showTutorial, setShowTutorial] = useState(false);

  const isPlaying = screen === ScreenState.GAME;
  const isChoosing = showLevelUpModal && hasLevelPoints;
  const isPaused = isPlaying && (isChoosing || showHelp || showPauseMenu || showTutorial);

  useLayoutEffect(() => {
    if (isPaused) clock.pause();
    else clock.resume();
  }, [isPaused, clock]);

  /** まだ見ていない人にだけチュートリアルを出す */
  const startTutorialIfNeeded = useCallback(() => {
    setShowTutorial(!isTutorialCompleted());
  }, []);

  const handleTutorialFinish = useCallback(() => {
    completeTutorial();
    setShowTutorial(false);
  }, []);

  const handleHelpToggle = useCallback(() => {
    // 強化の選択とチュートリアルの上には重ねない
    if (!isPlaying || isChoosing || showTutorial) return;
    setShowHelp(prev => !prev);
  }, [isPlaying, isChoosing, showTutorial]);

  /** いちばん手前に開いているものを閉じる。何も開いていなければ一時停止する */
  const handlePauseToggle = useCallback(() => {
    if (!isPlaying) return;
    if (showTutorial) handleTutorialFinish();
    else if (showHelp) setShowHelp(false);
    else if (isChoosing) setShowLevelUpModal(false);
    else setShowPauseMenu(prev => !prev);
  }, [isPlaying, showTutorial, showHelp, isChoosing, handleTutorialFinish]);

  return {
    isPaused,
    showLevelUpModal, setShowLevelUpModal,
    showHelp, setShowHelp,
    showPauseMenu,
    showTutorial,
    startTutorialIfNeeded,
    handleTutorialFinish,
    handleHelpToggle,
    handlePauseToggle,
  };
}
