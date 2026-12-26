/**
 * 迷宮の残響 - PathService（道の選択サービス）
 *
 * 階層の入口で示す道を決め、選んだ道の効果をプレイヤーに適用する純粋関数群。
 */
import { PATHS, PATHS_PER_FLOOR } from '../constants/path-defs';
import type { PathDef } from '../constants/path-defs';
import { eligibleEvents } from '../events/event-utils';
import type { EligibleEventsParams } from '../events/event-utils';
import { shuffleWith } from '../events/random';
import type { RandomSource } from '../events/random';
import type { Player } from '../models/player';

/**
 * 階層の入口で示す道を選ぶ（表示順に並べて返す）。
 * 出せるイベントが残っていない道は示さない。
 */
export const offerPaths = ({ rng, ...params }: EligibleEventsParams & { readonly rng: RandomSource }): PathDef[] => {
  const pool = eligibleEvents(params);
  const open = PATHS.filter(path => pool.some(e => path.types.includes(e.tp)));
  const offered = shuffleWith(open, rng).slice(0, PATHS_PER_FLOOR);
  return PATHS.filter(path => offered.includes(path));
};

/** 道に入った時の効果を適用する */
export const enterPath = (player: Player, path: PathDef): Player =>
  ({ ...player, inf: player.inf + path.infoGain, mn: Math.max(1, player.mn - path.mnCost) });
