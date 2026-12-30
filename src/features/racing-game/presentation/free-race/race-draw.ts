// 自由対戦の1フレーム分の描画

import { RACE_TIMING } from '../../domain/race/constants';
import { getCourseEffect } from '../../domain/track/course-effect';
import { soundEngine } from '../../infrastructure/audio/sound-engine';
import {
  drawBackground, drawCheckpoints, drawKart, drawStartLine, drawTrack,
} from '../../infrastructure/renderer/canvas-drawing';
import { CANVAS } from '../../infrastructure/renderer/constants';
import { drawDecos } from '../../infrastructure/renderer/decoration-drawing';
import { drawDraftUI } from '../../infrastructure/renderer/draft-drawing';
import { selectDraftLayout, type DraftLayout } from '../../infrastructure/renderer/draft-layout';
import {
  drawConfetti, drawCourseEffect, drawFireworks, drawParticles,
} from '../../infrastructure/renderer/effect-drawing';
import {
  drawCountdown, drawCpuNotification, drawHighlightBanner, drawHUD,
} from '../../infrastructure/renderer/hud-drawing';
import { HIGHLIGHT_COLORS } from '../highlight-display';
import type { RaceSession } from './race-session';

const { WIDTH: width, HEIGHT: height } = CANVAS;

/** 画面の中央ぞろえで大きな文字を出す */
const drawAnnouncement = (ctx: CanvasRenderingContext2D, text: string, size: number, y: number): void => {
  ctx.fillStyle = '#ffeb3b';
  ctx.font = `bold ${size}px Arial`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, width / 2, y);
};

/** コース・飾り・車 */
const drawScene = (ctx: CanvasRenderingContext2D, session: RaceSession): void => {
  const { course, players } = session;
  drawBackground(ctx, course);
  drawDecos(ctx, session.decorations, course.deco);
  drawTrack(ctx, course.points);

  const courseVisual = getCourseEffect(course.deco).visualEffect;
  if (courseVisual !== 'none') drawCourseEffect(ctx, courseVisual, Date.now());
  drawStartLine(ctx, session.startLine);
  drawCheckpoints(ctx, course.checkpointCoords);
  drawParticles(ctx, session.particles, session.sparks);

  players.slice().sort((a, b) => a.y - b.y).forEach(p => drawKart(ctx, p));
};

/** 数字が変わるたびに音も鳴らす */
const drawRaceCountdown = (ctx: CanvasRenderingContext2D, session: RaceSession): void => {
  const elapsed = session.gameNow() - session.countdownStart;
  const count = Math.ceil((RACE_TIMING.COUNTDOWN - elapsed) / 1000);
  if (count !== session.lastCountdown && count > 0 && count <= 3) {
    soundEngine.countdown();
    session.lastCountdown = count;
  }
  drawCountdown(ctx, elapsed, width, height);
};

const drawDraft = (ctx: CanvasRenderingContext2D, session: RaceSession, layout: DraftLayout): void => {
  const { draft, decks, players } = session;
  const pi = draft.currentPlayer;
  const animProgress = Math.min(1, (session.gameNow() - draft.animStart) / 800);
  drawDraftUI(ctx, decks[pi].hand, draft.selectedIndex, draft.timer, 15, players[pi].name, draft.completedLap, draft.confirmed, animProgress, layout);
};

/** HUD と通知 */
const drawOverlays = (ctx: CanvasRenderingContext2D, session: RaceSession, phase: string): void => {
  const { demo, lapAnnouncement } = session;
  const racing = phase === 'race' || phase === 'draft';

  if (racing || demo) {
    drawHUD(ctx, session.players, session.course.name, session.maxLaps, session.raceStart, session.raceNow());
    // カードを選んでいる間は、残り時間に重なるので出さない。選び終えてから出す
    if (phase !== 'draft' && lapAnnouncement && session.raceNow() - lapAnnouncement.startTime < RACE_TIMING.LAP_ANNOUNCE) {
      drawAnnouncement(ctx, lapAnnouncement.text, 60, 200);
    }
  }
  if (racing) {
    session.notifications.forEach((notif, index) => drawHighlightBanner(ctx, notif, HIGHLIGHT_COLORS, index));
  }
  if (session.cpuCardNotification && !drawCpuNotification(ctx, session.cpuCardNotification, width, height)) {
    session.cpuCardNotification = null;
  }
};

/** 1フレーム描く。displayWidth は画面に出ている Canvas の幅 */
export const drawRace = (
  ctx: CanvasRenderingContext2D, session: RaceSession, phase: string, displayWidth: number,
): void => {
  const { demo, shake } = session;
  const sx = shake > 0 ? (Math.random() - 0.5) * shake : 0;
  const sy = shake > 0 ? (Math.random() - 0.5) * shake : 0;
  if (shake > 0) session.shake *= 0.9;

  ctx.save();
  ctx.translate(sx, sy);
  drawScene(ctx, session);

  if (phase === 'countdown' && !demo) drawRaceCountdown(ctx, session);
  if ((phase === 'race' || demo) && session.raceStart !== 0 && session.raceNow() - session.raceStart < 1000) {
    drawAnnouncement(ctx, 'GO!', 100, height / 2);
  }

  const draftLayout = selectDraftLayout(displayWidth);
  if (phase === 'draft' && session.draft.active) drawDraft(ctx, session, draftLayout);

  if (phase === 'result') {
    drawConfetti(ctx, session.confetti);
    drawFireworks(ctx, Date.now());
  }

  // カードを縦に積む配置は画面を全部使うので、選んでいる間は HUD と通知を重ねない
  if (phase !== 'draft' || draftLayout.direction !== 'rows') drawOverlays(ctx, session, phase);

  ctx.restore();
};
