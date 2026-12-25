// レース中の表示の描画（HUD・カウントダウン・通知）

import type { HighlightEvent, HighlightType } from '../../domain/highlight/types';
import type { Player, HeatState } from '../../domain/player/types';
import { RACE_TIMING } from '../../domain/race/constants';
import { formatTime } from '../../domain/shared/math-utils';
import { CANVAS } from './constants';

/** HEAT ゲージバー描画 */
export const drawHeatGauge = (c: CanvasRenderingContext2D, heat: HeatState, x: number, y: number) => {
  const barW = 80;
  const barH = 8;

  // 背景
  c.fillStyle = 'rgba(0,0,0,0.5)';
  c.fillRect(x, y, barW, barH);

  // ゲージ色（青→黄→赤）
  let color: string;
  if (heat.gauge <= 0.3) {
    color = '#3b82f6'; // 青
  } else if (heat.gauge <= 0.7) {
    color = '#eab308'; // 黄
  } else {
    color = '#ef4444'; // 赤
  }

  // MAX到達時の白点滅
  if (heat.gauge >= 1.0 || heat.boostRemaining > 0) {
    color = Math.floor(Date.now() / 100) % 2 === 0 ? '#fff' : '#ef4444';
  }

  // ゲージバー
  const fillW = barW * heat.gauge;
  c.fillStyle = color;
  c.fillRect(x, y, fillW, barH);

  // 枠線
  c.strokeStyle = '#fff';
  c.lineWidth = 1;
  c.strokeRect(x, y, barW, barH);

  // ブースト中のエフェクト
  if (heat.boostRemaining > 0) {
    c.fillStyle = '#fff';
    c.font = 'bold 10px Arial';
    c.textAlign = 'center';
    c.fillText('BOOST!', x + barW / 2, y - 4);
  }
};

/** ドリフト中と、ドリフトを終えて加速している間に、車の下へ出す文字 */
export const drawDriftIndicator = (c: CanvasRenderingContext2D, p: Player) => {
  const isBoosting = p.drift.boostRemaining > 0;
  if (!p.drift.active && !isBoosting) return;
  c.save();
  c.fillStyle = p.drift.active ? '#ff8c00' : '#fde047';
  c.font = 'bold 12px Arial';
  c.textAlign = 'center';
  c.fillText(p.drift.active ? 'DRIFT!' : 'DRIFT BOOST!', p.x, p.y + 25);
  c.restore();
};

/** HUD描画（コース名、ラップ表示、HEATゲージ、ドリフトインジケータ、ラップタイム） */
export const drawHUD = (
  ctx: CanvasRenderingContext2D,
  players: readonly Player[],
  courseName: string,
  maxLaps: number,
  raceStart: number,
  now: number = Date.now()
): void => {
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 20px Arial';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillText(courseName, 20, 20);

  players.forEach((p, i) => {
    const y = 50 + i * 55;
    ctx.fillStyle = p.color;
    ctx.fillText(`${p.name}: LAP ${Math.min(p.lap, maxLaps)}/${maxLaps}`, 20, y);

    // HEAT ゲージ
    drawHeatGauge(ctx, p.heat, 250, y + 2);

    // ドリフトインジケータ
    drawDriftIndicator(ctx, p);

    // ラップタイム表示
    if (raceStart > 0) {
      ctx.font = '14px Arial';
      ctx.fillStyle = '#ccc';
      const currentLapTime = now - p.lapStart;
      ctx.fillText(`⏱ ${formatTime(currentLapTime)}`, 20, y + 24);
      if (p.lapTimes.length > 0) {
        const lastLap = p.lapTimes[p.lapTimes.length - 1];
        ctx.fillStyle = '#999';
        ctx.fillText(`前: ${formatTime(lastLap)}`, 150, y + 24);
      }
      ctx.font = 'bold 20px Arial';
    }
  });
};

/** カウントダウン描画 */
export const drawCountdown = (
  ctx: CanvasRenderingContext2D,
  elapsed: number,
  width: number,
  height: number
): void => {
  // COUNTDOWN=3500ms だと開始直後に ceil で「4」が一瞬出るため、3 にクランプして
  // 「3, 2, 1」に揃える。
  const count = Math.min(3, Math.ceil((RACE_TIMING.COUNTDOWN - elapsed) / 1000));
  ctx.fillStyle = 'rgba(0,0,0,0.5)';
  ctx.fillRect(0, 0, width, height);
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 100px Arial';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  if (elapsed < RACE_TIMING.COUNTDOWN) {
    ctx.fillText(String(count), width / 2, height / 2);
  }
};

/** GO! 表示描画（カウントダウン終了直後の発進合図） */
export const drawGo = (
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number
): void => {
  ctx.fillStyle = '#ffeb3b';
  ctx.font = 'bold 100px Arial';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('GO!', width / 2, height / 2);
};

/** T-111: ハイライト通知バナー描画（右上に小さく半透明表示） */
export const drawHighlightBanner = (
  c: CanvasRenderingContext2D,
  event: HighlightEvent & { displayTime: number },
  colors: Record<HighlightType, string>,
  index: number
) => {
  const { WIDTH: width } = CANVAS;
  const displayDuration = 1200; // 1.2秒
  const fadeTime = 200; // 0.2秒

  const elapsed = event.displayTime;
  let alpha = 0.6; // 半透明ベース
  if (elapsed < fadeTime) {
    alpha = (elapsed / fadeTime) * 0.6; // フェードイン
  } else if (elapsed > displayDuration - fadeTime) {
    alpha = ((displayDuration - elapsed) / fadeTime) * 0.6; // フェードアウト
  }
  if (alpha <= 0) return;

  c.globalAlpha = alpha;

  const bgColor = colors[event.type] || '#333';
  const isLight = event.type === 'photo_finish' || event.type === 'near_miss';

  // バナー背景（画面右上端に配置、コンパクト表示）
  const bannerW = 180;
  const bannerH = 24;
  const bannerX = width - bannerW - 8;
  const bannerY = 8 + index * 30;

  c.fillStyle = bgColor;
  c.beginPath();
  c.roundRect(bannerX, bannerY, bannerW, bannerH, 6);
  c.fill();

  // テキスト
  c.fillStyle = isLight ? '#000' : '#fff';
  c.font = 'bold 12px Arial';
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.fillText(event.message, bannerX + bannerW / 2, bannerY + bannerH / 2);

  c.globalAlpha = 1;
  c.textBaseline = 'alphabetic';
};

/** CPU通知バナー描画。表示終了時にfalseを返す */
export const drawCpuNotification = (
  ctx: CanvasRenderingContext2D,
  notification: { cardName: string; cardIcon: string; startTime: number },
  width: number,
  height: number
): boolean => {
  const elapsed = Date.now() - notification.startTime;
  const displayDuration = 3000;
  if (elapsed >= displayDuration) return false;

  const fadeIn = Math.min(1, elapsed / 200);
  const fadeOut = elapsed > displayDuration - 500 ? (displayDuration - elapsed) / 500 : 1;
  ctx.globalAlpha = Math.min(fadeIn, fadeOut) * 0.85;
  const bannerW = 280;
  const bannerH = 36;
  const bx = (width - bannerW) / 2;
  const by = height - 70;
  ctx.fillStyle = '#1e293b';
  ctx.beginPath();
  ctx.roundRect(bx, by, bannerW, bannerH, 8);
  ctx.fill();
  ctx.strokeStyle = '#a855f7';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(bx, by, bannerW, bannerH, 8);
  ctx.stroke();
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 14px Arial';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(
    `CPU: ${notification.cardIcon} ${notification.cardName}`,
    width / 2, by + bannerH / 2
  );
  ctx.globalAlpha = 1;
  ctx.textBaseline = 'alphabetic';
  return true;
};
