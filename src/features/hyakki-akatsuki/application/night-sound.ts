/**
 * 夜の音。どの手で何を鳴らすかと、妖怪の近さを、遊びの状態から決める（鳴らし方は infrastructure/ が受け持つ）。
 * どれも画面に出ていることの写しで、音だけで伝わる情報は作らない。
 */
import type { HourBoard } from '../domain/hour-board';
import { placementsAt } from '../domain/danger';
import type { HourId } from '../domain/rules';
import type { GameState } from '../domain/turn';
import { NEXT_HOUR_INPUT, RETRY_INPUT, nightStatusOf } from './session';
import type { Session } from './session';

/**
 * step: 歩く。rest: 待つ（どっこいしょ）。ink: 新しい形を覚えて墨絵が浮かぶ。sight: 見覚え済みの形に寄った。
 * chant: 歌を構える。song: 歌いながら打つ。guard: 襟の守りが身代わりになる。caught: 見つかる。hour: 刻の替わり。dawn: 夜明け
 */
export type SoundCue = 'step' | 'rest' | 'ink' | 'sight' | 'chant' | 'song' | 'guard' | 'caught' | 'hour' | 'dawn';

/** いちばん近い妖怪までの近さ（2: 隣。1: 2マス先。0: それより遠い） */
export type Closeness = 0 | 1 | 2;

/** 音の出口。鳴らせないとき（切ってある、音が使えない）は、何もしない */
export type NightSound = {
  readonly play: (cue: SoundCue) => void;
  /** 刻の環境の音。undefined で止める。同時に鳴るのは1つだけ */
  readonly setAmbience: (hour: HourId | undefined, closeness: Closeness) => void;
};

export const SILENCE: NightSound = { play: () => undefined, setAmbience: () => undefined };

/** 音の入・切の保存先 */
export type SoundChoiceRepository = {
  /** まだ選んでいなければ undefined */
  readonly load: () => boolean | undefined;
  readonly save: (isOn: boolean) => void;
};

/** 保存してあった値を読む。形が合わなければ（壊れていれば）undefined */
export const parseSoundChoice = (value: unknown): boolean | undefined => {
  if (typeof value !== 'object' || value === null) return undefined;
  const { on } = value as { readonly on?: unknown };
  return typeof on === 'boolean' ? on : undefined;
};

// 手の音: 歌いながらなら歌、そうでなければ足音か「どっこいしょ」。見覚えた手では、墨の音を重ねる
const cuesOfSafeTurn = ({ game, turns, newlyMemorized }: Session): ReadonlyArray<SoundCue> => {
  const last = turns[turns.length - 1];
  const sighted: ReadonlyArray<SoundCue> = newlyMemorized.length > 0 ? ['ink'] : game.alerted.length > 0 ? ['sight'] : [];
  return [last?.song === true ? 'song' : last?.action === 'wait' ? 'rest' : 'step', ...sighted];
};

/** previous から current へ移ったときに鳴らす音。手を打っていなければ（やり直し、打てなかった手）空 */
export const cuesBetween = (previous: Session, current: Session): ReadonlyArray<SoundCue> => {
  if (current.inputs.length <= previous.inputs.length) return [];
  const input = current.inputs[current.inputs.length - 1];
  if (input === RETRY_INPUT) return [];
  if (input === NEXT_HOUR_INPUT) return ['hour'];
  if (current.game.status === 'caught') return ['caught'];
  const cues: ReadonlyArray<SoundCue> = current.game.guarded ? ['guard'] : cuesOfSafeTurn(current);
  return nightStatusOf(current) === 'survived' ? [...cues, 'dawn'] : cues;
};

/** 盤面に見えている妖怪の、いちばん近い1体で決まる（送り狼は、いつも2手後ろにいるので数えない） */
export const closenessOf = (board: HourBoard, { status, step, player }: GameState): Closeness => {
  if (status !== 'playing') return 0;
  const nearest = Math.min(
    ...placementsAt(board, step).map(({ position }) => Math.max(Math.abs(position.x - player.x), Math.abs(position.y - player.y)))
  );
  return nearest <= 1 ? 2 : nearest === 2 ? 1 : 0;
};
