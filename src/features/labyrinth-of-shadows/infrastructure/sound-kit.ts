/** 効果音の質感を足す部品。使えない環境では何もせず、元の音だけが鳴る */
import type { SoundName } from '../domain/types';

/** 雑音の層。freq は通す音の高さ、gain は元の音に対する大きさ */
interface NoiseLayer {
  readonly freq: number;
  readonly q: number;
  readonly duration: number;
  readonly gain: number;
}

const NOISE_LAYERS: Partial<Record<SoundName, NoiseLayer>> = {
  footstep: { freq: 420, q: 0.8, duration: 0.09, gain: 2.6 },
  sprint: { freq: 560, q: 0.8, duration: 0.1, gain: 2.6 },
  enemy: { freq: 180, q: 1.2, duration: 0.5, gain: 2.2 },
  trap: { freq: 900, q: 0.5, duration: 0.5, gain: 2 },
  door: { freq: 240, q: 0.7, duration: 1.4, gain: 3 },
  hurt: { freq: 700, q: 0.6, duration: 0.35, gain: 1.6 },
  note: { freq: 2600, q: 0.7, duration: 0.22, gain: 1.4 },
  stoneThrow: { freq: 1500, q: 1, duration: 0.14, gain: 1.2 },
  stoneLand: { freq: 1100, q: 1.4, duration: 0.16, gain: 2 },
  gate: { freq: 2100, q: 3, duration: 0.45, gain: 1.8 },
  snuff: { freq: 480, q: 0.5, duration: 1.1, gain: 3 },
  grasp: { freq: 320, q: 0.8, duration: 0.9, gain: 2.6 },
  chapter: { freq: 120, q: 0.6, duration: 4, gain: 1.6 },
};

const NOISE_SECONDS = 2;
const REVERB_SECONDS = 2.4;
const REVERB_LEVEL = 0.5;

const createNoise = (ctx: AudioContext, seconds: number, shape: (t: number) => number, channels = 1): AudioBuffer => {
  const length = Math.floor(ctx.sampleRate * seconds);
  const buffer = ctx.createBuffer(channels, length, ctx.sampleRate);
  for (let c = 0; c < channels; c++) {
    const data = buffer.getChannelData(c);
    for (let i = 0; i < length; i++) data[i] = (Math.random() * 2 - 1) * shape(i / length);
  }
  return buffer;
};

export interface SoundKit {
  /** 効果音の出口。石の廊下の残響が付く */
  readonly output: AudioNode;
  readonly noise: AudioBuffer | null;
}

export const createSoundKit = (ctx: AudioContext): SoundKit => {
  if (typeof ctx.createConvolver !== 'function') return { output: ctx.destination, noise: null };
  const output = ctx.createGain();
  output.connect(ctx.destination);
  const reverb = ctx.createConvolver();
  reverb.buffer = createNoise(ctx, REVERB_SECONDS, t => (1 - t) ** 3.2, 2);
  const wet = ctx.createGain();
  wet.gain.value = REVERB_LEVEL;
  output.connect(reverb);
  reverb.connect(wet);
  wet.connect(ctx.destination);
  return { output, noise: createNoise(ctx, NOISE_SECONDS, () => 1) };
};

/** 効果音に、足音の擦れや扉のきしみのような雑音を重ねる */
export const playNoiseLayer = (ctx: AudioContext, kit: SoundKit, type: SoundName, vol: number, target: AudioNode): void => {
  const layer = NOISE_LAYERS[type];
  if (!layer || !kit.noise) return;
  const source = ctx.createBufferSource();
  source.buffer = kit.noise;
  source.loop = true;
  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.value = layer.freq * (0.9 + Math.random() * 0.2);
  filter.Q.value = layer.q;
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(vol * 0.1 * layer.gain, ctx.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.0008, ctx.currentTime + layer.duration);
  source.connect(filter);
  filter.connect(gain);
  gain.connect(target);
  source.start(0, Math.random() * NOISE_SECONDS);
  source.stop(ctx.currentTime + layer.duration);
};

/** 石の廊下を抜ける風。止める関数を返す */
export const startWind = (ctx: AudioContext, kit: SoundKit): (() => void) => {
  if (!kit.noise) return () => undefined;
  const source = ctx.createBufferSource();
  source.buffer = kit.noise;
  source.loop = true;
  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.value = 260;
  filter.Q.value = 3;
  const sweep = ctx.createOscillator();
  sweep.frequency.value = 0.07;
  const sweepDepth = ctx.createGain();
  sweepDepth.gain.value = 120;
  sweep.connect(sweepDepth);
  sweepDepth.connect(filter.frequency);
  const gain = ctx.createGain();
  gain.gain.value = 0.02;
  source.connect(filter);
  filter.connect(gain);
  gain.connect(ctx.destination);
  source.start();
  sweep.start();
  return () => {
    source.stop();
    sweep.stop();
  };
};
