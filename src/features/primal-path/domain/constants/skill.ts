/**
 * スキル関連の定数
 */
import type { ASkillDef } from '../types/skill';

/** アクティブスキル定義 */
export const A_SKILLS: readonly ASkillDef[] = Object.freeze([
  Object.freeze({ id: 'fB' as const, nm: '炎の爆発', ds: '敵に45ダメージ', ct: 'tech' as const, rL: 3, cd: 2, fx: Object.freeze({ t: 'dmgAll' as const, bd: 45, mul: 1 }), ic: '🔥' }),
  Object.freeze({ id: 'nH' as const, nm: '自然の癒し', ds: 'HP40回復', ct: 'life' as const, rL: 3, cd: 3, fx: Object.freeze({ t: 'healAll' as const, bh: 40, aR: 0.2 }), ic: '🌿' }),
  Object.freeze({ id: 'bR' as const, nm: '血の狂乱', ds: 'ATK×2 HP-20 3T', ct: 'rit' as const, rL: 3, cd: 2, fx: Object.freeze({ t: 'buffAtk' as const, aM: 2, hC: 20, dur: 3 }), ic: '💀' }),
  Object.freeze({ id: 'sW' as const, nm: '盾の壁', ds: '被ダメ-50% 2T', ct: 'bal' as const, rL: 4, cd: 3, fx: Object.freeze({ t: 'shield' as const, dR: 0.5, dur: 2 }), ic: '🛡️' }),
]);
