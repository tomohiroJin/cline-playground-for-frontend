/**
 * 灰燼の城壁 - 城の基本収入の進み表示（反復8）
 *
 * 城は BASE_MANA_INTERVAL_TICKS ごとにマナを1生む（stepTick は進めた後の tick が
 * 間隔の倍数のとき +1 する）。手札の帯で次の +1 までの秒数を読ませる。
 */
import { BASE_MANA_INTERVAL_TICKS } from '../domain/combat/combat-state';
import { toSeconds } from './card-text';

/** 次の基本収入までの残り tick（収入の直後・tick 0 は間隔いっぱい） */
export const baseIncomeTicksLeft = (tick: number): number =>
  BASE_MANA_INTERVAL_TICKS - (tick % BASE_MANA_INTERVAL_TICKS);

/** 手札の帯に出す短い文言（例: 「城+1 4秒」） */
export const baseIncomeText = (tick: number): string => `城+1 ${toSeconds(baseIncomeTicksLeft(tick))}秒`;
