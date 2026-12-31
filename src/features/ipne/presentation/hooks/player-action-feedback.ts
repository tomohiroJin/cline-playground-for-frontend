/**
 * プレイヤーの操作の結果を、音と演出に反映する
 */
import { AttackOutcome } from '../../application/use-cases/resolve-attack-outcome';
import { EnemyType, EnemyTypeValue } from '../../domain/types/enemy';
import { Player } from '../../domain/types/player';
import {
  playBossKillSound,
  playEnemyDamageSound,
  playEnemyKillSoundWithPitch,
  playLevelUpSound,
} from '../../infrastructure/audio/sound-effect';
import { EffectType } from '../effects/effect-types';
import { FloatingTextManager, FloatingTextType } from '../effects/floating-text';
import type { EffectEvent } from '../screens/GameModals';

export interface ActionFeedbackTargets {
  effectQueue: EffectEvent[];
  floatingTexts: FloatingTextManager;
  now: number;
}

const BOSS_TYPES: readonly EnemyTypeValue[] = [EnemyType.BOSS, EnemyType.MINI_BOSS, EnemyType.MEGA_BOSS];

/** 与えたダメージを、当てた敵ごとに出す */
export const showHits = (
  { player, hits }: AttackOutcome, { floatingTexts, now }: ActionFeedbackTargets
): void => {
  if (hits.length === 0) return;
  playEnemyDamageSound();
  for (const { enemy, damage } of hits) {
    const type = damage >= player.stats.attackPower * 2 ? FloatingTextType.CRITICAL : FloatingTextType.DAMAGE;
    floatingTexts.addText(`${damage}`, enemy.x, enemy.y, type, now);
  }
};

export const showKills = (
  { killed, combo }: AttackOutcome, { effectQueue }: ActionFeedbackTargets
): void => {
  if (killed.length === 0) return;
  const boss = killed.find(({ enemy }) => BOSS_TYPES.includes(enemy.type))?.enemy;
  if (boss) {
    playBossKillSound();
    effectQueue.push({ type: EffectType.BOSS_KILL, x: boss.x, y: boss.y });
  } else {
    // 連続で倒すほど高い音にする
    playEnemyKillSoundWithPitch(combo.count);
  }
  for (const { enemy: { x, y, type }, comboMultiplier } of killed) {
    effectQueue.push({ type: EffectType.ENEMY_DEATH, x, y, enemyType: type, comboMultiplier });
  }
};

export const showLevelUps = (
  { player: { x, y }, levelUps }: AttackOutcome, { effectQueue, floatingTexts, now }: ActionFeedbackTargets
): void => {
  for (const level of levelUps) {
    playLevelUpSound();
    effectQueue.push({ type: EffectType.LEVEL_UP, x, y });
    floatingTexts.addText('LEVEL UP!', x, y - 1, FloatingTextType.INFO, now);
    floatingTexts.addText(`Lv.${level}`, x, y - 0.5, FloatingTextType.COMBO, now + 200);
  }
};

/** 気力が満タンになった瞬間に、技が出せることを知らせる */
export const showGaugeFilled = (
  before: Player, after: Player, isReady: (player: Player) => boolean, { floatingTexts, now }: ActionFeedbackTargets
): void => {
  if (isReady(before) || !isReady(after)) return;
  floatingTexts.addText('気力満タン！', after.x, after.y - 1.5, FloatingTextType.INFO, now);
};
