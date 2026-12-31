/**
 * 初めての夜の案内を、いまの盤面に合わせて選ぶ（文は presentation/guide-text.ts）。
 * 行列の先頭は必ず鬼で、歌がないと寄れない。そのあいだは「待つ」、寄れるものが出たら「隣へ」、1体覚えたら「3手先の見方」。
 */
import { placementsAt } from './danger';
import { FAN_HINTS } from './hints';
import type { HourBoard } from './hour-board';
import type { GameState } from './turn';
import type { YokaiId } from './yokai';

/** wait: 寄れるものがまだいない（yokai は、いま見えている寄れない妖怪）。near: yokai の隣で手を終えれば覚えられる */
export type Approach =
  | { readonly kind: 'wait'; readonly yokai: YokaiId | undefined }
  | { readonly kind: 'near'; readonly yokai: YokaiId };

const canApproach = (yokai: YokaiId): boolean => FAN_HINTS[yokai].song !== 'always';

/** まだ1体も覚えていない人への案内。この刻に、寄れるものがもう来ないなら undefined */
export const approachOf = (board: HourBoard, state: GameState): Approach | undefined => {
  const present = placementsAt(board, state.step).map(({ yokai }) => yokai);
  const near = present.find(canApproach);
  if (near !== undefined) return { kind: 'near', yokai: near };
  const isComing = Array.from({ length: board.turnLimit - state.step }, (_, index) => state.step + index + 1).some((step) =>
    placementsAt(board, step).some(({ yokai }) => canApproach(yokai))
  );
  return isComing ? { kind: 'wait', yokai: present[0] } : undefined;
};

/** 3手先の見方を教える手数（最初の1体を覚えた手を含む） */
export const LOOK_AHEAD_TURNS = 3;

/** 最初の1体を覚えてから、まだ LOOK_AHEAD_TURNS 手のうちか */
export const isLookAheadTime = (turns: ReadonlyArray<{ readonly sighted: ReadonlyArray<YokaiId> }>): boolean => {
  const first = turns.findIndex(({ sighted }) => sighted.length > 0);
  return first >= 0 && turns.length - first <= LOOK_AHEAD_TURNS;
};
