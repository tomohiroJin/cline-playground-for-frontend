/**
 * KEYS & ARMS — 洞窟ステージロジックモジュール
 * 洞窟ステージの初期化と状態更新（ゲームロジック）を担当する。
 */

import { L1T, POS, NAV, W, H, VICTORY_TIMER, PARTICLE_STEP_DUST } from '../../domain/constants';
import { caveRooms, roomName } from '../../domain/cave-layout';
import { assert } from '../../domain/assert';

import { createInputHelpers, isActionHeld } from '../input';
import { STAGE_TIPS } from '../stage-tips';

import { difficulty } from '../../domain/difficulty';

import type { StageLogicContext } from '../stage-logic-context';

/**
 * 洞窟ロジックファクトリ
 * @param ctx ゲームコンテキスト
 * @returns cavInit, cavUpdate 関数
 */
export function createCaveLogic(ctx: StageLogicContext) {
  const { game, audio, particles, hud, nav } = ctx;
  const { sfx } = audio;
  const { rng, rngInt, rngSpread } = ctx.rand;
  const { particleSystem, popups } = particles;
  const { twoBeatDuration, doHurt, transTo, addScore } = hud;

  // --- 入力ヘルパー ---
  const { justPressed, jAct } = createInputHelpers(game.jp);

  // --- ヘルパー ---
  function addPopup(x: number, y: number, t: string) { popups.add(x, y, t); }

  // 浮遊ほこりを初期パーティクルで満たす（game.cav.dust を直接初期化）
  function initDust() {
    game.cav.dust = [];
    for (let i = 0; i < 15; i++)
      game.cav.dust.push({ x: rng(0, W), y: rng(30, H - 30), vx: rngSpread(.15), vy: rngSpread(.075), s: rng(1, 3), a: rng(.06, .14) });
  }

  function addStepDust(x: number, y: number) {
    particleSystem.spawn(game.cav.stepDust, { x, y, ...PARTICLE_STEP_DUST });
  }

  // === 洞窟初期化 ===
  function cavInit() {
    assert(game.loop >= 1, 'cavInit: loop must be >= 1');
    game.state = 'cave'; game.beatCtr = 0; game.beatNum = 0; popups.clear();
    game.cav = {
      pos: 0, prevPos: -1, dir: 1, keys: [false, false, false], keysPlaced: 0, carrying: false,
      trapOn: false, trapBeat: 0, trapSparks: [], trapWasDanger: 0,
      cageProgress: 0, cageMax: difficulty.cageMax(game.loop), cageHolding: false,
      batPhase: 0, batBeat: 0, batHitAnim: 0, batWasDanger: 0,
      mimicOpen: false, mimicBeat: 0, pryCount: 0, mimicShake: 0, mimicWasDanger: 0, pryDecayT: 0,
      spiderY: 0, spiderBeat: 0, spiderWasDanger: 0,
      hurtCD: 0, actAnim: 0, actType: '', walkAnim: 0, idleT: 0, won: false, wonT: 0,
      trailAlpha: 0, roomNameT: 0, roomName: 'ENTRANCE',
      sparks: [], dust: [], feathers: [], smoke: [], stepDust: [], keySpk: [], drips: [],
    };
    // dust は初期パーティクルで満たす必要があるため game.cav 設定後に実行
    initDust();
  }

  // === 洞窟更新 ===
  function cavUpdate(nb: boolean) {
    const rooms = caveRooms(game.loop);
    const cave = game.cav; if (cave.hurtCD > 0) cave.hurtCD--; if (cave.actAnim > 0) cave.actAnim--; if (cave.batHitAnim > 0) cave.batHitAnim--;
    if (cave.mimicShake > 0) cave.mimicShake--; if (cave.walkAnim > 0) cave.walkAnim--; if (cave.won) { cave.wonT++; if (cave.wonT === VICTORY_TIMER) transTo('PRAIRIE', nav.prairie, 'DEFEAT ENEMIES', STAGE_TIPS.prairie); return; }
    if (cave.trailAlpha > 0) cave.trailAlpha -= .03; if (cave.roomNameT > 0) cave.roomNameT--;
    cave.idleT++;
    // 鍵所持中のきらめき
    if (cave.carrying && game.tick % 4 === 0) cave.keySpk.push({ x: POS[cave.pos].x - 4 + rng(0, 12), y: POS[cave.pos].y - 6 + rng(0, 6), life: 10 });
    if (cave.actAnim <= 0) {
      const n = NAV[cave.pos]; let moved = false; const oldPos = cave.pos;
      if (justPressed('arrowleft') && n.l !== undefined) { cave.pos = n.l; cave.dir = -1; moved = true; }
      if (justPressed('arrowright') && n.r !== undefined) { cave.pos = n.r; cave.dir = 1; moved = true; }
      if (justPressed('arrowdown') && n.d !== undefined) { cave.prevPos = cave.pos; cave.trailAlpha = .3; cave.pos = n.d; sfx.ladder(); cave.walkAnim = 4; cave.idleT = 0; addStepDust(POS[cave.pos].x, POS[cave.pos].y + 20); cave.roomNameT = 25; cave.roomName = roomName(game.loop, cave.pos); }
      else if (justPressed('arrowup') && n.u !== undefined) { cave.prevPos = cave.pos; cave.trailAlpha = .3; cave.pos = n.u; sfx.ladder(); cave.walkAnim = 4; cave.idleT = 0; addStepDust(POS[cave.pos].x, POS[cave.pos].y + 20); cave.roomNameT = 25; cave.roomName = roomName(game.loop, cave.pos); }
      else if (moved) { cave.prevPos = oldPos; cave.trailAlpha = .3; sfx.step(); cave.walkAnim = 3; cave.idleT = 0; addStepDust(POS[cave.pos].x, POS[cave.pos].y + 20);
        if (roomName(game.loop, cave.pos) !== roomName(game.loop, oldPos)) { cave.roomNameT = 40; cave.roomName = roomName(game.loop, cave.pos); } } }
    // === CAGE HOLD メカニクス（TRAPの鍵）===
    const actHeld = isActionHeld(game.kd);
    cave.cageHolding = false;
    if (cave.pos === rooms.cage && !cave.keys[0] && !cave.carrying && !cave.trapOn && actHeld && cave.hurtCD <= 0 && cave.actAnim <= 0) {
      cave.cageHolding = true; cave.idleT = 0; cave.cageProgress += 2.5;
      if (game.tick % 3 === 0) sfx.pry();
      if (cave.cageProgress >= cave.cageMax) { cave.keys[0] = true; cave.carrying = true; addScore(300 * game.loop); sfx.grab(); cave.actAnim = 8; cave.actType = 'reach'; addPopup(POS[rooms.cage].x, POS[rooms.cage].y - 14, '+' + 300 * game.loop); cave.cageProgress = 0; } }
    // ケージ未ホールド時の減衰 — 極めて遅く、ほぼ気付かない
    if (!cave.cageHolding && cave.cageProgress > 0) cave.cageProgress = Math.max(0, cave.cageProgress - .05);
    // トラップ放電時のケージ進捗への影響
    if (cave.pos === rooms.cage && cave.trapOn && cave.cageProgress > 0) cave.cageProgress = Math.max(0, cave.cageProgress - .5);

    // === MIMIC 連打減衰 — 極めて遅く、長時間不在時のみ進捗減少 ===
    if (cave.pos === rooms.mimic && !cave.keys[2] && !cave.mimicOpen && cave.pryCount > 0) { cave.pryDecayT++;
      if (cave.pryDecayT >= 180) { cave.pryDecayT = 0; cave.pryCount = Math.max(0, cave.pryCount - 1); } }
    else cave.pryDecayT = 0;
    if (cave.pos !== rooms.mimic && cave.pryCount > 0 && game.tick % 120 === 0) cave.pryCount = Math.max(0, cave.pryCount - 1);

    if (jAct() && cave.hurtCD <= 0 && cave.actAnim <= 0) { cave.idleT = 0;
      if (cave.pos === rooms.bat && !cave.keys[1] && !cave.carrying && cave.batPhase === 0) { cave.keys[1] = true; cave.carrying = true; addScore(300 * game.loop); sfx.grab(); cave.actAnim = 8; cave.actType = 'atk'; cave.batHitAnim = 10; cave.dir = -1; addPopup(POS[rooms.bat].x, POS[rooms.bat].y - 14, '+' + 300 * game.loop);
        for (let i = 0; i < 8; i++) cave.feathers.push({ x: POS[rooms.bat].x, y: POS[rooms.bat].y - 6, vx: rngSpread(1.5), vy: -rng(0, 2) - 1, life: 12 }); }
      if (cave.pos === rooms.mimic && !cave.keys[2] && !cave.carrying && !cave.mimicOpen) {
        cave.pryCount++; cave.pryDecayT = 0; cave.actAnim = 3; cave.actType = 'pry'; sfx.pry(); cave.mimicShake = 3; cave.dir = 1;
        if (cave.pryCount >= 5) { cave.keys[2] = true; cave.carrying = true; addScore(300 * game.loop); sfx.grab(); cave.actAnim = 8; cave.actType = 'reach'; addPopup(POS[rooms.mimic].x, POS[rooms.mimic].y - 14, '+' + 300 * game.loop); } }
      if (cave.pos === 10 && cave.carrying && cave.spiderY === 0) { cave.carrying = false; cave.keysPlaced++; addScore(500 * game.loop); sfx.set(); cave.actAnim = 8; cave.actType = 'reach'; addPopup(POS[10].x, POS[10].y - 14, '+' + 500 * game.loop);
        if (cave.keysPlaced >= 3) { cave.won = true; cave.wonT = 0; sfx.clear(); addScore(2000 * game.loop); if (game.hp < game.maxHp) game.hp++; addPopup(W / 2, H / 2 - 30, '+' + 2000 * game.loop); } } }
    // 受動ダメージ
    if (cave.hurtCD <= 0 && cave.actAnim <= 0) {
      if (cave.pos === rooms.cage && cave.trapOn && !cave.keys[0]) { cave.hurtCD = twoBeatDuration(); sfx.zap(); cave.actAnim = 8; cave.actType = 'hurt'; doHurt(); cave.idleT = 0;
        for (let i = 0; i < 6; i++) cave.trapSparks.push({ x: POS[rooms.cage].x + rng(-10, 10), y: POS[rooms.cage].y - 6 + rng(0, 10), vx: rngSpread(1.5), vy: -rng(0, 2) - 1, l: 6 }); }
      if (cave.pos === rooms.bat && cave.batPhase === 2 && !cave.keys[1]) { cave.hurtCD = twoBeatDuration(); sfx.hit(); cave.actAnim = 8; cave.actType = 'hurt'; doHurt(); cave.idleT = 0; }
      if (cave.pos === rooms.mimic && cave.mimicOpen && !cave.keys[2]) { cave.hurtCD = twoBeatDuration(); cave.pryCount = Math.max(0, cave.pryCount - 2); cave.actAnim = 8; cave.actType = 'hurt'; sfx.hit(); doHurt(); cave.idleT = 0; }
      if (cave.pos === 10 && cave.spiderY === 2) { cave.hurtCD = twoBeatDuration(); cave.actAnim = 8; cave.actType = 'hurt'; sfx.hit(); doHurt(); cave.idleT = 0;
        if (cave.carrying) { cave.carrying = false; for (let i = 2; i >= 0; i--) { if (cave.keys[i]) { cave.keys[i] = false; break; } } } } }
    cave.trapSparks = cave.trapSparks.filter(s => { s.x += s.vx; s.y += s.vy; s.l--; return s.l > 0; });
    if (!nb) return;
    // 環境水滴
    if (game.beatNum % 4 === 0 && cave.drips.length < 3) {
      const dx = [85, 260, 350][rngInt(0, 2)];
      cave.drips.push({ x: dx + rng(-5, 5), y: L1T + 2, vy: 0, life: 40 });
      if (rng() > .6) sfx.drip(); }
    // ビート更新（安全インジケータ付き）
    const prevTrap = cave.trapOn, prevBat = cave.batPhase, prevMim = cave.mimicOpen, prevSp = cave.spiderY;
    cave.trapBeat++; const tp = difficulty.hazardCycle(game.loop, 6); cave.trapOn = (cave.trapBeat % tp) >= (tp - 2);
    cave.batBeat++; const bp = difficulty.hazardCycle(game.loop, 7); const bc = cave.batBeat % bp;
    if (bc < Math.floor(bp * .4)) cave.batPhase = 0; else if (bc < Math.floor(bp * .7)) cave.batPhase = 1; else cave.batPhase = 2;
    cave.mimicBeat++; const mp = difficulty.hazardCycle(game.loop, 6); cave.mimicOpen = (cave.mimicBeat % mp) >= (mp - 2);
    cave.spiderBeat++; const sp = difficulty.hazardCycle(game.loop, 7); const sc2 = cave.spiderBeat % sp;
    if (sc2 < Math.floor(sp * .35)) cave.spiderY = 0; else if (sc2 < Math.floor(sp * .6)) cave.spiderY = 1; else cave.spiderY = 2;
    // 危険→安全遷移の追跡（0: 安全、>0: 最近危険だった残りフレーム数）
    if (prevTrap && !cave.trapOn) cave.trapWasDanger = 8;
    if (prevBat === 2 && cave.batPhase === 0) cave.batWasDanger = 8;
    if (prevMim && !cave.mimicOpen) cave.mimicWasDanger = 8;
    if (prevSp === 2 && cave.spiderY === 0) cave.spiderWasDanger = 8;
    if (cave.trapWasDanger > 0) cave.trapWasDanger--;
    if (cave.batWasDanger > 0) cave.batWasDanger--;
    if (cave.mimicWasDanger > 0) cave.mimicWasDanger--;
    if (cave.spiderWasDanger > 0) cave.spiderWasDanger--;
  }

  return { cavInit, cavUpdate };
}
