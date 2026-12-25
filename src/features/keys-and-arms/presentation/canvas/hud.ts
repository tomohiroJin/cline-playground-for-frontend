/**
 * KEYS & ARMS — HUD描画・トランジション
 */
import { W, H, TRANSITION_TOTAL, TRANSITION_MID, BEAT_PULSE_DURATION } from '../../domain/constants';
import { ON } from './palette';
import type { DrawingAPI } from './drawing-api';
import type { GameState } from '../../domain/types/game-state';
import type { AudioModule } from '../../application/ports/audio';
import type { HUDModule } from './hud-module';
import type { GameStorageRepository } from '../../application/ports/storage';
import { advanceTransition } from '../../domain/transition';
import { createGameFlow } from '../../application/game-flow';
import { ACTION_LABEL } from '../../application/input';

/**
 * HUD・トランジションモジュールを生成する
 * @param draw 描画ヘルパー
 * @param game ゲーム状態
 * @param audio オーディオモジュール
 * @param storage ストレージリポジトリ
 */
export function createHUD(draw: DrawingAPI, game: GameState, audio: AudioModule, storage: GameStorageRepository): HUDModule {
  const { $, onFill, rect, txt, txtC, iHeart, withAlpha } = draw;
  const flow = createGameFlow(game, audio, storage);
  const { beatLength } = flow;

  /** HUD描画 */
  function drawHUD(): void {
    // スコアロールアップ
    if (game.dispScore < game.score) game.dispScore = Math.min(game.score, game.dispScore + Math.max(1, Math.floor((game.score - game.dispScore) / 8)));
    if (game.dispScore > game.score) game.dispScore = game.score;
    // ハート
    if (game.maxHp <= 5) { for (let i = 0; i < game.maxHp; i++) iHeart(W - 58 + i * 19, 4, i < game.hp); }
    else { iHeart(W - 80, 4, game.hp > 0); txt(game.hp + '/' + game.maxHp, W - 60, 6, 6); }
    const scStr = String(game.dispScore).padStart(7, '0');
    const scOld = String(Math.max(0, game.dispScore - 100)).padStart(7, '0');
    for (let i = 0; i < 7; i++) {
      const changed = scStr[i] !== scOld[i] && game.dispScore < game.score;
      if (changed) { $.globalAlpha = .6 + Math.sin(game.tick * .5) * .3; }
      txt(scStr[i], 8 + i * 13, 4, 8);
      $.globalAlpha = 1;
    }
    txt('LP' + game.loop, 108, 5, 6);
    // この周をノーダメージで進めている間だけ点灯する
    txt('NO DAMAGE', 150, 5, 6, game.noDmg);
    // ビートバー
    const bl = beatLength(); const bp2 = game.beatCtr / bl; const bx = W / 2 - 50, by = H - 12;
    rect(bx, by, 100, 7, false); rect(bx, by, Math.floor(100 * bp2), 7, true);
    if (game.beatPulse > 0) {
      onFill(game.beatPulse / BEAT_PULSE_DURATION * .2);
      $.fillRect(bx - 2, by - 2, 104, 11); $.globalAlpha = 1;
    }
    for (let i = 0; i < 4; i++) {
      const dx = bx + Math.floor(100 * (i + 1) / 4) - 1;
      $.fillStyle = game.beatNum % 4 === i ? ON : 'rgba(80,92,64,0.14)';
      $.globalAlpha = game.beatNum % 4 === i ? .4 : .15;
      $.fillRect(dx, by + 8, 3, 3); $.globalAlpha = 1;
    }
    const beatPulseHalf = BEAT_PULSE_DURATION / 2;
    if (game.beatPulse > beatPulseHalf) {
      const ba = ((game.beatPulse - beatPulseHalf) / beatPulseHalf) * .06;
      onFill(ba); $.fillRect(0, 0, W, 1); $.fillRect(0, H - 1, W, 1); $.globalAlpha = 1;
    }
  }

  /** トランジション描画 */
  function drawTrans(): boolean {
    if (game.transition.t <= 0) return false;
    advanceTransition(game);
    const p = game.transition.t > TRANSITION_MID ? (TRANSITION_TOTAL - game.transition.t) / TRANSITION_MID : game.transition.t / TRANSITION_MID;
    const wh = Math.floor(H * p);
    $.fillStyle = `rgba(176,188,152,.95)`;
    $.fillRect(0, H / 2 - wh / 2, W, wh);
    if (p > .4) {
      const a = (p - .4) / .6;
      withAlpha(a, () => {
        txtC(game.transition.txt, W / 2, H / 2 - 10, 12);
        // サブテキスト
        if (game.transition.sub) {
          $.globalAlpha = a * .6;
          txtC(game.transition.sub, W / 2, H / 2 + 8, 6);
        }
        // 要点（初めてのステージだけ）
        if (game.transition.tip) {
          $.globalAlpha = a;
          txtC(game.transition.tip, W / 2, H / 2 + 34, 7);
          $.globalAlpha = a * .5;
          txtC(ACTION_LABEL + ': GO', W / 2, H / 2 + 56, 6);
        }
        const lw = 80 * Math.min(1, (p - .4) * 3);
        $.fillStyle = ON; $.globalAlpha = a * .2;
        $.fillRect(W / 2 - lw / 2, H / 2 + 18, lw, 1);
      });
    }
    return true;
  }

  return { ...flow, drawHUD, drawTrans };
}
