/**
 * 音の作り。素材は使わず、雑音と低い弦の音を合わせて、紙と筆と墨の音を作る。
 * 大きさと長さはここで決める。画面の AudioContext でも、書き出し用の OfflineAudioContext でも同じ音になる
 * （e2e/hyakki-yoi/sound.spec.ts が、書き出した波形を数で検査する。このファイルだけを読み込むので、ほかのファイルを参照しない）。
 */

/** brush: 塗る／cross: ×／ink: そろった線に墨が走る／riddle: 控えの字／hit・miss: 見立て／finish: 写し終え／scroll: 絵巻を巻く */
export type SoundName = 'brush' | 'cross' | 'ink' | 'riddle' | 'hit' | 'miss' | 'finish' | 'scroll';

/** 鳴り終わるまでの長さ（秒） */
export const SOUND_SECONDS: Readonly<Record<SoundName, number>> = {
  brush: 0.17,
  cross: 0.13,
  ink: 0.45,
  riddle: 0.7,
  hit: 0.9,
  miss: 0.5,
  finish: 2.2,
  scroll: 0.6,
};

/** 音を置く場所 */
export type SoundStage = {
  readonly ctx: BaseAudioContext;
  readonly noise: AudioBuffer;
  readonly out: AudioNode;
  /** 鳴らし始める時刻（秒） */
  readonly at: number;
  /** 何回目か。続けて鳴らすとき、同じ音に聞こえないように少しずつ変える */
  readonly turn: number;
};

const NOISE_SECONDS = 2;
const SILENCE = 0.0001;
/** これより高い音を弱めて、耳に立たないようにする */
const SOFTEN_HZ = 3000;

/** 雑音のもと。乱数の種を決めておき、いつも同じ波形にする（書き出しの検査が揺れないように） */
export const createNoise = (ctx: BaseAudioContext): AudioBuffer => {
  const buffer = ctx.createBuffer(1, ctx.sampleRate * NOISE_SECONDS, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  let seed = 20270101;
  for (let index = 0; index < data.length; index += 1) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    data[index] = seed / 2 ** 31 - 1;
  }
  return buffer;
};

/** すべての音の出口。高い音を弱めてから鳴らす */
export const createOutlet = (ctx: BaseAudioContext): AudioNode => {
  const soften = ctx.createBiquadFilter();
  soften.type = 'lowpass';
  soften.frequency.value = SOFTEN_HZ;
  soften.Q.value = 0.5;
  soften.connect(ctx.destination);
  return soften;
};

type Envelope = { readonly delay?: number; readonly seconds: number; readonly attack: number; readonly level: number };

/** なめらかに立ち上がって消える音量。急に切ると「プツッ」と鳴るため、0 の近くまで下げてから止める */
const createEnvelope = ({ ctx, out, at }: SoundStage, { delay = 0, seconds, attack, level }: Envelope): GainNode => {
  const gain = ctx.createGain();
  const start = at + delay;
  gain.gain.setValueAtTime(SILENCE, start);
  gain.gain.exponentialRampToValueAtTime(level, start + attack);
  gain.gain.exponentialRampToValueAtTime(SILENCE, start + seconds);
  gain.connect(out);
  return gain;
};

type Sources = ReadonlyArray<AudioScheduledSourceNode>;

/** 紙をこする音。雑音のうち、from から to（Hz）へ動く高さのあたりだけを通す */
const rub = (stage: SoundStage, shape: Envelope & { readonly from: number; readonly to: number; readonly q: number }): Sources => {
  const { ctx, noise, at, turn } = stage;
  const start = at + (shape.delay ?? 0);
  const source = ctx.createBufferSource();
  source.buffer = noise;
  source.loop = true;
  const band = ctx.createBiquadFilter();
  band.type = 'bandpass';
  band.Q.value = shape.q;
  band.frequency.setValueAtTime(shape.from, start);
  band.frequency.exponentialRampToValueAtTime(shape.to, start + shape.seconds);
  source.connect(band).connect(createEnvelope(stage, shape));
  source.start(start, (turn * 0.37) % NOISE_SECONDS);
  source.stop(start + shape.seconds);
  return [source];
};

/** 弦か鼓のような、減っていく音。from から to（Hz）へ高さが動く */
const tone = (stage: SoundStage, shape: Envelope & { readonly from: number; readonly to?: number; readonly type?: OscillatorType }): Sources => {
  const start = stage.at + (shape.delay ?? 0);
  const source = stage.ctx.createOscillator();
  source.type = shape.type ?? 'sine';
  source.frequency.setValueAtTime(shape.from, start);
  source.frequency.exponentialRampToValueAtTime(shape.to ?? shape.from, start + shape.seconds * 0.4);
  source.connect(createEnvelope(stage, shape));
  source.start(start);
  source.stop(start + shape.seconds);
  return [source];
};

/** 弦をはじく音。1オクターブ上を、短く薄く重ねる */
const pluck = (stage: SoundStage, hz: number, { delay = 0, seconds, level }: Omit<Envelope, 'attack'>): Sources => [
  ...tone(stage, { from: hz, delay, seconds, attack: 0.008, level, type: 'triangle' }),
  ...tone(stage, { from: hz * 2, delay, seconds: seconds * 0.4, attack: 0.005, level: level * 0.3 }),
];

/** 筆の当たりの変え方。続けて塗ったときに、機械のくり返しに聞こえないようにする */
const BRUSH_PITCHES = [1, 0.88, 1.08, 0.94];

const RECIPES: Readonly<Record<SoundName, (stage: SoundStage) => Sources>> = {
  // 筆が紙をひとなでする
  brush: (stage) => {
    const pitch = BRUSH_PITCHES[stage.turn % BRUSH_PITCHES.length] ?? 1;
    return rub(stage, { from: 1000 * pitch, to: 520 * pitch, q: 0.9, seconds: 0.17, attack: 0.03, level: 0.28 });
  },
  // 筆先で、ちょん、ちょんと払う
  cross: (stage) => [
    ...rub(stage, { from: 1300, to: 900, q: 1.4, seconds: 0.05, attack: 0.008, level: 0.26 }),
    ...rub(stage, { from: 1150, to: 800, q: 1.4, delay: 0.07, seconds: 0.06, attack: 0.008, level: 0.26 }),
  ],
  // 墨が線の上を走る。画面の動き（約0.4秒）に合わせる
  ink: (stage) => rub(stage, { from: 520, to: 1250, q: 1.1, seconds: 0.45, attack: 0.12, level: 0.34 }),
  // 字がにじみ出る。低い弦をひとつ
  riddle: (stage) => pluck(stage, 293.66, { seconds: 0.7, level: 0.07 }),
  // 朱印を押す音と、静かな弦
  hit: (stage) => [
    ...tone(stage, { from: 170, to: 85, seconds: 0.28, attack: 0.006, level: 0.1 }),
    ...rub(stage, { from: 480, to: 220, q: 0.8, seconds: 0.14, attack: 0.006, level: 0.12 }),
    ...pluck(stage, 220, { delay: 0.14, seconds: 0.76, level: 0.06 }),
  ],
  // 墨がひとつぶ落ちる
  miss: (stage) => [
    ...tone(stage, { from: 330, to: 165, seconds: 0.22, attack: 0.008, level: 0.1 }),
    ...rub(stage, { from: 300, to: 180, q: 0.8, delay: 0.06, seconds: 0.44, attack: 0.03, level: 0.1 }),
  ],
  // 絵が浮かぶ（彩色は0.7秒から）。都節の音を、低いほうから3つ
  finish: (stage) => [
    ...rub(stage, { from: 420, to: 900, q: 0.9, seconds: 0.8, attack: 0.35, level: 0.16 }),
    ...pluck(stage, 146.83, { delay: 0.1, seconds: 1.5, level: 0.08 }),
    ...pluck(stage, 220, { delay: 0.45, seconds: 1.5, level: 0.07 }),
    ...pluck(stage, 233.08, { delay: 0.8, seconds: 1.4, level: 0.06 }),
  ],
  // 紙を送る、三つのこすれ
  scroll: (stage) =>
    [0, 0.15, 0.3].flatMap((delay, index) =>
      rub(stage, { from: 620 + index * 90, to: 900 - index * 120, q: 0.7, delay, seconds: 0.3, attack: 0.09, level: 0.26 - index * 0.05 }),
    ),
};

/** 音を予約する。返した音源を止めると、途中で消せる */
export const scheduleSound = (name: SoundName, stage: SoundStage): Sources => RECIPES[name](stage);
