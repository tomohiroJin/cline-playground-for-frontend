/**
 * 音量設定の保存・読み込み
 */
import { DEFAULT_AUDIO_SETTINGS, type AudioSettings } from '../../domain/audio-settings';

const STORAGE_KEY = 'air_hockey_audio_settings';

/** 型ガード: AudioSettings の構造を検証する */
const isAudioSettings = (value: unknown): value is AudioSettings => {
  if (typeof value !== 'object' || value === null) return false;
  const candidate = value as Record<string, unknown>;
  return (
    typeof candidate.bgmVolume === 'number' &&
    typeof candidate.seVolume === 'number' &&
    typeof candidate.muted === 'boolean'
  );
};

/**
 * 音量設定を localStorage から読み込む（形の違うデータは初期値に戻す）
 */
export const loadAudioSettings = (): AudioSettings => {
  try {
    const data = localStorage.getItem(STORAGE_KEY);
    if (!data) return { ...DEFAULT_AUDIO_SETTINGS };
    const parsed: unknown = JSON.parse(data);
    return isAudioSettings(parsed) ? parsed : { ...DEFAULT_AUDIO_SETTINGS };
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
