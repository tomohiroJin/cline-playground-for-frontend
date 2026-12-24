// AudioPort の Web Audio API 実装（soundEngine のアダプター）

import type { AudioPort, SfxType, WallStage } from '../../application/ports/audio-port';
import { soundEngine } from './sound-engine';

/** SfxType → soundEngine メソッドのマッピング */
const SFX_MAP: Record<SfxType, () => void> = {
  collision: () => soundEngine.collision(),
  lap: () => soundEngine.lap(),
  countdown: () => soundEngine.countdown(),
  go: () => soundEngine.go(),
  finish: () => soundEngine.finish(),
  finalLap: () => soundEngine.finalLap(),
  checkpoint: () => soundEngine.checkpoint(),
  driftStart: () => soundEngine.driftStart(),
  driftBoost: () => soundEngine.driftBoost(),
  heatMax: () => soundEngine.heatMax(),
  heatBoost: () => soundEngine.heatBoost(),
  cardSelect: () => {}, // カード選択音は用意していない
};

/** soundEngine を AudioPort として公開するアダプター */
export const createWebAudioEngine = (): AudioPort => ({
  startEngine: () => soundEngine.startEngine(),
  updateEngine: (speed: number) => soundEngine.updateEngine(speed),
  stopEngine: () => soundEngine.stopEngine(),
  playSfx: (type: SfxType) => SFX_MAP[type](),
  playWallHit: (stage: WallStage) => soundEngine.wallStaged(stage),
  cleanup: () => soundEngine.cleanup(),
});
