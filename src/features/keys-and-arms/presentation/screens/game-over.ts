/**
 * KEYS & ARMS -- ゲームオーバー画面モジュール
 * engine.ts から抽出したゲームオーバー描画ロジック。
 */

import { W } from '../../domain/constants';
import { ON } from '../canvas/palette';
import { K_HU } from '../canvas/sprites';
import { TAU } from '../../domain/math';
import { ACTION_LABEL, createInputHelpers } from '../../application/input';
import type { EngineContext } from '../engine-context';

/** やり直しの案内を出し、入力を受け付け始める時刻（blink） */
const PROMPT_START = 70;

/**
 * ゲームオーバー画面ファクトリ
 * @param ctx ゲームコンテキスト（状態・描画・音声・パーティクル・HUD）
 */
export function createGameOverScreen(ctx: EngineContext) {
  const { game, draw, nav } = ctx;
  const { $, txtC, px } = draw;

  // --- 入力ヘルパー ---
  const { justPressed, jAct } = createInputHelpers(game.jp);

  /** ゲームオーバー画面描画 */
  function drawOver() {
    game.blink++;
    // 中央から放射するひび割れ
    if (game.blink > 3) {
      $.strokeStyle = ON; $.lineWidth = 1;
      for (let i = 0; i < 5; i++) {
        const a = -Math.PI / 2 + i * TAU / 5 + .3;
        const len = Math.min(80, (game.blink - 3) * 2);
        $.globalAlpha = .03 + Math.sin(game.blink * .06 + i) * .01;
        $.beginPath(); $.moveTo(W / 2, 120);
        $.lineTo(W / 2 + Math.cos(a) * len, 120 + Math.sin(a) * len); $.stroke();
      }
      $.globalAlpha = 1;
    }
    // 倒れた騎士（影付き）
    if (game.blink > 10) {
      $.globalAlpha = Math.min(1, (game.blink - 10) / 20);
      $.fillStyle = ON; $.globalAlpha *= .08; $.beginPath(); $.ellipse(W / 2, 195, 14, 4, 0, 0, TAU); $.fill(); // 影
      $.globalAlpha = Math.min(1, (game.blink - 10) / 20); px(K_HU, W / 2 - 10, 178, 2, true); $.globalAlpha = 1;
    }
    // タイトル（強調付き）
    if (game.blink > 5) {
      const a = Math.min(1, (game.blink - 5) / 15); $.globalAlpha = a;
      txtC('GAME OVER', W / 2, 36, 20);
      // タイトル影
      $.globalAlpha = a * .08; txtC('GAME OVER', W / 2 + 1, 37, 20); $.globalAlpha = 1;
    }
    // ライン
    if (game.blink > 15) {
      $.globalAlpha = Math.min(.3, (game.blink - 15) / 20 * .3); $.fillStyle = ON;
      const lw = Math.min(140, (game.blink - 15) * 3); $.fillRect(W / 2 - lw / 2, 64, lw, 1);
      $.fillRect(W / 2 - lw / 2 - 2, 63, 2, 3); $.fillRect(W / 2 + lw / 2, 63, 2, 3);
      $.globalAlpha = 1;
    }
    // スコア（大）
    if (game.blink > 20) { $.globalAlpha = Math.min(1, (game.blink - 20) / 15);
      txtC(String(game.score).padStart(7, '0'), W / 2, 80, 16); $.globalAlpha = 1; }
    if (game.blink > 30) { $.globalAlpha = Math.min(1, (game.blink - 30) / 12);
      txtC('LOOP ' + game.loop, W / 2, 112, 9); $.globalAlpha = 1; }
    if (game.blink > 38 && game.score >= game.hi && game.score > 0) {
      $.globalAlpha = Math.min(1, (game.blink - 38) / 10);
      if (Math.floor(game.blink / 6) % 2) { txtC('\u2605 NEW HIGH SCORE! \u2605', W / 2, 136, 7); }
      else { txtC('NEW HIGH SCORE!', W / 2, 136, 7); }
      $.globalAlpha = 1;
    }
    if (game.blink > 45) { $.globalAlpha = Math.min(1, (game.blink - 45) / 12);
      txtC('HI ' + String(game.hi).padStart(7, '0'), W / 2, 158, 7); $.globalAlpha = 1; }
    // ステージ別の内訳
    if (game.blink > 55) {
      $.globalAlpha = Math.min(1, (game.blink - 55) / 12);
      const { cave, grass, boss } = game.stageScores;
      const columns: [string, number][] = [['CAVE', cave], ['PRAIRIE', grass], ['CASTLE', boss]];
      columns.forEach(([name, points], i) => {
        const x = W / 2 + (i - 1) * 110;
        txtC(name, x, 216, 6);
        txtC(String(points), x, 228, 7);
      });
      $.globalAlpha = 1;
    }
    // リトライプロンプト
    if (game.blink > PROMPT_START) {
      const ra = .6 + Math.sin(game.blink * .08) * .3; $.globalAlpha = Math.floor(game.blink / 18) % 2 === 0 ? ra : 0;
      txtC(`PRESS ${ACTION_LABEL} TO RETRY`, W / 2, 260, 7); $.globalAlpha = 1;
    }
  }

  /** 入力処理 */
  function update() {
    if (game.blink > PROMPT_START && (jAct() || justPressed('enter'))) nav.startGame();
  }

  return { draw: drawOver, update };
}
