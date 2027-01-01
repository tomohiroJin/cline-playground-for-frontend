/**
 * 画面の合図（cue）に合わせて音を鳴らす。入・切を保存し、画面が隠れたり離れたりしたら止める。
 */
import { useCallback, useEffect, useLayoutEffect, useState } from 'react';
import { createSoundPlayer } from '../infrastructure/sound/sound-player';
import { readSoundEnabled, writeSoundEnabled } from '../infrastructure/sound-storage';
import type { Cue } from './game-reducer';

/** 鳴らす許可のもとになる操作。指での操作は、離したときに許可が下りるブラウザもあるので、両方を見る */
const GESTURES = ['pointerdown', 'pointerup', 'keydown', 'click'] as const;

export const useSound = (cue: Cue): { readonly enabled: boolean; readonly toggle: () => void } => {
  const [enabled, setEnabled] = useState(() => readSoundEnabled());
  const [player] = useState(() => createSoundPlayer(enabled));

  useLayoutEffect(() => {
    const haltIfHidden = () => {
      if (document.visibilityState === 'hidden') player.halt();
    };
    // 画面の側の処理より先に鳴らせる状態にするため、外側から順に届く段（capture）で受ける
    GESTURES.forEach((type) => window.addEventListener(type, player.unlock, true));
    document.addEventListener('visibilitychange', haltIfHidden);
    window.addEventListener('pagehide', player.halt);
    return () => {
      GESTURES.forEach((type) => window.removeEventListener(type, player.unlock, true));
      document.removeEventListener('visibilitychange', haltIfHidden);
      window.removeEventListener('pagehide', player.halt);
      player.dispose();
    };
  }, [player]);

  useEffect(() => {
    if (cue.id > 0) player.play(cue.sounds);
  }, [player, cue]);

  const toggle = useCallback(() => {
    const next = !enabled;
    setEnabled(next);
    writeSoundEnabled(next);
    player.setEnabled(next);
    if (!next) return;
    // 入にしたことが分かるように、ひとつ鳴らす
    player.unlock();
    player.play(['riddle']);
  }, [enabled, player]);

  return { enabled, toggle };
};
