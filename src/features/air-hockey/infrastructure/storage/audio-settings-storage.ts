/**
 * 音量設定の保存・読み込み
 */
import { DEFAULT_AUDIO_SETTINGS, type AudioSettings } from '../../domain/audio-settings';

const STORAGE_KEY = 'air_hockey_audio_settings';

/**
 * 音量設定を localStorage から読み込む
 */
export const loadAudioSettings = (): AudioSettings => {
  try {
    const data = localStorage.getItem(STORAGE_KEY);
    if (!data) return { ...DEFAULT_AUDIO_SETTINGS };
    return JSON.parse(data) as AudioSettings;
  } catch {
    return { ...DEFAULT_AUDIO_SETTINGS };
  }
};

/**
 * 音量設定を localStorage に保存する
 */
export const saveAudioSettings = (settings: AudioSettings): void => {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
};
