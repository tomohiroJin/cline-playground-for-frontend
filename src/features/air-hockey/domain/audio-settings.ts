// 音量設定の型定義
export type AudioSettings = {
  bgmVolume: number;  // 0〜100
  seVolume: number;    // 0〜100
  muted: boolean;
};

// デフォルト設定
export const DEFAULT_AUDIO_SETTINGS: AudioSettings = {
  bgmVolume: 50,
  seVolume: 50,
  muted: false,
};
