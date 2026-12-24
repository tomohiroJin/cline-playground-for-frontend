import type { SoundName } from '../../domain/types';

/** ゲームの進行中に鳴らす音の口。実装は infrastructure/audio-service.ts */
export interface AudioPort {
  play(sound: SoundName, volume?: number): void;
  /** pan: -1.0=左, 0=中央, 1.0=右 */
  playSpatial(sound: SoundName, volume?: number, pan?: number): void;
  /** 危険度（0〜1）に合わせて BGM を変える */
  updateBGM(danger: number): void;
}
