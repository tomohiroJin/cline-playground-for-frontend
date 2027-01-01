/**
 * 夜の音の合成（Web Audio）。音の素材は使わない。
 * ここは「どんな音か」だけを持ち、いつ鳴らすか・いくつまで重ねるかは sound-engine.ts が決める。
 * 実行時に読み込むものを持たない: E2E（sound-render.spec.ts）が、このファイルだけを取り出して
 * OfflineAudioContext で書き出し、長さ・大きさ・重ねても割れないことを数で確かめる。
 *
 * 和の静けさに合わせ、音の高さは低め（りんの 660Hz まで）にし、雑音は低い所だけを通す。
 */
import type { Closeness, SoundCue } from '../application/night-sound';
import type { HourId } from '../domain/rules';

type Shape = {
  /** 鳴り始めるまでの秒数 */
  readonly delay?: number;
  /** いちばん大きくなるまでの秒数 */
  readonly attack: number;
  /** 鳴り終わるまでの秒数（delay を含まない） */
  readonly length: number;
  readonly peak: number;
};

/** 高さのある音。to があれば、鳴っているあいだに高さが滑る */
type Tone = Shape & { readonly kind: 'tone'; readonly wave: 'sine' | 'triangle'; readonly from: number; readonly to?: number };

/** 擦れや息の音（雑音を、決まった高さのあたりだけ通す） */
type Hiss = Shape & { readonly kind: 'hiss'; readonly filter: 'lowpass' | 'bandpass'; readonly from: number; readonly to?: number; readonly q: number };

type Layer = Tone | Hiss;

const CUES: Readonly<Record<SoundCue, ReadonlyArray<Layer>>> = {
  // 草履が土を踏む
  step: [
    { kind: 'hiss', filter: 'lowpass', from: 620, q: 0.5, attack: 0.008, length: 0.1, peak: 0.16 },
    { kind: 'tone', wave: 'sine', from: 118, to: 72, attack: 0.006, length: 0.1, peak: 0.05 },
  ],
  // 腰を下ろす衣擦れと、土の響き
  rest: [
    { kind: 'hiss', filter: 'bandpass', from: 900, to: 420, q: 0.7, attack: 0.07, length: 0.26, peak: 0.12 },
    { kind: 'tone', wave: 'sine', from: 104, to: 62, delay: 0.16, attack: 0.012, length: 0.2, peak: 0.08 },
  ],
  // 筆がひと息に走り、低い絃がひとつ鳴る
  ink: [
    { kind: 'hiss', filter: 'bandpass', from: 520, to: 1500, q: 0.9, delay: 0.04, attack: 0.16, length: 0.46, peak: 0.16 },
    { kind: 'tone', wave: 'triangle', from: 294, delay: 0.3, attack: 0.006, length: 1.1, peak: 0.09 },
    { kind: 'tone', wave: 'sine', from: 440, delay: 0.3, attack: 0.006, length: 0.7, peak: 0.035 },
  ],
  sight: [{ kind: 'hiss', filter: 'bandpass', from: 480, to: 800, q: 0.9, delay: 0.04, attack: 0.07, length: 0.22, peak: 0.1 }],
  // 息を吸って、喉を鳴らす
  chant: [
    { kind: 'hiss', filter: 'bandpass', from: 500, to: 1000, q: 0.8, attack: 0.16, length: 0.3, peak: 0.08 },
    { kind: 'tone', wave: 'triangle', from: 147, delay: 0.16, attack: 0.05, length: 0.4, peak: 0.06 },
  ],
  // ふらつく鼻歌（ひと節）
  song: [
    { kind: 'tone', wave: 'triangle', from: 196, to: 220, attack: 0.05, length: 0.42, peak: 0.1 },
    { kind: 'tone', wave: 'triangle', from: 220, to: 165, delay: 0.3, attack: 0.06, length: 0.66, peak: 0.1 },
    { kind: 'tone', wave: 'sine', from: 168, delay: 0.32, attack: 0.1, length: 0.6, peak: 0.04 },
  ],
  // 布が裂けて、りんが遠のく
  guard: [
    { kind: 'hiss', filter: 'bandpass', from: 1300, to: 500, q: 0.6, attack: 0.01, length: 0.24, peak: 0.16 },
    { kind: 'tone', wave: 'sine', from: 520, delay: 0.05, attack: 0.008, length: 1.5, peak: 0.07 },
    { kind: 'tone', wave: 'sine', from: 523.5, delay: 0.05, attack: 0.008, length: 1.5, peak: 0.05 },
    { kind: 'tone', wave: 'sine', from: 92, to: 58, attack: 0.008, length: 0.3, peak: 0.12 },
  ],
  // 低い太鼓をふたつ
  caught: [
    { kind: 'tone', wave: 'sine', from: 128, to: 52, attack: 0.008, length: 0.7, peak: 0.19 },
    { kind: 'hiss', filter: 'lowpass', from: 340, q: 0.6, attack: 0.006, length: 0.24, peak: 0.19 },
    { kind: 'tone', wave: 'sine', from: 112, to: 46, delay: 0.42, attack: 0.01, length: 1.1, peak: 0.13 },
  ],
  // 遠い鐘
  hour: [
    { kind: 'tone', wave: 'sine', from: 110, attack: 0.02, length: 3, peak: 0.11 },
    { kind: 'tone', wave: 'sine', from: 111.2, attack: 0.02, length: 3, peak: 0.06 },
    { kind: 'tone', wave: 'sine', from: 222, attack: 0.015, length: 1.9, peak: 0.045 },
    { kind: 'tone', wave: 'sine', from: 303, attack: 0.01, length: 1, peak: 0.035 },
  ],
  // 空がほどける。低い絃が順にひらく
  dawn: [
    { kind: 'tone', wave: 'triangle', from: 147, delay: 0.25, attack: 0.5, length: 3, peak: 0.07 },
    { kind: 'tone', wave: 'triangle', from: 220, delay: 0.65, attack: 0.5, length: 2.7, peak: 0.06 },
    { kind: 'tone', wave: 'triangle', from: 294, delay: 1.05, attack: 0.5, length: 2.4, peak: 0.05 },
    { kind: 'hiss', filter: 'bandpass', from: 380, to: 900, q: 0.6, delay: 0.25, attack: 1.2, length: 2.8, peak: 0.07 },
  ],
};

const SILENT = 0.0001;

/** 鳴り終わるまでの秒数 */
export const cueLengthOf = (cue: SoundCue): number => Math.max(...CUES[cue].map(({ delay = 0, length }) => delay + length));

/** 雑音のもと。いつも同じ並びにする（書き出しの検査が、毎回同じ結果になるように） */
const NOISE_RATE = 22050;
const NOISE_SECONDS = 5;
/** 隣の値へ寄せる割合。小さいほど、甲高いざらつきが消える */
const NOISE_SOFTNESS = 0.22;
/** 寄せて小さくなったぶんを戻す倍率 */
const NOISE_GAIN = 2.6;

export const createNoise = (context: BaseAudioContext): AudioBuffer => {
  const length = NOISE_RATE * NOISE_SECONDS;
  const buffer = context.createBuffer(1, length, NOISE_RATE);
  const samples = buffer.getChannelData(0);
  const state = { seed: 20261225, level: 0 };
  samples.forEach((_, index) => {
    state.seed = (Math.imul(state.seed, 1664525) + 1013904223) >>> 0;
    samples[index] = state.seed / 0x80000000 - 1;
  });
  const soften = (value: number): number => {
    state.level += (value - state.level) * NOISE_SOFTNESS;
    return state.level;
  };
  // 繰り返しのつなぎ目で音が飛ばないよう、終わりの続きから始める
  samples.slice(-200).forEach(soften);
  samples.forEach((value, index) => {
    samples[index] = soften(value) * NOISE_GAIN;
  });
  return buffer;
};

const createFilter = (context: BaseAudioContext, type: BiquadFilterType, frequency: number, q: number): BiquadFilterNode => {
  const filter = context.createBiquadFilter();
  filter.type = type;
  filter.frequency.value = frequency;
  filter.Q.value = q;
  return filter;
};

const createNoiseSource = (context: BaseAudioContext, noise: AudioBuffer): AudioBufferSourceNode => {
  const source = context.createBufferSource();
  source.buffer = noise;
  source.loop = true;
  return source;
};

const slide = (frequency: AudioParam, { from, to = from }: Layer, startAt: number, endAt: number): void => {
  frequency.setValueAtTime(from, startAt);
  if (to !== from) frequency.exponentialRampToValueAtTime(to, endAt);
};

const playLayer = (context: BaseAudioContext, output: AudioNode, noise: AudioBuffer, layer: Layer, at: number): void => {
  const startAt = at + (layer.delay ?? 0);
  const endAt = startAt + layer.length;
  const envelope = context.createGain();
  envelope.gain.setValueAtTime(SILENT, startAt);
  envelope.gain.linearRampToValueAtTime(layer.peak, startAt + layer.attack);
  envelope.gain.exponentialRampToValueAtTime(SILENT, endAt);
  envelope.connect(output);
  if (layer.kind === 'tone') {
    const tone = context.createOscillator();
    tone.type = layer.wave;
    slide(tone.frequency, layer, startAt, endAt);
    tone.connect(envelope);
    tone.start(startAt);
    tone.stop(endAt);
    return;
  }
  const source = createNoiseSource(context, noise);
  const filter = createFilter(context, layer.filter, layer.from, layer.q);
  slide(filter.frequency, layer, startAt, endAt);
  source.connect(filter);
  filter.connect(envelope);
  // 続けて鳴らしても同じ音の繰り返しに聞こえないよう、雑音の読み始めをずらす
  source.start(startAt, at % NOISE_SECONDS);
  source.stop(endAt);
};

/** 途中で消すときの、消えるまでの秒数（ぶつりと切らない） */
const CUT_SECONDS = 0.03;

/** 場面の音を at（秒）に鳴らす。鳴り終われば、ひとりでに止まる。途中で消すときは、返した関数を呼ぶ */
export const playCue = (context: BaseAudioContext, output: AudioNode, noise: AudioBuffer, cue: SoundCue, at: number): (() => void) => {
  const level = context.createGain();
  level.connect(output);
  CUES[cue].forEach((layer) => playLayer(context, level, noise, layer, at));
  return () => {
    level.gain.setValueAtTime(1, context.currentTime);
    level.gain.linearRampToValueAtTime(0, context.currentTime + CUT_SECONDS);
  };
};

/** 風や水のひと重ね。swing の速さ（Hz）で、大きさが gain ± depth のあいだを行き来する */
type Current = {
  readonly frequency: number;
  readonly q: number;
  readonly gain: number;
  readonly depth: number;
  readonly swing: number;
};

type Ambience = { readonly currents: ReadonlyArray<Current>; readonly hasBell?: boolean };

const AMBIENCES: Readonly<Record<HourId, Ambience>> = {
  // 亥: 門の下を抜ける、低い夜風
  boar: {
    currents: [
      { frequency: 210, q: 0.9, gain: 0.024, depth: 0.017, swing: 0.09 },
      { frequency: 430, q: 1.4, gain: 0.01, depth: 0.009, swing: 0.13 },
    ],
  },
  // 子: 風の絶えた小路に、遠い鈴
  rat: { currents: [{ frequency: 170, q: 0.8, gain: 0.026, depth: 0.01, swing: 0.07 }], hasBell: true },
  // 丑: 橋の下の水。細かくゆれる
  ox: {
    currents: [
      { frequency: 360, q: 0.8, gain: 0.018, depth: 0.007, swing: 0.43 },
      { frequency: 760, q: 1.6, gain: 0.014, depth: 0.01, swing: 0.71 },
      { frequency: 1150, q: 2.2, gain: 0.007, depth: 0.006, swing: 1.13 },
    ],
  },
  // 寅: 松の原を渡る、長い風
  tiger: {
    currents: [
      { frequency: 540, q: 0.9, gain: 0.016, depth: 0.014, swing: 0.11 },
      { frequency: 140, q: 0.9, gain: 0.016, depth: 0.007, swing: 0.05 },
    ],
  },
};

const BELL_RATE = 11025;
/** 鈴の繰り返しの長さ（秒）と、その中で鳴る時刻と大きさ */
const BELL_SECONDS = 13;
const BELL_STRIKES: ReadonlyArray<readonly [at: number, level: number]> = [
  [1.5, 1],
  [2.1, 0.5],
  [8.2, 0.7],
];
const BELL_TAIL_SECONDS = 2.5;
const BELL_GAIN = 0.022;

const createBell = (context: BaseAudioContext): AudioBuffer => {
  const buffer = context.createBuffer(1, BELL_RATE * BELL_SECONDS, BELL_RATE);
  const samples = buffer.getChannelData(0);
  BELL_STRIKES.forEach(([at, level]) => {
    const first = Math.round(at * BELL_RATE);
    samples.subarray(first, first + BELL_RATE * BELL_TAIL_SECONDS).forEach((value, index) => {
      const time = index / BELL_RATE;
      const ring = Math.sin(2 * Math.PI * 660 * time) * 0.7 + Math.sin(2 * Math.PI * 664 * time) * 0.3;
      samples[first + index] = value + ring * level * Math.min(1, time / 0.01) * Math.exp(-time * 2.6);
    });
  });
  return buffer;
};

/** 妖怪が近いときの、低いうなり。近さごとの大きさ */
const DREAD_TONES: ReadonlyArray<readonly [frequency: number, share: number]> = [
  [98, 0.5],
  [99.4, 0.35],
  [196, 0.15],
];
const DREAD_LEVELS: Readonly<Record<Closeness, number>> = { 0: 0, 1: 0.01, 2: 0.026 };
const DREAD_SECONDS = 0.25;
const FADE_IN_SECONDS = 1.5;
export const FADE_OUT_SECONDS = 0.4;

export type AmbienceHandle = {
  readonly setCloseness: (closeness: Closeness) => void;
  /** 短く小さくして止める。FADE_OUT_SECONDS のあとには、音のもとが1つも残らない */
  readonly stop: () => void;
};

/** 刻の環境の音を鳴らし始める。止めるまで鳴り続ける */
export const startAmbience = (context: BaseAudioContext, output: AudioNode, noise: AudioBuffer, hour: HourId): AmbienceHandle => {
  const { currents, hasBell } = AMBIENCES[hour];
  const startAt = context.currentTime;
  const master = context.createGain();
  master.gain.setValueAtTime(0, startAt);
  master.gain.linearRampToValueAtTime(1, startAt + FADE_IN_SECONDS);
  master.connect(output);

  const createLevel = (value: number): GainNode => {
    const level = context.createGain();
    level.gain.value = value;
    return level;
  };
  const startTone = (frequency: number, gain: GainNode): OscillatorNode => {
    const tone = context.createOscillator();
    tone.frequency.value = frequency;
    tone.connect(gain);
    tone.start(startAt);
    return tone;
  };

  const flows = currents.flatMap(({ frequency, q, gain, depth, swing }, index): ReadonlyArray<AudioScheduledSourceNode> => {
    const level = createLevel(gain);
    const sway = createLevel(depth);
    level.connect(master);
    sway.connect(level.gain);
    const source = createNoiseSource(context, noise);
    const filter = createFilter(context, 'bandpass', frequency, q);
    source.connect(filter);
    filter.connect(level);
    source.start(startAt, index * 1.7);
    return [source, startTone(swing, sway)];
  });
  const dread = createLevel(0);
  dread.connect(master);
  const drones = DREAD_TONES.map(([frequency, share]) => {
    const level = createLevel(share);
    level.connect(dread);
    return startTone(frequency, level);
  });
  const bells = hasBell ? [context.createBufferSource()] : [];
  bells.forEach((bell) => {
    const level = createLevel(BELL_GAIN);
    level.connect(master);
    bell.buffer = createBell(context);
    bell.loop = true;
    bell.connect(level);
    bell.start(startAt);
  });
  const sources: ReadonlyArray<AudioScheduledSourceNode> = [...flows, ...drones, ...bells];

  return {
    setCloseness: (closeness) => dread.gain.setTargetAtTime(DREAD_LEVELS[closeness], context.currentTime, DREAD_SECONDS),
    stop: () => {
      const now = context.currentTime;
      master.gain.cancelScheduledValues(now);
      master.gain.setValueAtTime(master.gain.value, now);
      master.gain.linearRampToValueAtTime(0, now + FADE_OUT_SECONDS);
      sources.forEach((source) => source.stop(now + FADE_OUT_SECONDS));
    },
  };
};
