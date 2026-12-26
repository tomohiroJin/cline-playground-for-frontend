/**
 * 敵の個性と、バイオームごとの敵の並び
 */
import type { RunState } from '../types/game-state';
import type { BiomeId } from '../types/common';
import type { Enemy, EnemyTemplate, WaveSlot } from '../types/units';
import { BOSS, ENM, FLURRY_ATK_RATIO, SHELL_DMG_RATIO, WAVES_PER_BIOME } from '../constants/battle';

/** 0 以上 n 未満の整数を引く */
const pick = (n: number, rng: () => number): number => Math.floor(rng() * n);

/**
 * バイオームの敵の並びを決める。
 *
 * 前半2体と後半2体をそれぞれ入れ替え、2体目以降の1体を精鋭にする。
 * 弱い敵が先に来る流れは保つので、並びが変わっても序盤で急に詰まない。
 */
export function rollLineup(rng: () => number): WaveSlot[] {
  const order = [...(pick(2, rng) ? [1, 0] : [0, 1]), ...(pick(2, rng) ? [3, 2] : [2, 3])];
  const eliteWave = 1 + pick(WAVES_PER_BIOME - 1, rng);
  return order.map((foe, wave) => ({ foe, elite: wave === eliteWave }));
}

/** 入ったバイオームの敵の並びを決めて、ランに持たせる */
export function withLineup(r: RunState, rng: () => number): RunState {
  return { ...r, lineup: rollLineup(rng) };
}

/** 指定ウェーブ（1始まり）の敵の元データ。並びが無ければ登録順に出す */
export function foeAt(r: RunState, wave: number): { src: EnemyTemplate; boss: boolean; elite: boolean } {
  const biome = r.cBT as BiomeId;
  if (wave > r.wpb) return { src: BOSS[biome], boss: true, elite: false };
  const foes = ENM[biome];
  const slot = r.lineup?.[wave - 1];
  return { src: foes[slot?.foe ?? Math.min(wave - 1, foes.length - 1)], boss: false, elite: slot?.elite ?? false };
}

/** 直接攻撃（部族長と仲間）のダメージに、敵の守りの個性を反映する */
export function directDamage(e: Enemy, dmg: number): number {
  return e.trait === 'shell' ? Math.max(1, Math.floor(dmg * SHELL_DMG_RATIO)) : dmg;
}

/** 俊敏な敵が、部族長のこの攻撃をかわすか（戦闘の最初の1回だけ） */
export function dodges(e: Enemy, wTurn: number): boolean {
  return e.trait === 'evasive' && wTurn === 1;
}

/** 敵の攻撃1ターン分のダメージ。連撃は2回に分かれ、DEF が2回とも効く */
export function enemyHit(e: Enemy, def: number): number {
  if (e.trait === 'flurry') return 2 * Math.max(1, Math.floor(e.atk * FLURRY_ATK_RATIO) - def);
  return Math.max(1, e.atk - def);
}
