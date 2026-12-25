/**
 * マレットの描画
 */
import { CONSTANTS, type GameConstants } from '../../domain/constants';
import type { Mallet } from '../../domain/types';
import { darkenColor, lightenColor } from './renderer-utils';

/** マレット立体感描画（US-1.2: 平たい円盤＋中央グリップ） */
export const drawMallet = (
  ctx: CanvasRenderingContext2D, mallet: Mallet, color: string, hasGlow: boolean, consts: GameConstants = CONSTANTS, sizeScale = 1
): void => {
  const r = consts.SIZES.MALLET * sizeScale;
  const { x, y } = mallet;

  // 1. ドロップシャドウ（円盤は平たいので円形に近い影）
  ctx.beginPath();
  ctx.arc(x + 1, y + 3, r * 0.95, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(0, 0, 0, 0.25)';
  ctx.fill();

  // 2. 本体ディスク（外縁だけ暗くなるフラットなグラデーション）
  const diskGrad = ctx.createRadialGradient(x, y, 0, x, y, r);
  diskGrad.addColorStop(0, lightenColor(color, 20));
  diskGrad.addColorStop(0.75, color);
  diskGrad.addColorStop(0.92, darkenColor(color, 30));
  diskGrad.addColorStop(1, darkenColor(color, 60));

  ctx.shadowColor = color;
  ctx.shadowBlur = 8;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fillStyle = diskGrad;
  ctx.fill();
  ctx.shadowBlur = 0;

  // 3. 外周リング（白い縁 = マレットの厚み感）
  ctx.strokeStyle = '#fff';
  ctx.lineWidth = 3;
  ctx.stroke();

  // 4. 外周の暗いエッジ（側面の影）
  ctx.beginPath();
  ctx.arc(x, y, r + 1, 0, Math.PI * 2);
  ctx.strokeStyle = darkenColor(color, 50);
  ctx.lineWidth = 1;
  ctx.stroke();

  // 5. 上面のハイライト（広い弧で平面感を表現）
  ctx.beginPath();
  ctx.arc(x, y - r * 0.15, r * 0.6, Math.PI * 1.15, Math.PI * 1.85);
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.2)';
  ctx.lineWidth = 4;
  ctx.stroke();

  // 6. 中央グリップ（ノブ）
  const gripR = r * 0.38;
  const gripGrad = ctx.createRadialGradient(x, y, 0, x, y, gripR);
  gripGrad.addColorStop(0, '#ffffff');
  gripGrad.addColorStop(0.5, 'rgba(255, 255, 255, 0.8)');
  gripGrad.addColorStop(1, 'rgba(255, 255, 255, 0.25)');
  ctx.beginPath();
  ctx.arc(x, y, gripR, 0, Math.PI * 2);
  ctx.fillStyle = gripGrad;
  ctx.fill();
  // グリップの縁
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.4)';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  // 7. グロー（速度エフェクト時）
  if (hasGlow) {
    ctx.shadowColor = '#ff00ff';
    ctx.shadowBlur = 25;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(255, 0, 255, 0.4)';
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.shadowBlur = 0;
  }
};

/** マグネットエフェクト描画 */
export const drawMagnetEffect = (ctx: CanvasRenderingContext2D, mallet: Mallet, now: number): void => {
  ctx.save();
  const pulse = 1 + Math.sin(now * 0.008) * 0.3;
  const radius = 80 * pulse;
  ctx.beginPath();
  ctx.arc(mallet.x, mallet.y, radius, 0, Math.PI * 2);
  ctx.strokeStyle = 'rgba(255, 107, 53, 0.3)';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.restore();
};
