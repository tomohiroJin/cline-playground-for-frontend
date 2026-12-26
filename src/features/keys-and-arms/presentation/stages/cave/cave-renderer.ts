/**
 * KEYS & ARMS — 洞窟ステージ描画モジュール
 * キャラクター、敵、UI、勝利演出の描画を担当する。
 */

import {
  SC, GHOST_SPR, GHOST_DIR, GHOST_DY, K_R, K_RW, K_PK, K_CLR, K_JP, K_AT, K_PR, K_HU, K_CR, K_CRW, K_CJP, K_CCLR, K_CDK, K_CL, K_CL2, K_DK, K_RE, BAT_FU, BAT_FD, BAT_P, KEY_D, BOLT, MIM_C, MIM_CRK, MIM_O, SPIDER, SPIDER_T, DOOR_D,
} from '../../canvas/sprites';
import { L1T, L1B, L2T, L2B, L3T, KY1, POS, W, H } from '../../../domain/constants';
import { HOME_ROOMS, caveRooms } from '../../../domain/cave-layout';
import { drawAtRoom } from './draw-at-room';
import { BG, ON, GH } from '../../canvas/palette';
import { ACTION_LABEL } from '../../../application/input';


import type { EngineContext } from '../../engine-context';

/**
 * 洞窟描画ファクトリ
 * @param ctx ゲームコンテキスト
 * @param drawCaveBG 背景描画関数
 * @returns cavDraw 関数
 */
export function createCaveRenderer(ctx: EngineContext, drawCaveBG: () => void) {
  const { game, draw, hud } = ctx;
  const { $, circle, onFill, rect, txt, txtC, px, drawK } = draw;
  const { beatLength } = hud;

  /** 洞窟描画 */
  function cavDraw() {
    const cave = game.cav; const s = SC; const rooms = caveRooms(game.loop); const wf = Math.floor(game.tick / (beatLength() / 2)) % 2;
    drawCaveBG();

    // 鍵ステータスHUD（上部中央）
    { const kx = W / 2 - 42, ky = 28;
      txt('CAGE', kx - 4, ky + 1, 5, cave.keys[0] || cave.keysPlaced > 0);
      px(KEY_D, kx + 18, ky - 2, 1, cave.keys[0] || cave.keysPlaced > 0);
      txt('BAT', kx + 28, ky + 1, 5, cave.keys[1] || (cave.keysPlaced > 1));
      px(KEY_D, kx + 44, ky - 2, 1, cave.keys[1] || (cave.keysPlaced > 1));
      txt('BOX', kx + 58, ky + 1, 5, cave.keys[2] || (cave.keysPlaced > 2));
      px(KEY_D, kx + 74, ky - 2, 1, cave.keys[2] || (cave.keysPlaced > 2));
    }

    // 部屋名表示
    if (cave.roomNameT > 0) { const rna = Math.min(1, cave.roomNameT / 15);
      $.globalAlpha = rna * .7; txtC(cave.roomName, W / 2, H - 24, 6); $.globalAlpha = 1; }

    // === ゴーストスプライト ===
    for (let i = 0; i < POS.length; i++) { const p = POS[i]; const gs = GHOST_SPR[i]; const gd = GHOST_DIR[i]; const gdy = GHOST_DY[i];
      if (gd < 0) px(gs, p.x - 10, p.y + gdy, s, false, true); else px(gs, p.x - 10, p.y + gdy, s, false); }

    // === トレイルゴースト（前の位置） ===
    if (cave.prevPos >= 0 && cave.trailAlpha > 0) {
      const tp = POS[cave.prevPos]; $.globalAlpha = cave.trailAlpha;
      if (cave.carrying) drawK(K_CR, tp.x - 10, tp.y - 2, s, true, cave.dir);
      else drawK(K_R, tp.x - 10, tp.y, s, true, cave.dir);
      $.globalAlpha = 1; }

    // BAT
    drawAtRoom($, HOME_ROOMS.bat, rooms.bat, () => { const cx = POS[HOME_ROOMS.bat].x, perchY = L1T + 2, midY = L1T + 16, swoopY = L1T + 32;
      px(BAT_P, cx - 12, perchY, s, false); px(BAT_FU, cx - 12, midY, s, false); px(BAT_FD, cx - 12, swoopY, s, false);
      rect(cx + 16, swoopY + 10, 14, 3, true); px(KEY_D, cx + 18, swoopY - 1, s, false);
      if (!cave.keys[1]) { px(KEY_D, cx + 18, swoopY - 1, s, true);
        if (cave.batHitAnim > 0) { const yo = Math.sin(cave.batHitAnim * .5) * 4; px(BAT_FD, cx - 12, perchY - 6 + yo, s, true); }
        else switch (cave.batPhase) { case 0: px(BAT_P, cx - 12, perchY, s, true); break;
          case 1: px(wf ? BAT_FU : BAT_FD, cx - 12, midY, s, true); break;
          case 2: px(wf ? BAT_FU : BAT_FD, cx - 12, swoopY, s, true); break; } }
      if (cave.batPhase === 2 && !cave.keys[1] && Math.floor(game.tick / 4) % 2) txt('!', cx - 20, swoopY + 2, 8);
      if (cave.batWasDanger > 0 && cave.batPhase === 0 && !cave.keys[1]) txt('○', cx - 20, perchY + 4, 7); });

    // CAGE TRAP— ACTホールドでケージ開放
    drawAtRoom($, HOME_ROOMS.cage, rooms.cage, () => { const cx = POS[HOME_ROOMS.cage].x;
      // ケージ枠（バー）
      rect(cx - 22, L2T + 4, 4, L2B - L2T - 8, false); rect(cx + 20, L2T + 4, 4, L2B - L2T - 8, false);
      // ケージバー（縦）
      for (let i = 0; i < 5; i++) rect(cx - 18 + i * 8, L2T + 6, 2, L2B - L2T - 14, false);
      px(BOLT, cx - 16, L2T + 6, s, false); px(BOLT, cx + 8, L2T + 6, s, false); px(KEY_D, cx - 6, L2T + 20, s, false);
      if (!cave.keys[0]) {
        rect(cx - 22, L2T + 4, 4, L2B - L2T - 8, true); rect(cx + 20, L2T + 4, 4, L2B - L2T - 8, true);
        // ケージバー（アクティブ）
        const cageOpen = cave.cageProgress / cave.cageMax;
        for (let i = 0; i < 5; i++) {
          const barShift = cageOpen * ((i % 2 ? -1 : 1) * 3);
          rect(cx - 18 + i * 8 + Math.round(barShift), L2T + 6, 2, L2B - L2T - 14, true); }
        px(BOLT, cx - 16, L2T + 6, s, cave.trapOn); px(BOLT, cx + 8, L2T + 6, s, cave.trapOn); px(KEY_D, cx - 6, L2T + 20, s, true);
        // ケージ進捗バー
        { const bx = cx - 22, by2 = L2B - 10, bw = 44, bh = 5;
          $.fillStyle = GH; $.fillRect(bx, by2, bw, bh);
          $.fillStyle = ON; $.fillRect(bx, by2, Math.floor(bw * cageOpen), bh);
          if (cave.pos === rooms.cage && !cave.carrying && !cave.trapOn)
          { if (cave.cageHolding) { txtC('HOLD', cx, L2B + 10, 5); }
            else { if (Math.floor(game.tick / 16) % 2) txtC('HOLD ' + ACTION_LABEL, cx, L2B + 10, 5); } } }
        // 帯電
        if (cave.trapOn) { onFill(.12 + Math.sin(game.tick * .9) * .06);
          for (let i = 0; i < 6; i++) $.fillRect(cx - 14 + i * 6, L2T + 30 + (i % 2 ? -3 : 3), 5, 2); $.globalAlpha = 1;
          if (Math.floor(game.tick / 3) % 2) txt('!', cx - 4, L2T + 42, 7); }
        if (cave.trapWasDanger > 0 && !cave.trapOn) txt('○', cx - 4, L2T + 42, 7);
        // ホールド振動
        if (cave.cageHolding) { const shk = Math.floor(game.tick / 2) % 2 ? 1 : -1;
          onFill(.15); $.fillRect(cx - 24 + shk, L2T + 2, 48, 2); $.fillRect(cx - 24 - shk, L2B - 4, 48, 2); $.globalAlpha = 1; } }
    });

    $.fillStyle = ON; cave.trapSparks.forEach(sp => { $.globalAlpha = sp.l / 10; $.fillRect(sp.x, sp.y, 2, 2); }); $.globalAlpha = 1;

    // MIMIC（呼吸エフェクト付き）
    drawAtRoom($, HOME_ROOMS.mimic, rooms.mimic, () => { const cx = POS[HOME_ROOMS.mimic].x, by = L2T + 10; const shk = cave.mimicShake > 0 ? (Math.floor(game.tick / 2) % 2 ? 1 : -1) : 0;
      px(MIM_C, cx - 14, by, s, false); px(MIM_O, cx - 14, by - 6, s, false); px(KEY_D, cx - 6, by + 8, s, false);
      if (!cave.keys[2]) {
        if (cave.mimicOpen) { const ch = Math.floor(game.tick / 4) % 2; px(MIM_O, cx - 14 + shk, by - 6 + (ch ? 2 : 0), s, true); if (Math.floor(game.tick / 4) % 2) txt('!', cx - 20, by - 4, 7); }
        else {
          const breathY = Math.sin(game.tick * .04) * .5;
          if (cave.pryCount >= 3) px(MIM_CRK, cx - 14 + shk, by + Math.round(breathY), s, true);
          else px(MIM_C, cx - 14 + shk, by + Math.round(breathY), s, true);
          if (cave.mimicWasDanger > 0) txt('○', cx - 20, by - 4, 7); }
        if (cave.pryCount >= 2) px(KEY_D, cx - 6, by + 8, s, true);
        // 連打進捗バー
        { const bx = cx - 14, by2 = by + 34, bw = 30, bh = 5;
          $.fillStyle = GH; $.fillRect(bx, by2, bw, bh);
          $.fillStyle = ON; $.fillRect(bx, by2, Math.floor(bw * (cave.pryCount / 5)), bh);
          if (cave.pos === rooms.mimic && !cave.carrying && !cave.mimicOpen) { if (Math.floor(game.tick / 16) % 2) txtC('MASH ' + ACTION_LABEL, cx, L2B + 10, 5); } } } });

    // DOOR（pos 10、グローエフェクト付き）
    { const cx = POS[10].x, by = L3T + 4;
      if (cave.keysPlaced > 0) {
        const glw = cave.keysPlaced / 3;
        onFill(.02 * glw + Math.sin(game.tick * .04) * .01 * glw);
        circle(cx, by + 14, 32 + cave.keysPlaced * 6);
        onFill(.06 * glw + Math.sin(game.tick * .06) * .025 * glw);
        circle(cx, by + 14, 20 + cave.keysPlaced * 4);
        $.globalAlpha = 1;
        if (cave.keysPlaced === 3) {
          const gfa = Math.sin(game.tick * .12) * .5 + .5;
          $.fillStyle = `rgba(200,180,80,${gfa * .08})`;
          circle(cx, by + 14, 26 + gfa * 8);
          $.globalAlpha = 1;
        }
      }
      px(DOOR_D, cx - 10, by, s, true);
      for (let i = 0; i < 3; i++) { const fl = i < cave.keysPlaced; $.fillStyle = fl ? ON : GH; $.fillRect(cx - 6 + i * 5, by + 14, 4, 4); if (fl) { $.fillStyle = BG; $.fillRect(cx - 5 + i * 5, by + 15, 2, 2); } }
      // クモ（振動する糸付き）
      const thX = cx + 18, spTY = L3T + 2, spMY = L3T + 16, spBY = by + 18, spYA = [spTY, spMY, spBY], spCY = spYA[cave.spiderY];
      const wobble = cave.spiderY > 0 ? Math.sin(game.tick * .5) * 1.5 : 0;
      $.strokeStyle = ON; $.lineWidth = 1; $.beginPath(); $.moveTo(thX + 9, L3T);
      if (cave.spiderY > 0) { $.quadraticCurveTo(thX + 9 + wobble, (L3T + spCY) / 2, thX + 9, spCY + 4); }
      else { $.lineTo(thX + 9, spCY + 4); } $.stroke();
      px(SPIDER_T, thX + 2, spTY, s, false); px(SPIDER, thX, spMY, s, false); px(SPIDER, thX, spBY, s, false);
      if (cave.spiderY === 0) { px(SPIDER_T, thX + 2, spTY, s, true); if (cave.spiderWasDanger > 0) txt('○', thX - 2, spBY + 18, 7); }
      else { const lw = Math.floor(game.tick / 4) % 2; px(SPIDER, thX + (lw ? 0 : 1), spCY, s, true); }
      if (cave.spiderY === 2 && Math.floor(game.tick / 4) % 2) txt('!', thX - 2, spBY + 18, 7); }

    // 入口矢印
    if (cave.pos === 0) { onFill(.3 + Math.sin(game.tick * .1) * .15);
      $.beginPath(); $.moveTo(2, KY1 + 10); $.lineTo(14, KY1 + 4); $.lineTo(14, KY1 + 16); $.closePath(); $.fill(); $.globalAlpha = 1; }

    // 水滴
    cave.drips = cave.drips.filter(d => { d.vy += .12; d.y += d.vy; d.life--;
      if (d.life > 0 && d.y < L1B) { onFill(.3);
        $.fillRect(d.x, d.y, 2, 3 + d.vy); $.globalAlpha = 1; return true; }
      onFill(.15);
      $.fillRect(d.x - 3, d.y, 2, 1); $.fillRect(d.x + 3, d.y, 2, 1); $.fillRect(d.x, d.y - 1, 1, 1);
      $.globalAlpha = 1; return false; });

    // 浮遊ほこり
    cave.dust.forEach(d => { d.x += d.vx + Math.sin(game.tick * .02 + d.a * 100) * .08; d.y += d.vy;
      if (d.x < 0) d.x = W; if (d.x > W) d.x = 0; if (d.y < 30) d.y = H - 60; if (d.y > H - 30) d.y = 30;
      onFill(d.a * (0.7 + Math.sin(game.tick * .04 + d.x) * .3)); $.fillRect(d.x, d.y, d.s, d.s); $.globalAlpha = 1; });

    // === アクティブナイト ===
    { const p = POS[cave.pos]; const hurting = cave.hurtCD > 0 && Math.floor(game.tick / 3) % 2;
      if (!hurting) { const kx = p.x - 10, ky = p.y; const d = cave.dir;
        const br = cave.idleT > 20 ? Math.sin(game.tick * .06) * .8 : 0;
        if (cave.actAnim > 0) {
          switch (cave.actType) { case 'reach': px(K_RE, kx, ky - 2, s, true); break;
            case 'atk': drawK(K_AT, kx - 2, ky, s, true, d); break;
            case 'pry': drawK(K_PR, kx - 2, ky, s, true, d); break;
            case 'hurt': px(K_HU, kx, ky, s, true); break;
            default: drawK(K_R, kx, ky, s, true, d); }
        } else if (cave.cageHolding) {
          const shk = Math.floor(game.tick / 2) % 2 ? 1 : 0;
          px(K_RE, kx + shk, ky - 2, s, true);
        } else if (cave.walkAnim > 0) {
          const cp = cave.pos;
          if (cp === 2 || cp === 7) px(cave.walkAnim > 2 ? K_CL : K_CL2, kx, ky, s, true);
          else if (cp === 1 || cp === 8) { if (cave.carrying) drawK(cave.walkAnim > 1 ? K_CCLR : K_CR, kx, ky + (cave.walkAnim > 1 ? -2 : 0), s, true, d);
            else drawK(cave.walkAnim > 1 ? K_CLR : K_R, kx, ky + (cave.walkAnim > 1 ? -2 : 0), s, true, d);
          } else if (cp === 3) { if (cave.carrying) drawK(cave.walkAnim > 1 ? K_CJP : K_CR, kx, ky + (cave.walkAnim > 1 ? -8 : -2), s, true, d);
            else drawK(cave.walkAnim > 1 ? K_JP : K_R, kx, ky + (cave.walkAnim > 1 ? -8 : -2), s, true, d);
          } else if (cp === 6) { if (cave.carrying) px(K_CDK, kx, ky + 4, s, true); else px(K_DK, kx, ky + 4, s, true);
          } else { if (cave.carrying) drawK(cave.walkAnim > 1 ? K_CR : K_CRW, kx, ky - 2, s, true, d);
            else drawK(cave.walkAnim > 1 ? K_R : K_RW, kx, ky, s, true, d); }
        } else {
          const cp = cave.pos; const bry = Math.round(br);
          if (cp === 0) drawK(K_PK, kx, ky + bry, s, true, 1);
          else if (cp === 1 || cp === 8) drawK(cave.carrying ? K_CCLR : K_CLR, kx, ky - 2 + bry, s, true, d);
          else if (cp === 3) drawK(cave.carrying ? K_CJP : K_JP, kx, ky - 6 + bry, s, true, d);
          else if (cp === 6) { if (cave.carrying) px(K_CDK, kx, ky + 4, s, true); else px(K_DK, kx, ky + 4, s, true); }
          else if (cp === rooms.bat && !cave.keys[1]) drawK(K_R, kx, ky + bry, s, true, -1);
          else if (cp === rooms.mimic && !cave.keys[2]) drawK(K_R, kx, ky + bry, s, true, 1);
          else if (cp === rooms.cage && !cave.keys[0]) px(K_RE, kx, ky - 2 + bry, s, true);
          else if (cp === 10) px(K_RE, kx, ky - 2 + bry, s, true);
          else if (cave.carrying) drawK(K_CR, kx, ky - 2 + bry, s, true, d);
          else drawK(K_R, kx, ky + bry, s, true, d);
        } } }
    if (cave.won) { const wt = cave.wonT;
      const oa = Math.min(.90, wt / 20 * .90); $.fillStyle = `rgba(176,188,152,${oa})`; $.fillRect(0, 0, W, H);
      if (wt > 8) { const sc2 = Math.min(1, (wt - 8) / 12); $.globalAlpha = sc2;
        txtC('STAGE CLEAR', W / 2, 70, 16); $.globalAlpha = 1; }
      if (wt > 28) { $.globalAlpha = Math.min(1, (wt - 28) / 12);
        const lw = Math.min(100, (wt - 28) * 3); $.fillStyle = ON; $.globalAlpha *= .3;
        $.fillRect(W / 2 - lw / 2, 88, lw, 1); $.globalAlpha = Math.min(1, (wt - 28) / 12);
        txtC('— CAVE —', W / 2, 100, 8); $.globalAlpha = 1; }
      if (wt > 42) { const ka = Math.min(1, (wt - 42) / 12); $.globalAlpha = ka;
        const spread = 60 * (1 - ka) + 0;
        px(KEY_D, W / 2 - 35 - spread * .5, 140, 3, true);
        px(KEY_D, W / 2 - 5, 140 - spread * .3, 3, true);
        px(KEY_D, W / 2 + 25 + spread * .5, 140, 3, true);
        $.globalAlpha = 1; }
      if (wt > 62) { $.globalAlpha = Math.min(1, (wt - 62) / 12);
        txtC('BONUS +' + 2000 * game.loop, W / 2, 185, 8); $.globalAlpha = 1; }
      if (wt > 75 && game.hp === game.maxHp) { $.globalAlpha = Math.min(1, (wt - 75) / 10);
        txtC('HP RECOVERED', W / 2, 205, 6); $.globalAlpha = 1; }
      if (wt > 88) { $.globalAlpha = Math.min(1, (wt - 88) / 15);
        txtC('The prairie awaits...', W / 2, 240, 6); $.globalAlpha = 1; }
      if (wt > 12) { onFill(.25 + Math.sin(game.tick * .2) * .1);
        const sx2 = W / 2 - 80 + (game.tick * 17) % 160, sy2 = 60 + (game.tick * 13 + wt * 7) % 180;
        $.fillRect(sx2, sy2, 2, 2); $.globalAlpha = 1; }
    }
  }

  return cavDraw;
}
