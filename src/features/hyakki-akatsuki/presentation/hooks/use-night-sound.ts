/**
 * 夜の音の入・切と、鳴らしてよいとき（最初に押したあと、画面が見えているあいだ）を、ページにつなぐ。
 * ページを離れると、すべて止めて片付ける。
 */
import { useCallback, useEffect, useLayoutEffect, useState } from 'react';
import type { NightSound, SoundChoiceRepository } from '../../application/night-sound';
import { createSoundEngine } from '../../infrastructure/sound-engine';

/** まだ選んでいない人の入・切。サイトのほかのゲームと同じく、入から始める */
const IS_ON_BY_DEFAULT = true;

/** ブラウザが「操作した」とみなす合図。盤面のなぞりは、指を離したときに当たる */
const GESTURES = ['pointerup', 'touchend', 'click', 'keydown'] as const;

export const useNightSound = (
  choices: SoundChoiceRepository
): { readonly sound: NightSound; readonly isOn: boolean; readonly toggle: () => void } => {
  const [engine] = useState(createSoundEngine);
  const [isOn, setIsOn] = useState(() => choices.load() ?? IS_ON_BY_DEFAULT);

  useLayoutEffect(() => engine.setOn(isOn), [engine, isOn]);

  const toggle = useCallback((): void => {
    choices.save(!isOn);
    setIsOn(!isOn);
    // 入れたときは、その操作のうちに音の準備をする（あとからでは、ブラウザが鳴らさせない）
    engine.setOn(!isOn);
    engine.unlock();
  }, [engine, choices, isOn]);

  useLayoutEffect(() => {
    const followVisibility = (): void => (document.visibilityState === 'hidden' ? engine.pause() : engine.resume());
    GESTURES.forEach((gesture) => window.addEventListener(gesture, engine.unlock, { capture: true, passive: true }));
    document.addEventListener('visibilitychange', followVisibility);
    return () => {
      GESTURES.forEach((gesture) => window.removeEventListener(gesture, engine.unlock, { capture: true }));
      document.removeEventListener('visibilitychange', followVisibility);
    };
  }, [engine]);

  useEffect(() => () => engine.dispose(), [engine]);

  return { sound: engine, isOn, toggle };
};
