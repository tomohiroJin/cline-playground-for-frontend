/**
 * KEYS & ARMS — ボスステージロジックモジュール
 * ボスステージの初期化と状態更新（ゲームロジック）を担当する。
 */

import {
  TICK_RATE, BOS_CX, BOS_CY, PED_POS, BOSS_VICTORY_TIMER, BOSS_ARM_COUNT, ARM_MAX_STAGE, ARM_COUNTER_STAGE, PARTICLE_COUNTER, PARTICLE_STEAL, PARTICLE_SHIELD_BREAK,
} from '../../domain/constants';
import { assert } from '../../domain/assert';

import { createInputHelpers } from '../input';
import { startNextLoop } from '../next-loop';
import { difficulty } from '../../domain/difficulty';

import type { StageLogicContext } from '../stage-logic-context';

/**
 * ボスロジックファクトリ
 * @param ctx ゲームコンテキスト
 * @returns bosInit, bosUpdate 関数
 */
export function createBossLogic(ctx: StageLogicContext) {
  const { game, audio, particles, hud } = ctx;
  const { sfx } = audio;
  const { rng, rngInt, shuffle } = ctx.rand;
  const { particleSystem, popups } = particles;
  const { twoBeatDuration, doHurt, addScore, record } = hud;

  // --- 入力ヘルパー ---
  const { justPressed, jAct } = createInputHelpers(game.jp);

  /** ポップアップ追加のショートカット */
  function addPopup(x: number, y: number, t: string) { popups.add(x, y, t); }

  // === ボスダメージチェック ===
  function bosChk() {
    const boss = game.bos;
    if (boss.pos >= 1 && boss.pos <= 6) {
      const ai = boss.pos - 1;
      if (boss.armStage[ai] >= ARM_MAX_STAGE && boss.hurtCD <= 0) {
        boss.hurtCD = twoBeatDuration(); if (boss.hasGem) boss.hasGem = false; boss.pos = 0; doHurt();
      }
    }
  }

  /**
   * 決まった個数の宝石を置いたら、先に置いてある宝石へ腕を1本、反撃の届く段階まで伸ばす。
   * 盗まれて置き直しても、同じ個数では2度伸ばさない
   */
  function lungeOnPlace(placedIndex: number) {
    const boss = game.bos;
    if (boss.peds.filter(p => p > 0).length !== difficulty.bossLungeAt(game.loop)[boss.lunges]) return;
    boss.lunges++;
    const targets = boss.peds.flatMap((p, i) =>
      p > 0 && i !== placedIndex && boss.armStage[i] < ARM_COUNTER_STAGE ? [i] : []);
    if (targets.length === 0) return;
    const target = targets[rngInt(0, targets.length - 1)];
    boss.armStage[target] = ARM_COUNTER_STAGE; boss.armDir[target] = 1; boss.armBeat[target] = 0;
    boss.armResting[target] = false; boss.armWarn[target] = 0;
    boss.armTrail.push({ idx: target, life: 8 }); boss.bossPulse = 5;
    addPopup(PED_POS[target].x + 18, PED_POS[target].y + 4, 'GRAB!');
    sfx.warn();
  }

  // === ボス初期化 ===
  function bosInit() {
    assert(game.loop >= 1, 'bosInit: loop must be >= 1');
    game.state = 'boss'; game.beatCtr = 0; game.beatNum = 0; popups.clear();
    // アームスピード — difficulty.ts から
    const baseSpd = difficulty.bossArmSpeed(game.loop);
    const spdVar = game.loop <= 2 ? 1 : 0;
    const baseRest = difficulty.bossArmRest(game.loop);
    const restVar = game.loop <= 2 ? 2 : 1;
    const initDelays = shuffle(Array.from({ length: BOSS_ARM_COUNT }, (_, i) => i * 3).map(d => d + rngInt(0, 2)));
    const spd = [], rest = [];
    for (let i = 0; i < BOSS_ARM_COUNT; i++) {
      spd.push(Math.max(1, baseSpd + rngInt(-spdVar, spdVar)));
      rest.push(Math.max(1, baseRest + rngInt(-restVar, restVar)));
    }
    // シールド — difficulty.ts から
    const totalShields = difficulty.bossShields(game.earnedShields);
    game.bos = {
      pos: 0, hasGem: false,
      peds: new Array(BOSS_ARM_COUNT).fill(0),
      armStage: new Array(BOSS_ARM_COUNT).fill(0), armDir: new Array(BOSS_ARM_COUNT).fill(1),
      armSpeed: spd, armBaseSpd: baseSpd, armSpdVar: spdVar,
      armRest: rest, armBaseRest: baseRest, armRestVar: restVar,
      armBeat: new Array(BOSS_ARM_COUNT).fill(0),
      armResting: new Array(BOSS_ARM_COUNT).fill(true),
      armRestT: [...initDelays],
      armWarn: new Array(BOSS_ARM_COUNT).fill(0),
      shields: totalShields,
      hurtCD: 0, moveCD: 0, won: false, wonT: 0, walkT: 0, prevPos: 0,
      stealAnim: [-1, 0], placeAnim: [-1, 0], shieldAnim: [-1, 0],
      bossAnger: 0, bossPulse: 0, bossBreath: 0,
      counterCD: 0, counterFlash: [-1, 0],
      rageWave: 0,
      lunges: 0,
      quake: 0,
      // パーティクルプール（旧 GameState トップレベルから移動。各ステージ突入時にリセット）
      particles: [], shieldBreak: [], armTrail: [],
    };
  }

  // === ボス更新 ===
  function bosUpdate(nb: boolean) {
    const boss = game.bos;
    if (boss.hurtCD > 0) boss.hurtCD--;
    if (boss.moveCD > 0) boss.moveCD--;
    if (boss.counterCD > 0) boss.counterCD--;
    if (boss.stealAnim[1] > 0) boss.stealAnim[1]--;
    if (boss.placeAnim[1] > 0) boss.placeAnim[1]--;
    if (boss.shieldAnim[1] > 0) boss.shieldAnim[1]--;
    if (boss.counterFlash[1] > 0) boss.counterFlash[1]--;
    if (boss.bossPulse > 0) boss.bossPulse--;
    if (boss.quake > 0) boss.quake--;
    boss.bossBreath += .04;
    if (boss.walkT > 0) boss.walkT--;
    if (boss.won) {
      boss.wonT++;
      if (boss.wonT === BOSS_VICTORY_TIMER) {
        if (difficulty.isTrueEnding(game.loop)) { game.state = 'trueEnd'; game.teT = 0; game.tick = 0; }
        else if (game.loop === 1) { game.state = 'ending1'; game.e1T = 0; game.tick = 0; }
        else startNextLoop(ctx);
      }
      return;
    }
    boss.bossAnger = boss.peds.filter(p => p > 0).length;
    for (let i = 0; i < BOSS_ARM_COUNT; i++) if (boss.armWarn[i] > 0) boss.armWarn[i]--;

    // 移動 ←→ （0-6の循環）
    if (boss.moveCD <= 0) {
      if (justPressed('arrowright')) {
        boss.prevPos = boss.pos; boss.pos = (boss.pos + 1) % 7; boss.moveCD = 3; boss.walkT = 6;
        if (boss.pos === 0) sfx.safe(); else sfx.move();
        if (boss.pos === 0 && !boss.hasGem) boss.hasGem = true; bosChk();
      } else if (justPressed('arrowleft')) {
        boss.prevPos = boss.pos; boss.pos = (boss.pos + 6) % 7; boss.moveCD = 3; boss.walkT = 6;
        if (boss.pos === 0) sfx.safe(); else sfx.move();
        if (boss.pos === 0 && !boss.hasGem) boss.hasGem = true; bosChk();
      }
    }
    if (boss.pos === 0 && !boss.hasGem) boss.hasGem = true;

    // Z = 宝石設置 / シールド
    if (jAct() && boss.pos >= 1 && boss.pos <= 6) {
      const pi = boss.pos - 1; const pp = PED_POS[pi];
      if (boss.hasGem && boss.peds[pi] === 0) {
        boss.peds[pi] = 1; boss.hasGem = false; boss.placeAnim = [pi, 8];
        addScore(500 * game.loop); addPopup(pp.x, pp.y - 20, '+' + 500 * game.loop);
        sfx.gem();
        if (boss.peds.every(p => p > 0)) {
          boss.won = true; boss.wonT = 0; sfx.clear(); sfx.bossDie(); addScore(5000 * game.loop);
          if (game.noDmg) addScore(10000 * game.loop);
          record({
            trueEnd: difficulty.isTrueEnding(game.loop),
            noDamageLoops: game.records.noDamageLoops + (game.noDmg ? 1 : 0),
          });
        } else lungeOnPlace(pi);
      } else if (boss.peds[pi] === 1 && boss.shields > 0) {
        boss.peds[pi] = 2; boss.shields--; boss.shieldAnim = [pi, 8];
        addScore(200 * game.loop); addPopup(pp.x, pp.y - 20, 'SHIELD');
        sfx.guard();
      }
    }
    // ↑ = シールドショートカット
    if (justPressed('arrowup') && boss.pos >= 1 && boss.pos <= 6) {
      const pi = boss.pos - 1; const pp = PED_POS[pi];
      if (boss.peds[pi] === 1 && boss.shields > 0) {
        boss.peds[pi] = 2; boss.shields--; boss.shieldAnim = [pi, 8];
        addScore(200 * game.loop); addPopup(pp.x, pp.y - 20, 'SHIELD');
        sfx.guard();
      }
    }

    // ↓ = カウンターアタック — 接近中の腕を弾く
    if (justPressed('arrowdown') && boss.pos >= 1 && boss.pos <= 6 && boss.counterCD <= 0) {
      const pi = boss.pos - 1;
      if (boss.armStage[pi] >= ARM_COUNTER_STAGE && !boss.armResting[pi]) {
        boss.armStage[pi] = 0; boss.armResting[pi] = true;
        boss.armRestT[pi] = Math.max(2, boss.armBaseRest + 2);
        boss.armDir[pi] = 1; boss.counterCD = twoBeatDuration();
        boss.counterFlash = [pi, 8];
        addScore(300 * game.loop); addPopup(PED_POS[pi].x, PED_POS[pi].y - 20, 'COUNTER!');
        sfx.kill(); game.hitStop = 3;
        particleSystem.spawn(boss.particles, { x: PED_POS[pi].x, y: PED_POS[pi].y - 4, ...PARTICLE_COUNTER });
        boss.bossPulse = 5;
      }
    }

    if (!nb || boss.won) return; // クリアと同じ拍に腕が届いても、傷つけない
    // --- ビートティック ---
    // レイジウェーブ: 怒りレベル >= 3 の時、複数の腕が同時に攻撃
    if (boss.bossAnger >= 3 && boss.rageWave <= 0 && rng() < .08 * boss.bossAnger) {
      boss.rageWave = 1; boss.quake = 6;
      let woken = 0; const target = boss.bossAnger >= 5 ? 3 : 2;
      for (let i = 0; i < BOSS_ARM_COUNT; i++) {
        if (woken >= target) break;
        if (boss.armResting[i] && boss.armRestT[i] > 1) {
          boss.armRestT[i] = 1; woken++;
        }
      }
      if (woken > 0) { sfx.warn(); sfx.zap(); addPopup(BOS_CX, BOS_CY - 40, 'RAGE!'); }
    }
    if (boss.rageWave > 0) boss.rageWave--;
    for (let i = 0; i < BOSS_ARM_COUNT; i++) {
      if (boss.armResting[i]) {
        boss.armRestT[i]--;
        if (boss.armRestT[i] === 2) { boss.armWarn[i] = Math.round(boss.armSpeed[i] * 30 / TICK_RATE * 2 + 12); }
        if (boss.armRestT[i] <= 0) {
          boss.armResting[i] = false; boss.armDir[i] = 1;
          boss.armSpeed[i] = Math.max(1, boss.armBaseSpd + rngInt(-boss.armSpdVar, boss.armSpdVar));
        }
        continue;
      }
      boss.armBeat[i]++;
      if (boss.armBeat[i] >= boss.armSpeed[i]) {
        boss.armBeat[i] = 0;
        boss.armStage[i] += boss.armDir[i];
        if (boss.armStage[i] === 5 && boss.armDir[i] === 1) sfx.warn();
        if (boss.armStage[i] >= ARM_MAX_STAGE) {
          boss.armStage[i] = ARM_MAX_STAGE; boss.armDir[i] = -1; boss.bossPulse = 5;
          const pp = PED_POS[i];
          if (boss.peds[i] === 1) {
            boss.peds[i] = 0; boss.stealAnim = [i, 10]; sfx.steal();
            particleSystem.spawn(boss.particles, { x: pp.x, y: pp.y - 6, ...PARTICLE_STEAL });
            boss.armTrail.push({ idx: i, life: 8 });
          }
          if (boss.peds[i] === 2) {
            boss.peds[i] = 1; boss.shieldAnim = [i, 8];
            boss.shieldBreak.push({ idx: i, life: 10 }); sfx.shieldBreak();
            particleSystem.spawn(boss.particles, { x: pp.x, y: pp.y - 6, ...PARTICLE_SHIELD_BREAK });
          }
          if (boss.pos === i + 1 && boss.hurtCD <= 0) {
            boss.hurtCD = twoBeatDuration(); if (boss.hasGem) boss.hasGem = false; boss.pos = 0; doHurt();
          }
        }
        if (boss.armStage[i] <= 0) {
          boss.armStage[i] = 0; boss.armResting[i] = true;
          boss.armRestT[i] = Math.max(1, boss.armBaseRest + rngInt(-boss.armRestVar, boss.armRestVar));
          if (boss.bossAnger >= 3) boss.armRestT[i] = Math.max(1, boss.armRestT[i] - 1);
          if (boss.bossAnger >= 5) boss.armRestT[i] = Math.max(1, boss.armRestT[i] - 1);
        }
      }
    }
  }

  return { bosInit, bosUpdate };
}
