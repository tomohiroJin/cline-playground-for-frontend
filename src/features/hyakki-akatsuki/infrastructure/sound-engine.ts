/**
 * 夜の音の出口。AudioContext を持ち、いつ鳴らしてよいか・いくつまで重ねるかを決める（音そのものは night-synth.ts）。
 *
 *  - AudioContext は、画面を押すかキーを打つまで作らない（unlock）。切ったとき・離れるときは、閉じて捨てる
 *  - 環境の音は、いつも1つまで。替えるときは前のものを止めてから始める
 *  - 音が使えない環境では、どの関数も何もしない（ゲームは止めない）
 */
import type { Closeness, NightSound, SoundCue } from '../application/night-sound';
import type { HourId } from '../domain/rules';
import { createNoise, cueLengthOf, playCue, startAmbience } from './night-synth';
import type { AmbienceHandle } from './night-synth';

/** 同時に鳴らす場面の音の数。いちばん大きい音（0.22）が、消えかけの1つを足して重なっても割れない */
export const MAX_VOICES = 3;

/** 手ごとに鳴る小さな音。数がいっぱいなら省く。ほかの音は、いちばん古い音を消して鳴らす */
const LIGHT_CUES: ReadonlyArray<SoundCue> = ['step', 'rest', 'sight'];

/** 同じ音を、続けて鳴らすまでの間（秒）。これより速く打った手では、音だけを省く */
export const MIN_GAP_SECONDS = 0.09;

export type SoundEngine = NightSound & {
  /** 押したとき・キーを打ったときに呼ぶ。初めてなら音の準備をし、止まっていれば動かす */
  readonly unlock: () => void;
  readonly setOn: (isOn: boolean) => void;
  /** 別のタブへ移ったとき。戻ったら resume で続きから鳴らす */
  readonly pause: () => void;
  readonly resume: () => void;
  /** すべて止めて、片付ける。もう一度 unlock すれば使える */
  readonly dispose: () => void;
};

type Output = { readonly context: AudioContext; readonly noise: AudioBuffer };
type Voice = { readonly cue: SoundCue; readonly startedAt: number; readonly endsAt: number; readonly cut: () => void };
type Playing = { readonly hour: HourId; readonly handle: AmbienceHandle };

const openOutput = (): Output | undefined => {
  if (typeof window.AudioContext !== 'function') return undefined;
  try {
    const context = new window.AudioContext();
    return { context, noise: createNoise(context) };
  } catch {
    // 音の機器が無い・数の上限に届いた、など
    return undefined;
  }
};

// 途中で閉じられたときなどの失敗は、音が鳴らないだけなので捨てる
const settle = (change: Promise<void>): void => {
  change.catch(() => undefined);
};

export const createSoundEngine = (): SoundEngine => {
  const state: {
    isOn: boolean;
    hour: HourId | undefined;
    closeness: Closeness;
    output?: Output;
    playing?: Playing;
    voices: ReadonlyArray<Voice>;
  } = { isOn: false, hour: undefined, closeness: 0, voices: [] };

  const applyAmbience = (): void => {
    const { output, hour, closeness } = state;
    if (!output) return;
    if (state.playing?.hour !== hour) {
      state.playing?.handle.stop();
      state.playing = hour && { hour, handle: startAmbience(output.context, output.context.destination, output.noise, hour) };
    }
    state.playing?.handle.setCloseness(closeness);
  };

  const dispose = (): void => {
    const { output } = state;
    state.output = undefined;
    state.playing = undefined;
    state.voices = [];
    if (output) settle(output.context.close());
  };

  const resume = (): void => {
    const context = state.output?.context;
    if (context && context.state !== 'running') settle(context.resume());
  };

  return {
    play: (cue) => {
      const { output } = state;
      // 動きだす前に鳴らすと、動いた瞬間にまとめて鳴ってしまう
      if (output?.context.state !== 'running') return;
      const now = output.context.currentTime;
      const voices = state.voices.filter(({ endsAt }) => endsAt > now);
      const isTooSoon = voices.some((voice) => voice.cue === cue && now - voice.startedAt < MIN_GAP_SECONDS);
      const isFull = voices.length >= MAX_VOICES;
      if (isTooSoon || (isFull && LIGHT_CUES.includes(cue))) return;
      if (isFull) voices[0].cut();
      const cut = playCue(output.context, output.context.destination, output.noise, cue, now);
      state.voices = [...(isFull ? voices.slice(1) : voices), { cue, startedAt: now, endsAt: now + cueLengthOf(cue), cut }];
    },
    setAmbience: (hour, closeness) => {
      state.hour = hour;
      state.closeness = closeness;
      applyAmbience();
    },
    unlock: () => {
      if (!state.isOn) return;
      if (!state.output) {
        state.output = openOutput();
        applyAmbience();
      }
      resume();
    },
    setOn: (isOn) => {
      state.isOn = isOn;
      if (!isOn) dispose();
    },
    pause: () => {
      if (state.output) settle(state.output.context.suspend());
    },
    resume,
    dispose,
  };
};
