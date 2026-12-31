/**
 * KEYS & ARMS — 草原ステージロジックモジュール
 * 草原ステージの初期化と状態更新（ゲームロジック）を担当する。
 */

import { W, GRS_LY, GRS_EX, VICTORY_TIMER, SHIELD_KILL_INTERVAL } from '../../domain/constants';
import { assert } from '../../domain/assert';
import { createInputHelpers } from '../input';
import { STAGE_TIPS } from '../stage-tips';
import { TAU } from '../../domain/math';
import { difficulty } from '../../domain/difficulty';

import type { StageLogicContext } from '../stage-logic-context';
import type { PrairieEnemy, PrairieState } from '../../domain/types/stage';

/**
 * 草原ロジックファクトリ
 * @param ctx ゲームコンテキスト
 * @returns grsInit, grsUpdate 関数
 */
export function createPrairieLogic(ctx: StageLogicContext) {
  const { game, audio, particles, hud, nav } = ctx;
  const { sfx } = audio;
  const { rng, rngInt } = ctx.rand;
  const { particleSystem, popups } = particles;
  const { beatLength, twoBeatDuration, doHurt, transTo, addScore, record } = hud;

  // --- 入力ヘルパー ---
  const { justPressed } = createInputHelpers(game.jp);

  /** ポップアップ追加のショートカット */
  function addPopup(x: number, y: number, t: string) { popups.add(x, y, t); }

  /** 草の初期化 */
  function initGrass() {
    game.grs.grass = [];
    for (let i = 0; i < 30; i++) game.grs.grass.push({
      x: rng(0, W), y: GRS_LY[rngInt(0, 2)] + rng(42, 48), h: rng(3, 8), ph: rng(0, TAU)
    });
  }

  /** レーン位置にデスパーティクルを生成 — スウィープ/攻撃/ガードキル共通 */
  function grsDeathParticles(lane: number, n: number, spread: number) {
    const ex = GRS_EX[0] + 70, ey = GRS_LY[lane] + 14;
    particleSystem.spawn(game.grs.dead, { x: ex, y: ey, n, vxSpread: spread, vySpread: spread * .7, life: 12, s: 3, rot: true });
  }

  /** シールドオーブドロップの確認・付与 — スウィープ/通常キル共通 */
  function grsCheckShieldDrop(prairie: PrairieState, lane: number) {
    if (prairie.kills >= prairie.nextShieldAt && game.earnedShields < 4) {
      game.earnedShields++; prairie.nextShieldAt += SHIELD_KILL_INTERVAL;
      prairie.shieldOrbs.push({ y: GRS_LY[lane] + 20, alpha: 1, t: 0 });
      addPopup(W / 2, 20, 'SHIELD +1'); sfx.guard();
    }
  }

  /** キル時のコンボ加算 — スウィープ/通常パス共通 */
  function grsComboHit(prairie: PrairieState) {
    prairie.kills++; prairie.combo++; prairie.comboT = beatLength() * 5;
    if (prairie.combo > prairie.maxCombo) prairie.maxCombo = prairie.combo;
    record({ maxCombo: prairie.combo });
  }

  /** 鎧を割り、1歩下がらせる。倒してはいないので、コンボは増えも切れもしない */
  function breakArmor(e: PrairieEnemy) {
    e.type = 'slime'; e.step = 1;
    addScore(50 * game.loop); sfx.guard();
    addPopup(GRS_EX[0] + 75, GRS_LY[e.lane] + 4, 'CLANG!');
    grsDeathParticles(e.lane, 4, 1);
  }

  /** 空振り。コンボが切れ、よろけて少しの間攻撃できない */
  function whiff(prairie: PrairieState, lane: number) {
    prairie.miss.push({ lane, life: 5 }); prairie.combo = 0;
    prairie.stagger = difficulty.grassWhiffStagger(game.loop);
  }

  /** 敵ファクトリ — difficulty.ts から構成 */
  function spawnEnemy(prairie: PrairieState) {
    const ln = rngInt(0, 2);
    if (prairie.ens.some(e => e.lane === ln && e.step >= 2 && !e.dead)) return false;
    let beh = 'normal', type = 'slime'; const r = rng();
    const mix = difficulty.grassEnemyMix(game.loop);
    if (r < mix.shifter) { beh = 'shifter'; type = 'goblin'; }
    else if (r > 1 - mix.dasher) { beh = 'dasher'; type = 'skel'; }
    else if (r < mix.shifter + mix.armored) type = 'armor';
    let shDir = rng() < .5 ? 1 : -1;
    if (ln === 0) shDir = 1; if (ln === 2) shDir = -1;
    prairie.ens.push({ lane: ln, step: 3, type, beh, dead: false,
      wait: 0, shiftDir: shDir, shifted: false, dashReady: false, dashFlash: 0, spawnT: 4 });
    prairie.spawned++; return true;
  }

  // === 草原初期化 ===
  function grsInit() {
    assert(game.loop >= 1, 'grsInit: loop must be >= 1');
    game.state = 'grass'; game.beatCtr = 0; game.beatNum = 0;
    popups.clear();
    const g = difficulty.grassGoal(game.loop); game.earnedShields = 0;
    game.grs = {
      ens: [], kills: 0, goal: g, maxSpawn: Math.floor(g * 1.6) + 4, spawned: 0, guards: 3,
      atkAnim: [-1, 0], atkCD: 0, stagger: 0, guardAnim: 0, guardFlash: 0, hurtCD: 0,
      combo: 0, comboT: 0, maxCombo: 0, won: false, wonT: 0,
      shieldOrbs: [], nextShieldAt: SHIELD_KILL_INTERVAL,
      sweepReady: false, sweepFlash: 0,
      // パーティクルプール（旧 GameState トップレベルから移動）
      slash: [], dead: [], grass: [], laneFlash: [], miss: []
    };
    // game.grs 代入後に草を生成（代入で grass が空に上書きされるため）
    initGrass();
  }

  // === 草原更新 ===
  function grsUpdate(nb: boolean) {
    const prairie = game.grs;
    if (prairie.hurtCD > 0) prairie.hurtCD--;
    if (prairie.atkAnim[1] > 0) prairie.atkAnim[1]--;
    if (prairie.atkCD > 0) prairie.atkCD--;
    if (prairie.stagger > 0) prairie.stagger--;
    if (prairie.guardAnim > 0) prairie.guardAnim--;
    if (prairie.guardFlash > 0) prairie.guardFlash--;
    if (prairie.sweepFlash > 0) prairie.sweepFlash--;
    if (prairie.comboT > 0) prairie.comboT--; // 表示タイマーのみ、コンボは時間でリセットしない
    // シールドオーブ浮遊アニメーション
    prairie.shieldOrbs = prairie.shieldOrbs.filter(o => { o.t++; o.y -= 1.5; o.alpha = Math.max(0, 1 - o.t / 20); return o.t < 20; });
    if (prairie.won) { prairie.wonT++; if (prairie.wonT === VICTORY_TIMER) transTo('CASTLE', nav.boss, 'SET 6 GEMS', STAGE_TIPS.castle); return; }
    prairie.ens.forEach(e => { if (e.dashFlash > 0) e.dashFlash--; if (e.spawnT > 0) e.spawnT--; });

    // 攻撃 (↑→↓ = レーン 0,1,2)
    if (prairie.atkCD <= 0 && prairie.stagger <= 0) {
      const ak: [string, number][] = [['arrowup', 0], ['arrowright', 1], ['arrowdown', 2]];
      for (const [k, l] of ak) {
        if (justPressed(k)) {
          prairie.atkAnim = [l, 5]; prairie.atkCD = 2; sfx.kill();
          let hit = false;
          // スウィープ: コンボ >= 4 → step-0の全敵をヒット
          if (prairie.sweepReady) {
            prairie.sweepReady = false; prairie.sweepFlash = 8;
            for (let i = 0; i < prairie.ens.length; i++) {
              const e = prairie.ens[i];
              if (!e.dead && e.step === 0) {
                e.dead = true; grsComboHit(prairie);
                const pts = (200 + prairie.combo * 60) * game.loop; addScore(pts); hit = true;
                addPopup(GRS_EX[0] + 75, GRS_LY[e.lane] + 4, 'SWEEP +' + pts);
                grsDeathParticles(e.lane, 10, 2);
                prairie.slash.push({ lane: e.lane, life: 6, hit: true });
              }
            }
            if (hit) sfx.combo(8);
            prairie.combo = 0; prairie.comboT = 0;
            grsCheckShieldDrop(prairie, l);
          } else {
            // 通常の単レーン攻撃
            for (let i = 0; i < prairie.ens.length; i++) {
              const e = prairie.ens[i];
              if (!e.dead && e.lane === l && e.step === 0) {
                hit = true;
                if (e.type === 'armor') { breakArmor(e); break; }
                e.dead = true; grsComboHit(prairie);
                if (prairie.combo > 1) sfx.combo(Math.min(prairie.combo, 8));
                const pts = (100 + prairie.combo * 40) * game.loop; addScore(pts);
                addPopup(GRS_EX[0] + 75, GRS_LY[l] + 4, prairie.combo > 2 ? pts + ' x' + prairie.combo : '+' + pts);
                grsDeathParticles(l, 8, 1.5);
                break;
              }
            }
            prairie.slash.push({ lane: l, life: 6, hit });
            if (hit) grsCheckShieldDrop(prairie, l);
          }
          if (!hit) whiff(prairie, l);
          // コンボ4でスウィープ発動
          if (prairie.combo >= 4 && !prairie.sweepReady) { prairie.sweepReady = true; sfx.gem(); }
          break;
        }
      }
    }

    // ガード (←) — 攻撃と同ティックで使用可能。空振りでよろけている間も使える
    if (justPressed('arrowleft') && prairie.guards > 0 && prairie.atkCD <= 0) {
      for (let i = 0; i < prairie.ens.length; i++) {
        const e = prairie.ens[i];
        if (!e.dead && e.step === 0) {
          e.dead = true; prairie.kills++; addScore(50 * game.loop);
          addPopup(GRS_EX[0] + 75, GRS_LY[e.lane] + 4, '+' + 50 * game.loop);
          grsDeathParticles(e.lane, 4, 1);
          break;
        }
      }
      prairie.guards--; prairie.guardAnim = 6; prairie.guardFlash = 4; prairie.atkCD = 3; sfx.guard();
    }

    if (!nb) return;
    prairie.ens = prairie.ens.filter(e => !e.dead);

    // 騎士に到達した敵
    for (let i = prairie.ens.length - 1; i >= 0; i--) {
      if (prairie.ens[i].step <= -1) {
        prairie.ens[i].dead = true;
        if (prairie.hurtCD <= 0) { prairie.hurtCD = twoBeatDuration(); prairie.combo = 0; doHurt(); }
      }
    }

    // 行動別の敵移動
    prairie.ens.forEach(e => {
      if (e.dead || e.spawnT > 0) return;
      if (e.beh === 'dasher') {
        if (e.step === 2 && !e.dashReady) { e.dashReady = true; e.dashFlash = 4; return; }
        if (e.dashReady) { e.step = 0; e.dashReady = false; e.dashFlash = 3; prairie.laneFlash.push({ lane: e.lane, life: 4 }); return; }
      }
      if (e.beh === 'shifter' && e.step === 2 && !e.shifted) {
        e.shifted = true; const nl = e.lane + e.shiftDir;
        if (nl >= 0 && nl <= 2) { prairie.laneFlash.push({ lane: e.lane, life: 3 }); e.lane = nl; }
      }
      if (e.wait > 0) { e.wait--; return; }
      e.step--;
    });

    // スポーン余剰
    if (prairie.spawned < prairie.maxSpawn && !prairie.won) {
      const iv = Math.max(1, 3 - Math.floor((game.loop - 1) / 1));
      if (game.beatNum % iv === 0) spawnEnemy(prairie);
      if (game.loop >= 2 && game.beatNum % 3 === 1 && prairie.spawned < prairie.maxSpawn) spawnEnemy(prairie);
      if (game.loop >= 4 && game.beatNum % 4 === 2 && prairie.spawned < prairie.maxSpawn) spawnEnemy(prairie);
    }

    prairie.ens = prairie.ens.filter(e => !e.dead);
    if (prairie.kills >= prairie.goal && !prairie.won) { prairie.won = true; prairie.wonT = 0; sfx.clear(); addScore(3000 * game.loop); if (game.hp < game.maxHp) game.hp++; }
  }

  return { grsInit, grsUpdate };
}
