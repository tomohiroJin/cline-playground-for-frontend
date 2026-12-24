import type { AudioPort } from '../application/ports/audio-port';

/** 呼ばれ方だけを記録する音の口 */
export const createAudioPortStub = (): jest.Mocked<AudioPort> => ({
  play: jest.fn(),
  playSpatial: jest.fn(),
  updateBGM: jest.fn(),
});
