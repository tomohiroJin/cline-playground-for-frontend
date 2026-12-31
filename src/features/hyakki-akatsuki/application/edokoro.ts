/**
 * 絵所の場面を、いつ出すか。
 * 屏風の数がその数に届いた夜の終わりに、まだ読んでいない場面を出す。届いた場面は、屏風からいつでも読める。
 * 「何扇の場面まで済んだか」（told）だけを残す。途中で閉じても、読んでいない場面は次の夜の終わりに出る。
 */
import { EDOKORO_SCENES } from '../domain/story';
import type { EdokoroScene } from '../domain/story';

export type EdokoroRepository = {
  /** 済んだ場面の数。まだ残していなければ undefined */
  readonly load: () => number | undefined;
  readonly save: (told: number) => void;
};

/** 屏風の数が届いている場面 */
export const unlockedScenesOf = (seenCount: number): ReadonlyArray<EdokoroScene> =>
  EDOKORO_SCENES.filter(({ from }) => from <= seenCount);

/** 届いていて、まだ読んでいない場面 */
export const pendingScenesOf = (told: number, seenCount: number): ReadonlyArray<EdokoroScene> =>
  unlockedScenesOf(seenCount).filter(({ from }) => from > told);

/** 場面を読んだ（飛ばした）あとの、済んだ場面の数 */
export const toldAfter = (told: number, scene: EdokoroScene): number => Math.max(told, scene.from);

/** 印を残していない人（場面ができる前から遊んでいる人）は、届いている場面を済んだものとし、まとめて出さない */
export const initialToldOf = (seenCount: number): number => Math.max(0, ...unlockedScenesOf(seenCount).map(({ from }) => from));

/** 保存してあった値を読む。形が合わなければ（壊れていれば）undefined */
export const parseTold = (value: unknown): number | undefined => {
  if (typeof value !== 'object' || value === null) return undefined;
  const { told } = value as { readonly told?: unknown };
  return [0, ...EDOKORO_SCENES.map(({ from }) => from)].find((from) => from === told);
};
