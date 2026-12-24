/**
 * 原始進化録 - PRIMAL PATH - useAudio フック
 *
 * audioEngine + bgmEngine のライフサイクル管理
 */
import { useRef, useCallback } from 'react';
import type { SfxType } from '../../domain/types/common';
import type { BgmType } from '../../infrastructure/sound-data';
import { audioEngine, bgmEngine } from '../../infrastructure/audio';

/** オーディオ管理フック */
export function useAudio() {
  const initialized = useRef(false);

  const init = useCallback(() => {
    if (!initialized.current) {
      audioEngine.init();
      initialized.current = true;
    }
  }, []);

  const playSfx = useCallback((type: SfxType) => {
    audioEngine.play(type);
  }, []);

  const playBgm = useCallback((type: BgmType) => {
    bgmEngine.play(type);
  }, []);

  const stopBgm = useCallback(() => {
    bgmEngine.stop();
  }, []);

  const setBgmVolume = useCallback((v: number) => {
    bgmEngine.setVolume(v);
  }, []);

  const setSfxVolume = useCallback((v: number) => {
    audioEngine.setSfxVolume(v);
  }, []);

  const cleanup = useCallback(() => {
    audioEngine.cleanup();
  }, []);

  return { init, playSfx, playBgm, stopBgm, setBgmVolume, setSfxVolume, cleanup };
}
