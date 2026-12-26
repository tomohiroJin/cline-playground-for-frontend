// RendererPort の Canvas 実装
// 各描画ファイル（*-drawing.ts）の関数を RendererPort の形にそろえる

import type { RendererPort } from '../../application/ports/renderer-port';
import type { Player } from '../../domain/player/types';
import type { Point } from '../../domain/shared/types';
import type { Course } from '../../domain/track/types';
import type { Card } from '../../domain/card/types';
import type { HighlightEvent } from '../../domain/highlight/types';
import type { Particle, Spark, Confetti } from '../../domain/effect/types';
import { GAME, RACE_TIMING } from '../../domain/race/constants';
import { calculateStartLine } from '../../domain/track/track';
import {
  drawBackground,
  drawTrack,
  drawStartLine,
  drawKart,
} from './canvas-drawing';
import { drawDraftUI } from './draft-drawing';
import { drawConfetti, drawParticles } from './effect-drawing';
import { drawCountdown, drawDriftIndicator, drawGo, drawHighlightBanner } from './hud-drawing';

/** Canvas RendererPort の生成 */
export const createCanvasRenderer = (
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
): RendererPort => ({
  beginFrame(shake: number): void {
    ctx.save();
    if (shake > 0.1) {
      ctx.translate(
        (Math.random() - 0.5) * shake * 4,
        (Math.random() - 0.5) * shake * 4,
      );
    }
    ctx.clearRect(0, 0, width, height);
  },

  endFrame(): void {
    ctx.restore();
  },

  renderBackground(course: Course): void {
    drawBackground(ctx, course);
  },

  renderTrack(points: readonly Point[]): void {
    drawTrack(ctx, points as Point[]);
    const sl = calculateStartLine(points, GAME.TRACK_WIDTH);
    drawStartLine(ctx, sl);
  },

  renderKart(player: Player): void {
    drawKart(ctx, player);
  },

  renderHud(players: readonly Player[], _courseName: string, _maxLaps: number, _raceStart: number): void {
    // キャンペーンの HUD は React の StageHud が表示するため、Canvas には車に付く文字だけを描く。
    // 自由対戦（RacingGame.tsx）はこの RendererPort を使わず、drawHUD を直接呼ぶ。
    players.forEach(p => drawDriftIndicator(ctx, p));
  },

  renderEffects(particles: readonly Particle[], sparks: readonly Spark[]): void {
    drawParticles(ctx, particles as Particle[], sparks as Spark[]);
  },

  renderDraftUI(hand: readonly Card[], selectedIndex: number, timer: number, maxTimer: number, playerName: string, lap: number, confirmed: boolean, animProgress: number): void {
    drawDraftUI(ctx, hand as Card[], selectedIndex, timer, maxTimer, playerName, lap, confirmed, animProgress);
  },

  renderHighlightBanner(event: HighlightEvent, colors: Record<string, string>, index: number): void {
    drawHighlightBanner(ctx, event as HighlightEvent & { displayTime: number }, colors, index);
  },

  renderCountdown(elapsed: number): void {
    // キャンペーンは orchestrator 経由でこの RendererPort を使う。
    // カウントダウン中は「3,2,1」、終了直後は「GO!」を表示する
    // （フィードバック「スタート時にカウントダウンが無く突然始まる」対応）。
    if (elapsed < RACE_TIMING.COUNTDOWN) {
      drawCountdown(ctx, elapsed, width, height);
    } else {
      drawGo(ctx, width, height);
    }
  },

  renderResult(confetti: readonly Confetti[]): void {
    drawConfetti(ctx, confetti as Confetti[]);
  },
});
