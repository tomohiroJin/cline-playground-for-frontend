/**
 * ランの結末
 *
 * 終了画面に出す「負けた理由」「次の一手」「新しく開いたもの」を求める。
 */
import type { RunState } from '../types/game-state';
import type { SaveData } from '../types/save';
import type { Difficulty } from '../types/common';
import type { TotemDef } from '../types/totem';
import type { Enemy, EnemyTrait } from '../types/units';
import { DIFFS } from '../constants/difficulty';
import { TOTEMS } from '../constants/totem';
import { TIER_UNLOCK } from '../constants/tree';
import { bossArmorMax } from '../battle/boss-service';
import { omenStatus } from '../battle/omen-service';

/** ランの終わり方（retire はエンドレスを自分で切り上げたとき） */
export type RunEnding = 'victory' | 'defeat' | 'surrender' | 'timeup' | 'retire';

/** 最後に戦っていた相手 */
export interface LastFoe {
  readonly enemy: Enemy;
  readonly armorMax: number;
  /** 最終ボスを怒らせた、予兆の不足枚数（関係ないときは 0） */
  readonly omenShort: number;
}

/** 次のランで試すこと */
export type NextStep =
  | { readonly kind: 'omen'; readonly need: number }
  | { readonly kind: 'trait'; readonly trait: EnemyTrait }
  | { readonly kind: 'boss' }
  | { readonly kind: 'hp' }
  | { readonly kind: 'speed' }
  | { readonly kind: 'difficulty'; readonly di: number }
  | { readonly kind: 'totem' };

/** ランの終わり方を判定する */
export function runEnding(run: RunState, won: boolean): RunEnding {
  if (won) return 'victory';
  if (run.surrendered) return 'surrender';
  if (run.hp <= 0) return 'defeat';
  return run.isEndless ? 'retire' : 'timeup';
}

/** 最後に戦っていた相手を返す。戦闘の外で終わったときと、負けていないときは undefined */
export function lastFoe(run: RunState, ending: RunEnding): LastFoe | undefined {
  const { en } = run;
  if (!en || ending === 'victory' || ending === 'retire') return undefined;
  if (ending !== 'defeat' && en.hp <= 0) return undefined;
  return {
    enemy: { ...en, hp: Math.max(0, en.hp) },
    armorMax: bossArmorMax(en),
    omenShort: run.cBT === 'final' ? omenStatus(run)?.short ?? 0 : 0,
  };
}

/** 負けた相手に合わせて、次に試すことを1つ選ぶ */
function stepAgainst(run: RunState, foe: LastFoe | undefined): NextStep {
  if (foe?.omenShort) return { kind: 'omen', need: omenStatus(run)?.need ?? 0 };
  if (foe?.enemy.trait) return { kind: 'trait', trait: foe.enemy.trait };
  return foe?.enemy.boss ? { kind: 'boss' } : { kind: 'hp' };
}

/** 次に試すことを1つ返す。自分で切り上げたときは勧めない */
export function nextStep(run: RunState, ending: RunEnding, save: SaveData): NextStep | undefined {
  if (ending === 'retire') return undefined;
  if (ending === 'timeup') return { kind: 'speed' };
  if (ending !== 'victory') return stepAgainst(run, lastFoe(run, ending));
  const di = DIFFS.findIndex((d, i) => save.clears >= d.ul && !save.best[i]);
  return di >= 0 ? { kind: 'difficulty', di } : { kind: 'totem' };
}

/** ちょうどこのクリア回数で開くもの */
export function unlockedAt(clears: number): {
  difficulties: readonly Difficulty[];
  totems: readonly TotemDef[];
  tiers: readonly number[];
} {
  return {
    difficulties: DIFFS.filter(d => d.ul === clears),
    totems: TOTEMS.filter(t => t.unlock === clears),
    tiers: Object.keys(TIER_UNLOCK).map(Number).filter(t => TIER_UNLOCK[t] === clears),
  };
}
