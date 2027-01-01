/**
 * 音の入・切を localStorage に置く。
 * 屏風と記録（hyakki-akatsuki:v1）の形は変えず、別のキーに分ける。読めない・書けない環境でも、ゲームは止めない。
 */
import { parseSoundChoice } from '../application/night-sound';
import type { SoundChoiceRepository } from '../application/night-sound';

/** ゲームの保存キー `hyakki-akatsuki:v1` の配下 */
export const SOUND_KEY = 'hyakki-akatsuki:v1:sound';

export const soundStorage: SoundChoiceRepository = {
  load: () => {
    try {
      return parseSoundChoice(JSON.parse(localStorage.getItem(SOUND_KEY) ?? 'null'));
    } catch {
      return undefined;
    }
  },
  save: (isOn) => {
    try {
      localStorage.setItem(SOUND_KEY, JSON.stringify({ on: isOn }));
    } catch {
      // 保存できない環境（容量切れ、保存の禁止）でも、ゲームは止めない
    }
  },
};
