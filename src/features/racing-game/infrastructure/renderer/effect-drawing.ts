// 粒子・火花・紙吹雪・花火と、天気などコースの効果の描画

import type { Particle, Spark, Confetti } from '../../domain/effect/types';
import { CANVAS, COLORS } from './constants';

export const drawParticles = (c: CanvasRenderingContext2D, parts: Particle[], sparks: Spark[]) => {
  parts.forEach(p => {
    c.globalAlpha = p.life;
    c.fillStyle = p.color;
    c.beginPath();
    c.arc(p.x, p.y, p.size, 0, Math.PI * 2);
    c.fill();
  });
  sparks.forEach(p => {
    c.globalAlpha = p.life;
    c.strokeStyle = p.color;
    c.lineWidth = 2;
    c.beginPath();
    c.moveTo(p.x, p.y);
    c.lineTo(p.x + p.vx * 3, p.y + p.vy * 3);
    c.stroke();
  });
  c.globalAlpha = 1;
};

export const drawConfetti = (c: CanvasRenderingContext2D, items: Confetti[]) =>
  items.forEach(i => {
    c.save();
    c.translate(i.x, i.y);
    c.rotate((i.rot * Math.PI) / 180);
    c.fillStyle = i.color;
    c.fillRect(-i.size / 2, -i.size / 4, i.size, i.size / 2);
    c.restore();
  });

export const drawFireworks = (c: CanvasRenderingContext2D, time: number) => {
  [
    [200, 200, 0],
    [700, 150, 500],
    [450, 250, 1000],
  ].forEach(([x, y, d]) => {
    const t = (time + d) % 2000;
    if (t < 800) {
      const p = t / 800,
        r = p * 60;
      for (let i = 0; i < 10; i++) {
        const a = (i / 10) * Math.PI * 2;
        c.fillStyle = COLORS.firework[i % 5];
        c.globalAlpha = 1 - p;
        c.beginPath();
        c.arc(x + Math.cos(a) * r, y + Math.sin(a) * r, 4 * (1 - p) + 2, 0, Math.PI * 2);
        c.fill();
      }
      c.globalAlpha = 1;
    }
  });
};

/** コース環境ビジュアルエフェクト描画 */
export const drawCourseEffect = (c: CanvasRenderingContext2D, effect: string, time: number) => {
  const { WIDTH: width, HEIGHT: height } = CANVAS;

  switch (effect) {
    case 'rain': {
      // 雨パーティクル
      c.globalAlpha = 0.4;
      c.fillStyle = '#c0d8ff';
      for (let i = 0; i < 40; i++) {
        const x = ((i * 47 + time * 0.3) % width);
        const y = ((i * 31 + time * 0.8) % height);
        c.fillRect(x, y, 1.5, 8);
      }
      c.globalAlpha = 1;
      break;
    }
    case 'leaves': {
      // 落ち葉パーティクル
      c.globalAlpha = 0.5;
      for (let i = 0; i < 15; i++) {
        const x = ((i * 67 + time * 0.1) % width);
        const y = ((i * 43 + time * 0.15) % height);
        const color = i % 2 === 0 ? '#8B4513' : '#D2691E';
        c.fillStyle = color;
        c.beginPath();
        c.ellipse(x, y, 4, 2.5, (time * 0.01 + i) % (Math.PI * 2), 0, Math.PI * 2);
        c.fill();
      }
      c.globalAlpha = 1;
      break;
    }
    case 'snow': {
      // 雪パーティクル（強化版）
      c.globalAlpha = 0.7;
      c.fillStyle = '#fff';
      for (let i = 0; i < 50; i++) {
        const x = ((i * 53 + time * 0.05 + Math.sin(i + time * 0.002) * 20) % width);
        const y = ((i * 37 + time * 0.2) % height);
        const r = 1.5 + (i % 3);
        c.beginPath();
        c.arc(x, y, r, 0, Math.PI * 2);
        c.fill();
      }
      c.globalAlpha = 1;
      break;
    }
    case 'vignette': {
      // ビネットエフェクト（画面端を暗く）
      const gradient = c.createRadialGradient(
        width / 2, height / 2, Math.min(width, height) * 0.25,
        width / 2, height / 2, Math.min(width, height) * 0.6
      );
      gradient.addColorStop(0, 'rgba(0,0,0,0)');
      gradient.addColorStop(1, 'rgba(0,0,0,0.7)');
      c.fillStyle = gradient;
      c.fillRect(0, 0, width, height);
      break;
    }
  }
};
