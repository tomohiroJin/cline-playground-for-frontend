/**
 * ボスシーンレンダラー
 * ボス顔、台座、セーフゾーン、プレイヤー、HUD、勝利演出の描画を担当。
 */

import { W, H, BOS_CX, BOS_CY, SAFE_X, SAFE_Y, PED_POS } from '../../../domain/constants';
import { BG, GH, ON } from '../../canvas/palette';
import { K_RW, K_F } from '../../canvas/sprites';
import { TAU } from '../../../domain/math';
import { difficulty } from '../../../domain/difficulty';
import type { EngineContext } from '../../engine-context';
import { ACTION_LABEL } from '../../../application/input';
import { playerXY } from '../../../domain/boss-helpers';

/**
 * ボスシーンレンダラーファクトリ
 * @returns drawBossScene 関数
 */
export function createBossSceneRenderer(ctx: EngineContext) {
  const { game, draw, particles, hud } = ctx;
  const { $, circle, circleS, onFill, onStroke, txt, txtC, px, iGem, iBoss } = draw;
  const { particleSystem, popups } = particles;
  const { twoBeatDuration } = hud;

  return function drawBossScene() {
    const boss = game.bos;

    // === ボスの顔 ===
    const breathOff = Math.sin(boss.bossBreath) * 1.5;
    const angerSh = boss.bossAnger >= 4 ? Math.sin(game.tick * .35) * boss.bossAnger * .25 : 0;
    const bfx = BOS_CX + angerSh, bfy = BOS_CY + breathOff;
    const pp2 = playerXY(boss.pos); const edx = pp2.x - bfx, edy = pp2.y - bfy;
    const ed = Math.sqrt(edx * edx + edy * edy) || 1; const enx = edx / ed * 2.5, eny = edy / ed * 2;
    iBoss(bfx, bfy, true);
    $.fillStyle = ON;
    $.fillRect(bfx - 9 + enx, bfy - 6 + eny, 2, 2);
    $.fillRect(bfx - 2 + enx, bfy - 6 + eny, 2, 2);
    $.fillRect(bfx + 5 + enx, bfy - 6 + eny, 2, 2);
    if (boss.bossPulse > 0) {
      $.strokeStyle = ON; $.lineWidth = 2; $.globalAlpha = boss.bossPulse / 5 * .25;
      circleS(bfx, bfy, 28 + (5 - boss.bossPulse) * 4);
      $.lineWidth = 1; $.globalAlpha = 1;
    }
    if (boss.bossAnger >= 3) {
      const nRings = Math.min(3, boss.bossAnger - 2);
      for (let r = 0; r < nRings; r++) {
        onStroke(.04 + Math.sin(game.tick * .1 + r * .7) * .02);
        const ar = 30 + boss.bossAnger * 2 + r * 8 + Math.sin(game.tick * .08 + r) * 2;
        circleS(bfx, bfy, ar);
      } $.globalAlpha = 1;
    }
    const nrHot = boss.armStage.filter((s: number) => s >= 4).length;
    if (nrHot > 0) {
      onFill(.03 * nrHot + Math.sin(game.tick * .2) * .01);
      circle(bfx, bfy, 26 + nrHot * 2); $.globalAlpha = 1;
    }
    if (boss.bossAnger >= 4 && game.tick % Math.max(8, 20 - boss.bossAnger * 2) < 2) {
      onStroke(.08); circleS(bfx, bfy, 28); $.globalAlpha = 1;
    }

    // === 台座と宝石 ===
    for (let i = 0; i < 6; i++) {
      const pp = PED_POS[i];
      onFill(.18); $.fillRect(pp.x - 8, pp.y + 8, 16, 6);
      $.globalAlpha = .1; $.fillRect(pp.x - 6, pp.y + 5, 12, 4); $.globalAlpha = 1;
      $.globalAlpha = .15; txt(String(i + 1), pp.x - 3, pp.y + 16, 5); $.globalAlpha = 1;

      if (boss.peds[i] === 1 || boss.peds[i] === 2) {
        const beamAlpha = .04 + Math.sin(game.tick * .08 + i * 1.2) * .02;
        $.fillStyle = `rgba(160,200,120,${beamAlpha})`;
        $.fillRect(pp.x - 2, 0, 4, pp.y);
      }
      if (boss.peds[i] >= 1) {
        let gy = pp.y - 12;
        if (boss.placeAnim[0] === i && boss.placeAnim[1] > 0) gy -= boss.placeAnim[1] * 2;
        iGem(pp.x - 8, gy, true);
        onFill(.05 + Math.sin(game.tick * .1 + i) * .02);
        circle(pp.x, gy + 9, 10); $.globalAlpha = 1;
        if (game.tick % 14 < 2) {
          onFill(.3); $.fillRect(pp.x - 3 + Math.sin(game.tick * .4 + i) * 5, gy - 2, 2, 2); $.globalAlpha = 1;
        }
      } else { iGem(pp.x - 8, pp.y - 12, false); }

      if (boss.peds[i] === 2) {
        $.strokeStyle = ON; $.lineWidth = 2; $.globalAlpha = .4 + Math.sin(game.tick * .1 + i) * .08;
        $.beginPath(); $.arc(pp.x, pp.y - 4, 14, Math.PI, 0); $.stroke();
        $.globalAlpha = .05; $.beginPath(); $.arc(pp.x, pp.y - 4, 14, Math.PI, 0); $.fill();
        $.globalAlpha = 1; $.lineWidth = 1;
      }
      const stg = boss.armStage[i];
      if (stg > 0 || boss.armWarn[i] > 0) {
        const arcEnd = -Math.PI / 2 + TAU * (stg / 6);
        $.strokeStyle = ON; $.lineWidth = 2;
        $.globalAlpha = stg >= 5 ? .35 : stg >= 3 ? .2 : .1;
        $.beginPath(); $.arc(pp.x, pp.y, 14, -Math.PI / 2, arcEnd); $.stroke();
        $.lineWidth = 1; $.globalAlpha = 1;
        if (boss.armWarn[i] > 0 && Math.floor(boss.armWarn[i] / 4) % 2) {
          $.strokeStyle = ON; $.lineWidth = 2; $.globalAlpha = .2;
          circleS(pp.x, pp.y, 14); $.lineWidth = 1; $.globalAlpha = 1;
        }
      }
      if (boss.stealAnim[0] === i && boss.stealAnim[1] > 0) {
        $.globalAlpha = boss.stealAnim[1] / 10; txtC('LOST!', pp.x, pp.y - 26, 7);
        onFill(boss.stealAnim[1] / 10 * .12); circle(pp.x, pp.y, 18); $.globalAlpha = 1;
      }
    }

    // シールドブレイクエフェクト
    boss.shieldBreak = boss.shieldBreak.filter(sb => {
      sb.life--; if (sb.life <= 0) return false;
      const pp = PED_POS[sb.idx]; const r = 12 + (10 - sb.life) * 2.5;
      $.strokeStyle = ON; $.lineWidth = 2; $.globalAlpha = sb.life / 10 * .3;
      circleS(pp.x, pp.y, r);
      for (let f = 0; f < 3; f++) {
        const a = f * TAU / 3 + (10 - sb.life) * .15;
        $.fillStyle = ON; $.fillRect(pp.x + Math.cos(a) * r - 1, pp.y + Math.sin(a) * r - 1, 3, 2);
      }
      $.globalAlpha = 1; $.lineWidth = 1; return true;
    });

    // === セーフゾーン ===
    const safeGlow = boss.pos === 0 ? .08 : .04;
    onFill(safeGlow + Math.sin(game.tick * .08) * .01); $.fillRect(SAFE_X - 22, SAFE_Y - 24, 44, 52); $.globalAlpha = 1;
    onStroke(.18); $.strokeRect(SAFE_X - 22, SAFE_Y - 24, 44, 52); $.globalAlpha = 1;
    onFill(.12);
    $.fillRect(SAFE_X - 22, SAFE_Y - 24, 4, 4); $.fillRect(SAFE_X + 18, SAFE_Y - 24, 4, 4);
    $.fillRect(SAFE_X - 22, SAFE_Y + 24, 4, 4); $.fillRect(SAFE_X + 18, SAFE_Y + 24, 4, 4); $.globalAlpha = 1;
    $.globalAlpha = boss.pos === 0 ? .4 : .25; txt('SAFE', SAFE_X - 12, SAFE_Y - 20, 5); $.globalAlpha = 1;
    onFill(.35); $.fillRect(SAFE_X - 9, SAFE_Y + 8, 18, 11);
    $.globalAlpha = .2; $.fillRect(SAFE_X - 7, SAFE_Y + 6, 14, 3);
    $.fillRect(SAFE_X - 10, SAFE_Y + 18, 20, 2);
    $.fillStyle = BG; $.globalAlpha = .3; $.fillRect(SAFE_X - 1, SAFE_Y + 12, 3, 3); $.globalAlpha = 1;
    if (!boss.hasGem && boss.pos !== 0) {
      $.globalAlpha = .55; iGem(SAFE_X - 8, SAFE_Y - 10, true); $.globalAlpha = 1;
      onFill(.04 + Math.sin(game.tick * .1) * .02); circle(SAFE_X, SAFE_Y - 2, 16); $.globalAlpha = 1;
      if (game.tick % 18 < 2) {
        onFill(.2); $.fillRect(SAFE_X - 4 + Math.random() * 8, SAFE_Y - 12 + Math.random() * 6, 2, 2); $.globalAlpha = 1;
      }
    }

    // === アクティブプレイヤー ===
    const destP = playerXY(boss.pos);
    let plx = destP.x, ply = destP.y;
    if (boss.walkT > 0) {
      const t = boss.walkT / 6;
      const fromP = playerXY(boss.prevPos);
      plx = fromP.x + (destP.x - fromP.x) * (1 - t);
      ply = fromP.y + (destP.y - fromP.y) * (1 - t);
    }
    if (!(boss.hurtCD > 0 && Math.floor(game.tick / 3) % 2)) {
      const br = Math.sin(boss.bossBreath) * .4;
      if (boss.walkT > 0 && Math.floor(boss.walkT / 2) % 2) px(K_RW, plx - 10, ply - 12 + br, 2, true);
      else px(K_F, plx - 10, ply - 12 + br, 2, true);
      if (boss.hasGem) {
        iGem(plx - 8, ply - 28, true);
        if (game.tick % 8 < 2) {
          onFill(.25); $.fillRect(plx - 3 + Math.random() * 6, ply - 30 + Math.random() * 5, 2, 2); $.globalAlpha = 1;
        }
      }
    }
    onStroke(.15 + Math.sin(game.tick * .1) * .05); circleS(plx, ply + 2, 18); $.globalAlpha = 1;
    if (boss.walkT === 4) {
      onFill(.12); $.fillRect(plx - 5, ply + 16, 3, 2); $.fillRect(plx + 2, ply + 16, 3, 2); $.globalAlpha = 1;
    }

    // === HUD ===
    const placed = boss.peds.filter((p: number) => p > 0).length;
    txt('GEM', 14, 34, 5);
    for (let i = 0; i < 6; i++) {
      const gx = 48 + i * 18, gy = 30;
      if (i < placed) {
        $.fillStyle = ON; $.beginPath(); $.moveTo(gx + 5, gy); $.lineTo(gx + 10, gy + 5);
        $.lineTo(gx + 5, gy + 10); $.lineTo(gx, gy + 5); $.fill();
      } else {
        onStroke(.18); $.beginPath();
        $.moveTo(gx + 5, gy); $.lineTo(gx + 10, gy + 5); $.lineTo(gx + 5, gy + 10); $.lineTo(gx, gy + 5); $.closePath(); $.stroke(); $.globalAlpha = 1;
      }
      if (i === placed - 1 && boss.placeAnim[1] > 0) {
        onFill(boss.placeAnim[1] / 8 * .3); circle(gx + 5, gy + 5, 8); $.globalAlpha = 1;
      }
    }
    txt('SHLD', 286, 34, 5);
    for (let i = 0; i < boss.shields; i++) {
      onStroke(.5); circleS(330 + i * 14, 38, 5);
      onFill(.08); circle(330 + i * 14, 38, 5); $.globalAlpha = 1;
    }
    const activeN = boss.armStage.filter((s: number) => s > 0).length;
    if (activeN > 0) { $.globalAlpha = .3; txt('ARMS:' + activeN, 175, 34, 5); $.globalAlpha = 1; }

    // アクションヒント
    if (boss.pos >= 1 && boss.pos <= 6) {
      const pi = boss.pos - 1; const pp = PED_POS[pi];
      if (boss.hasGem && boss.peds[pi] === 0) {
        $.globalAlpha = .45 + Math.sin(game.tick * .12) * .12;
        txtC(ACTION_LABEL + ':SET', pp.x, pp.y + 24, 5); $.globalAlpha = 1;
      } else if (boss.peds[pi] === 1 && boss.shields > 0) {
        $.globalAlpha = .45 + Math.sin(game.tick * .12) * .12;
        txt('↑:SHLD', pp.x - 16, pp.y + 24, 5); $.globalAlpha = 1;
      }
      if (boss.armStage[pi] >= 3 && !boss.armResting[pi] && boss.counterCD <= 0) {
        $.globalAlpha = .5 + Math.sin(game.tick * .25) * .2;
        txt('↓:CTR', pp.x - 14, pp.y + 34, 5); $.globalAlpha = 1;
      }
    }
    if (boss.pos === 0) {
      if (boss.hasGem) { $.globalAlpha = .35; txt('← →', SAFE_X - 10, SAFE_Y - 32, 5); $.globalAlpha = 1; }
      else { $.globalAlpha = .25 + Math.sin(game.tick * .1) * .08; txt('GEM!', SAFE_X - 10, SAFE_Y - 32, 5); $.globalAlpha = 1; }
    }

    // カウンターフラッシュ
    if (boss.counterFlash[1] > 0 && boss.counterFlash[0] >= 0) {
      const cfp = PED_POS[boss.counterFlash[0]]; const cfa = boss.counterFlash[1] / 8;
      $.strokeStyle = ON; $.lineWidth = 3; $.globalAlpha = cfa * .4;
      circleS(cfp.x, cfp.y, 8 + (8 - boss.counterFlash[1]) * 4);
      for (let r = 0; r < 6; r++) {
        const a = r * Math.PI / 3 + game.tick * .1; const rl = 10 + (8 - boss.counterFlash[1]) * 3;
        $.beginPath(); $.moveTo(cfp.x + Math.cos(a) * 6, cfp.y + Math.sin(a) * 6);
        $.lineTo(cfp.x + Math.cos(a) * rl, cfp.y + Math.sin(a) * rl); $.stroke();
      }
      $.lineWidth = 1; $.globalAlpha = 1;
    }
    if (boss.counterCD > 0) {
      const maxCD = twoBeatDuration(); const cdPct = boss.counterCD / maxCD;
      const pxy = playerXY(boss.pos);
      $.fillStyle = GH; $.fillRect(pxy.x - 12, pxy.y + 20, 24, 3);
      $.fillStyle = ON; $.fillRect(pxy.x - 12, pxy.y + 20, Math.floor(24 * (1 - cdPct)), 3);
    }

    // レイジウェーブフラッシュ
    if (boss.rageWave > 0 || boss.quake > 0) {
      const ra = Math.max(boss.rageWave, boss.quake) / 6;
      onFill(ra * .06); $.fillRect(0, 0, W, H); $.globalAlpha = 1;
    }
    if (boss.rageWave > 0 && boss.rageWave < 8) {
      const rfa = (8 - boss.rageWave) / 8;
      $.fillStyle = `rgba(40,10,0,${rfa * .15})`; $.fillRect(0, 0, W, H); $.globalAlpha = 1;
    }

    particleSystem.updateAndDraw(boss.particles);
    popups.updateAndDraw();

    // === 勝利演出 ===
    if (boss.won) {
      const wt = boss.wonT;
      if (wt < 4) { $.fillStyle = BG; $.globalAlpha = (4 - wt) / 4 * .4; $.fillRect(0, 0, W, H); $.globalAlpha = 1; }
      if (wt < 40) {
        const sh = (40 - wt) * .6 * Math.sin(game.tick * 1.2);
        iBoss(BOS_CX + sh, BOS_CY, true);
        for (let i = 0; i < 6; i++) {
          const pp = PED_POS[i]; const ext = Math.max(0, 1 - wt / 25);
          if (ext > .05) {
            $.strokeStyle = ON; $.lineWidth = 3; $.globalAlpha = ext * .35;
            $.beginPath(); $.moveTo(BOS_CX, BOS_CY);
            $.lineTo(BOS_CX + (pp.x - BOS_CX) * ext, BOS_CY + (pp.y - BOS_CY) * ext); $.stroke();
            $.globalAlpha = 1; $.lineWidth = 1;
          }
        }
        if (wt > 15 && wt % 2 === 0) {
          onFill(.3);
          for (let i = 0; i < 6; i++) {
            const a = Math.random() * TAU, r = Math.random() * 30 + 10;
            $.fillRect(BOS_CX + Math.cos(a) * r - 1, BOS_CY + Math.sin(a) * r - 1, 3, 3);
          }
          $.globalAlpha = 1;
        }
      }
      if (wt < 70) {
        for (let i = 0; i < 6; i++) {
          const pp = PED_POS[i];
          onFill(Math.max(0, .22 * Math.sin(game.tick * .25 + i) - .012 * (wt - 20)));
          circle(pp.x, pp.y, 8 + Math.sin(game.tick * .25 + i) * 3);
        } $.globalAlpha = 1;
      }
      const oa = Math.min(.92, Math.max(0, (wt - 15) / 25 * .92));
      $.fillStyle = `rgba(176,188,152,${oa})`; $.fillRect(0, 0, W, H);
      if (wt > 35) {
        $.globalAlpha = Math.min(1, (wt - 35) / 18); txtC('DEFEATED!', W / 2, 56, 18);
        $.globalAlpha *= .06; txtC('DEFEATED!', W / 2 + 1, 57, 18); $.globalAlpha = 1;
      }
      if (wt > 55) {
        $.globalAlpha = Math.min(1, (wt - 55) / 14);
        const lw = Math.min(130, (wt - 55) * 2.5); $.fillStyle = ON; $.globalAlpha *= .3;
        $.fillRect(W / 2 - lw / 2, 78, lw, 1); $.fillRect(W / 2 - lw / 2 - 2, 77, 2, 3); $.fillRect(W / 2 + lw / 2, 77, 2, 3);
        $.globalAlpha = Math.min(1, (wt - 55) / 14);
        txtC('— CASTLE —', W / 2, 90, 8); $.globalAlpha = 1;
      }
      if (wt > 70) {
        for (let i = 0; i < 6; i++) {
          const delay = i * 4; const ga = Math.min(1, Math.max(0, (wt - 70 - delay) / 10));
          $.globalAlpha = ga; const bounce = ga < 1 ? 12 * (1 - ga) : Math.sin(game.tick * .12 + i) * .5;
          iGem(W / 2 - 55 + i * 20, 124 - bounce, true);
          if (ga >= 1 && game.tick % (10 + i * 2) < 2) {
            $.globalAlpha = .25;
            $.fillRect(W / 2 - 50 + i * 20 + Math.random() * 8, 120 + Math.random() * 8, 2, 2);
          }
        } $.globalAlpha = 1;
      }
      if (wt > 90) {
        $.globalAlpha = Math.min(1, (wt - 90) / 14);
        txtC('BONUS +' + 5000 * game.loop, W / 2, 168, 8); $.globalAlpha = 1;
      }
      if (wt > 105 && game.noDmg) {
        $.globalAlpha = Math.min(1, (wt - 105) / 12);
        txtC('NO DAMAGE +' + 10000 * game.loop + '!', W / 2, 188, 7); $.globalAlpha = 1;
      }
      if (wt > 115) {
        $.globalAlpha = Math.min(1, (wt - 115) / 22);
        if (difficulty.isTrueEnding(game.loop)) txtC('...The final seal shatters...', W / 2, 228, 7);
        else if (game.loop === 1) txtC('...But this is not the end...', W / 2, 228, 7);
        else txtC('...The curse grows stronger...', W / 2, 228, 7);
        $.globalAlpha = 1;
      }
      if (wt > 130 && !difficulty.isTrueEnding(game.loop)) {
        $.globalAlpha = Math.min(1, (wt - 130) / 18);
        txtC('LOOP ' + (game.loop + 1) + ' APPROACHES', W / 2, 260, 6); $.globalAlpha = 1;
      }
      if (wt > 20) {
        $.fillStyle = ON;
        for (let sp = 0; sp < 2; sp++) {
          const sx = 40 + (game.tick * 17 + sp * 127) % 360, sy = 50 + (game.tick * 11 + sp * 89 + wt * 5) % 200;
          $.globalAlpha = .15 + Math.sin(game.tick * .12 + sp) * .08; $.fillRect(sx, sy, 2, 2);
        } $.globalAlpha = 1;
      }
    }
  };
}
