/**
 * バトルサービス
 *
 * バトルの開始・終了処理を担当する。
 */
import type { RunState } from '../types/game-state';
import { BOSS_CLEAR_HEAL_RATIO, ELITE_MUL } from '../constants/battle';
import { bossArmorMax } from './boss-service';
import { foeAt } from './enemy-traits';
import { scaleEnemy } from './combat-calculator';
import { decSkillCds } from '../skill/skill-service';
import { applySynergyState } from '../evolution/synergy-service';
import { calcEndlessScaleWithAM } from '../progression/biome-service';
import { deepCloneRun } from '../shared/utils';
import { requireValidPlayer } from '../contracts/player-contracts';
import { resetKeystoneBattleState } from '../keystone/keystone-service';
import { applyEmberBiomeScale } from '../totem/totem-service';

/** バトル開始処理（敵生成・バトル状態初期化） */
export function startBattle(r: RunState, _finalMode: boolean): RunState {
  if (process.env.NODE_ENV !== 'production') {
    requireValidPlayer(r);
  }
  const next = applySynergyState(deepCloneRun(r));
  next.cW++;
  const { src, boss, elite } = foeAt(next, next.cW);

  const biomeScale = 0.75 + next.cB * 0.18;
  // エンドレスモード: ループごとに敵が指数的に強くなる（aM反映）
  const endlessScale = next.isEndless ? calcEndlessScaleWithAM(next.endlessWave, next.aM) : 1;
  next.en = scaleEnemy(src, next.dd.hm, next.dd.am, (biomeScale + next.bc * 0.25) * endlessScale);
  // ボスは一撃で倒せないよう被ダメージ上限＋装甲を付与（tick で BOSS_HIT_CAP/装甲を適用）
  if (boss && next.en) {
    next.en.boss = true;
    next.en.armor = bossArmorMax(next.en);
  }
  if (elite && next.en) {
    const hp = Math.floor(next.en.mhp * ELITE_MUL.hp);
    next.en = { ...next.en, elite, hp, mhp: hp, atk: Math.floor(next.en.atk * ELITE_MUL.atk), bone: next.en.bone * ELITE_MUL.bone };
  }
  /* チャレンジ: 敵ATK倍率の適用 */
  if (next.enemyAtkMul && next.enemyAtkMul !== 1 && next.en) {
    next.en.atk = Math.floor(next.en.atk * next.enemyAtkMul);
  }
  next.log = [];
  next.wDmg = 0;
  next.wTurn = 0;
  resetKeystoneBattleState(next);
  next._wDmgBase = next.dmgDealt;

  return next;
}

/** バトル終了処理（ボス判定・回復・スキルCD） */
export function afterBattle(r: RunState): { nextRun: RunState; biomeCleared: boolean } {
  if (process.env.NODE_ENV !== 'production') {
    requireValidPlayer(r);
  }
  const next = deepCloneRun(r);
  const boss = next.cW > next.wpb;

  // バトルカウントインクリメント
  next.btlCount++;

  // スキルクールダウンデクリメント
  next.sk = decSkillCds(next.sk);

  if (boss) {
    // ボス撃破 → 即バイオームクリア
    next.bc++;
    // 種火の祖: 踏破スケールを適用（種火以外は素通り）
    const scaled = applyEmberBiomeScale(next);
    scaled.cW = 0;
    // アトリション: ボス撃破回復を抑制。削れたHPが回復せず消耗が蓄積する
    const rec = Math.floor(scaled.mhp * BOSS_CLEAR_HEAL_RATIO);
    scaled.hp = Math.min(scaled.hp + rec, scaled.mhp);
    return { nextRun: scaled, biomeCleared: true };
  }
  return { nextRun: next, biomeCleared: false };
}
