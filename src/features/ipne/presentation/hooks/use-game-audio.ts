/**
 * ゲーム音声管理フック
 * BGM/SE 管理・画面ごとの切り替え
 */
import { useState, useEffect, useCallback } from 'react';
import { ScreenState, ScreenStateValue } from '../../domain/types/game-state';
import { AudioSettings } from '../../domain/types/audio';
import { StageNumber } from '../../domain/types/stage';
import { enableAudio } from '../../infrastructure/audio/audio-context';
import {
  initializeAudioSettings,
  getAudioSettings,
  setMasterVolume,
  setSeVolume,
  setBgmVolume,
  toggleMute as toggleMuteAudio,
} from '../../infrastructure/audio/audio-settings';
import {
  playTitleBgm,
  playClearJingle,
  playGameOverJingle,
  stopBgm,
  playStageGameBgm,
  playBossBgm,
} from '../../infrastructure/audio/bgm';
import { playGameClearSound, playGameOverSound } from '../../infrastructure/audio/sound-effect';

/**
 * ゲーム音声管理フック
 */
export function useGameAudio(screen: ScreenStateValue, currentStage: StageNumber, isBossBattle: boolean) {
  const [audioSettings, setAudioSettings] = useState<AudioSettings>(() => initializeAudioSettings());
  const [showAudioSettings, setShowAudioSettings] = useState(false);
  const [isAudioReady, setIsAudioReady] = useState(false);

  const handleEnableAudio = useCallback(async () => {
    const success = await enableAudio();
    if (success) {
      setIsAudioReady(true);
      if (screen === ScreenState.TITLE) {
        playTitleBgm();
      }
    }
  }, [screen]);

  const handleAudioSettingsToggle = useCallback(() => {
    setShowAudioSettings(prev => !prev);
  }, []);

  const handleMasterVolumeChange = useCallback((value: number) => {
    setMasterVolume(value);
    setAudioSettings(getAudioSettings());
  }, []);

  const handleSeVolumeChange = useCallback((value: number) => {
    setSeVolume(value);
    setAudioSettings(getAudioSettings());
  }, []);

  const handleBgmVolumeChange = useCallback((value: number) => {
    setBgmVolume(value);
    setAudioSettings(getAudioSettings());
  }, []);

  const handleToggleMute = useCallback(() => {
    toggleMuteAudio();
    setAudioSettings(getAudioSettings());
  }, []);

  // 画面遷移時のBGM切り替え
  useEffect(() => {
    if (!isAudioReady) return;

    switch (screen) {
      case ScreenState.TITLE:
        playTitleBgm();
        break;
      case ScreenState.STAGE_CLEAR:
        stopBgm();
        playClearJingle();
        break;
      case ScreenState.FINAL_CLEAR:
        stopBgm();
        playClearJingle();
        playGameClearSound();
        break;
      case ScreenState.STAGE_STORY:
      case ScreenState.STAGE_REWARD:
        stopBgm();
        break;
      case ScreenState.DYING:
        stopBgm();
        break;
      case ScreenState.GAME_OVER:
        playGameOverJingle();
        playGameOverSound();
        break;
      default:
        break;
    }
    return () => { stopBgm(); };
  }, [screen, isAudioReady, currentStage]);

  // ゲーム中の BGM。ボス戦の間だけボスの曲にする（止めるのは上の画面遷移の処理）
  useEffect(() => {
    if (!isAudioReady || screen !== ScreenState.GAME) return;
    if (isBossBattle) {
      playBossBgm();
    } else {
      playStageGameBgm(currentStage);
    }
  }, [screen, isAudioReady, currentStage, isBossBattle]);

  return {
    audioSettings,
    showAudioSettings,
    isAudioReady,
    handleEnableAudio,
    handleAudioSettingsToggle,
    handleMasterVolumeChange,
    handleSeVolumeChange,
    handleBgmVolumeChange,
    handleToggleMute,
  };
}
