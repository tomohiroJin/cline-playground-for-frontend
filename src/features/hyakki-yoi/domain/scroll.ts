/**
 * 絵巻の枠。名簿の順に並べ、右から左へ読む（design.md「進行と演出」）。
 */
import type { Grid } from './grid';
import type { Yokai } from './roster';
import type { Seal } from './seal';
import { getSeal, isPuzzleSolved, isPuzzleUnlocked } from './session';
import type { Session } from './session';

/**
 * 枠の状態。
 * solved: 解いた（絵と名札と朱印を見せる）／open: 写せる／locked: 前の問題を解くと開く／unavailable: まだ問題が無い
 */
export type ScrollFrameState = 'solved' | 'open' | 'locked' | 'unavailable';

export type ScrollFrame = {
  readonly yokai: Yokai;
  readonly state: ScrollFrameState;
  /** この枠から開く問題の番号。問題が無ければ undefined */
  readonly puzzleIndex: number | undefined;
  /** 写した絵。解いた枠だけ */
  readonly picture: Grid | undefined;
  /** 朱印。解いた枠だけ */
  readonly seal: Seal | undefined;
};

const decideState = (session: Session, puzzleIndex: number): ScrollFrameState => {
  if (isPuzzleSolved(session, puzzleIndex)) return 'solved';
  return isPuzzleUnlocked(session, puzzleIndex) ? 'open' : 'locked';
};

const buildFrame = (session: Session, yokai: Yokai): ScrollFrame => {
  const index = session.puzzles.findIndex((puzzle) => puzzle.id === yokai.id);
  if (index < 0) return { yokai, state: 'unavailable', puzzleIndex: undefined, picture: undefined, seal: undefined };
  const state = decideState(session, index);
  const board = session.entries[index]?.board ?? [];
  return {
    yokai,
    state,
    puzzleIndex: index,
    picture: state === 'solved' ? board.map((cells) => cells.map((mark) => mark === 'filled')) : undefined,
    seal: getSeal(session, index),
  };
};

export const buildScrollFrames = (session: Session, roster: ReadonlyArray<Yokai>): ReadonlyArray<ScrollFrame> =>
  roster.map((yokai) => buildFrame(session, yokai));
