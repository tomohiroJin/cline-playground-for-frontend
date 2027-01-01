/**
 * 音を鳴らす。最初の操作（unlock）までは音の入れ物を作らず、音が使えない環境では何もしない。
 * 続けて操作してもうるさくならないよう、同じ音の間隔と、同時に鳴る数に上限を置く。
 */
import { createNoise, createOutlet, scheduleSound, SOUND_SECONDS } from './sound-recipes';
import type { SoundName } from './sound-recipes';

/**
 * 同時に鳴らす数の上限。1つずつの振れの大きさは 0.2 より小さいので、重なっても割れない
 * （e2e/hyakki-yoi/sound.spec.ts が、全部を重ねても 1 を超えないことを確かめる）。
 */
const MAX_VOICES = 4;

/** 同じ音を、次に鳴らせるまでの間（秒）。なぞって続けて塗るときに、1マスごとに鳴らさない */
const MIN_INTERVALS: Readonly<Record<SoundName, number>> = {
  brush: 0.11,
  cross: 0.11,
  ink: 0.25,
  riddle: 0.3,
  hit: 0.3,
  miss: 0.3,
  finish: 0.5,
  scroll: 0.3,
};

/** 混み合っているときは鳴らさなくてよい、小さな音 */
const QUIET_SOUNDS: ReadonlyArray<SoundName> = ['brush', 'cross'];

/** 1回の操作で2つ鳴らすとき、後の音を遅らせる間（秒） */
const STAGGER_SECONDS = 0.22;
/** 途中で止めるとき、音量を下げきるまでの間（秒）。急に切ると「プツッ」と鳴るため */
const FADE_SECONDS = 0.03;
/** 鳴らせるようになるまでに、これより長く待った音は捨てる（ミリ秒） */
const STALE_MS = 250;

type Voice = { readonly end: number; readonly stop: () => void };

/** 音の入れ物と、いま鳴っている音 */
type Studio = {
  readonly ctx: AudioContext;
  readonly noise: AudioBuffer;
  readonly outlet: AudioNode;
  readonly voices: Voice[];
  readonly lastStarts: Map<SoundName, number>;
  turn: number;
};

export type SoundPlayer = {
  /** 画面を操作した。鳴らせる状態にする（ブラウザは、操作の前には音を鳴らさせない） */
  readonly unlock: () => void;
  readonly play: (sounds: ReadonlyArray<SoundName>) => void;
  readonly setEnabled: (enabled: boolean) => void;
  /** 鳴っている音を止める。次の操作で、また鳴らせるようになる */
  readonly halt: () => void;
  /** 音の入れ物を片付ける */
  readonly dispose: () => void;
};

const createStudio = (): Studio | undefined => {
  try {
    const ctx = new window.AudioContext();
    return { ctx, noise: createNoise(ctx), outlet: createOutlet(ctx), voices: [], lastStarts: new Map(), turn: 0 };
  } catch {
    // 音が使えない環境では、音なしで遊べるようにする
    return undefined;
  }
};

/** 鳴り終わった音を外す */
const sweepVoices = ({ ctx, voices }: Studio): void => {
  voices.splice(0, voices.length, ...voices.filter(({ end }) => end > ctx.currentTime));
};

const stopAll = ({ voices }: Studio): void => voices.splice(0).forEach(({ stop }) => stop());

const startVoice = (studio: Studio, name: SoundName, delay: number): void => {
  const { ctx, voices, lastStarts } = studio;
  const at = ctx.currentTime + delay;
  if (at - (lastStarts.get(name) ?? -Infinity) < MIN_INTERVALS[name]) return;
  sweepVoices(studio);
  if (voices.length >= MAX_VOICES) {
    if (QUIET_SOUNDS.includes(name)) return;
    voices.shift()?.stop();
  }
  lastStarts.set(name, at);
  studio.turn += 1;
  const out = ctx.createGain();
  out.connect(studio.outlet);
  const sources = scheduleSound(name, { ctx, noise: studio.noise, out, at, turn: studio.turn });
  voices.push({
    end: at + SOUND_SECONDS[name],
    stop: () => {
      out.gain.setValueAtTime(1, ctx.currentTime);
      out.gain.linearRampToValueAtTime(0, ctx.currentTime + FADE_SECONDS);
      sources.forEach((source) => source.stop(ctx.currentTime + FADE_SECONDS));
    },
  });
};

/** 音の処理で例外が出ても、遊びを止めない */
const attempt = (act: () => void): void => {
  try {
    act();
  } catch {
    // 鳴らないだけにする
  }
};

const ignore = (): void => undefined;

export const createSoundPlayer = (initiallyEnabled: boolean): SoundPlayer => {
  let enabled = initiallyEnabled;
  let studio: Studio | undefined;
  /** 止めてから、まだ操作が無い */
  let halted = false;

  const halt = () => {
    halted = true;
    const halting = studio;
    if (halting === undefined) return;
    attempt(() => {
      stopAll(halting);
      halting.ctx.suspend().catch(ignore);
    });
  };

  const unlock = () => {
    if (!enabled) return;
    halted = false;
    studio ??= createStudio();
    const { ctx } = studio ?? {};
    if (ctx !== undefined && ctx.state !== 'running') attempt(() => void ctx.resume().catch(ignore));
  };

  const play = (sounds: ReadonlyArray<SoundName>) => {
    const playing = studio;
    if (!enabled || halted || playing === undefined) return;
    const start = () => attempt(() => sounds.forEach((name, index) => startVoice(playing, name, index * STAGGER_SECONDS)));
    if (playing.ctx.state === 'running') {
      start();
      return;
    }
    // 最初の操作では、鳴らせるようになるまで少しかかる。待ちすぎた音は、あとからまとめて鳴らないように捨てる
    const askedAt = Date.now();
    attempt(() =>
      void playing.ctx
        .resume()
        .then(() => {
          if (enabled && !halted && studio === playing && Date.now() - askedAt < STALE_MS) start();
        })
        .catch(ignore),
    );
  };

  return {
    unlock,
    play,
    setEnabled: (next) => {
      enabled = next;
      if (!next) halt();
    },
    halt,
    dispose: () => {
      halt();
      const disposing = studio;
      studio = undefined;
      if (disposing !== undefined) attempt(() => void disposing.ctx.close().catch(ignore));
    },
  };
};
