// コースと車の描画

import type { Point, Checkpoint } from '../../domain/shared/types';
import type { StartLine } from '../../domain/track/types';
import type { Player } from '../../domain/player/types';
import { CANVAS, RENDER } from './constants';
import { GAME } from '../../domain/race/constants';

export const drawBackground = (c: CanvasRenderingContext2D, course: { bg: string; ground: string }) => {
  const { WIDTH: width, HEIGHT: height } = CANVAS;
  c.fillStyle = course.bg;
  c.fillRect(0, 0, width, height);
  c.fillStyle = course.ground;
  for (let i = 0; i < 150; i++) {
    c.beginPath();
    c.arc((i * 137) % width, (i * 97) % height, 2, 0, Math.PI * 2);
    c.fill();
  }
};

export const drawTrack = (c: CanvasRenderingContext2D, pts: Point[]) => {
  if (pts.length < 2) return;
  const trackWidth = GAME.TRACK_WIDTH;
  const path = () => {
    c.beginPath();
    c.moveTo(pts[0].x, pts[0].y);
    pts.forEach(p => c.lineTo(p.x, p.y));
    c.closePath();
  };
  c.lineCap = c.lineJoin = 'round';
  [
    [trackWidth * 2 + 16, '#c00', []],
    [trackWidth * 2 + 16, '#fff', [20, 20]],
    [trackWidth * 2, '#3a3a3a', []],
    [trackWidth * 2 - 15, '#505050', []],
    [3, '#fff', [30, 20]],
  ].forEach(([w, col, dash]) => {
    c.lineWidth = w as number;
    c.strokeStyle = col as string;
    c.setLineDash(dash as number[]);
    path();
    c.stroke();
  });
  c.setLineDash([]);
};

export const drawStartLine = (c: CanvasRenderingContext2D, sl: StartLine) => {
  const { width, squares } = RENDER.startLine;
  c.save();
  c.translate(sl.cx, sl.cy);
  c.rotate(Math.atan2(sl.py, sl.px));
  const sq = sl.len / squares;
  for (let i = 0; i < squares; i++) {
    for (let j = 0; j < 2; j++) {
      c.fillStyle = (i + j) % 2 ? '#000' : '#fff';
      c.fillRect(-sl.len / 2 + i * sq, -width / 2 + j * 6, sq, 6);
    }
  }
  c.restore();
};

export const drawCheckpoints = (c: CanvasRenderingContext2D, coords: Checkpoint[]) => {
  const radius = GAME.CHECKPOINT_RADIUS;

  coords.forEach((cp, i) => {
    if (i === 0) return;

    c.globalAlpha = 0.3;
    c.strokeStyle = '#ffff00';
    c.lineWidth = 2;
    c.setLineDash([8, 8]);
    c.beginPath();
    c.arc(cp.x, cp.y, radius, 0, Math.PI * 2);
    c.stroke();
    c.setLineDash([]);

    c.globalAlpha = 0.7;
    c.font = '20px Arial';
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText('🚩', cp.x, cp.y);

    c.globalAlpha = 1;
    c.textBaseline = 'alphabetic';
  });
};

export const drawKart = (c: CanvasRenderingContext2D, p: Player) => {
  c.save();
  c.translate(p.x, p.y);
  c.rotate(p.angle + Math.PI / 2);
  c.fillStyle = 'rgba(0,0,0,0.3)';
  c.beginPath();
  c.ellipse(3, 3, 12, 8, 0, 0, Math.PI * 2);
  c.fill();
  c.fillStyle = p.color;
  c.beginPath();
  c.roundRect(-10, -15, 20, 30, 4);
  c.fill();
  c.strokeStyle = '#fff';
  c.lineWidth = 2;
  c.stroke();
  c.fillStyle = '#FFE4C4';
  c.beginPath();
  c.arc(0, -3, 6, 0, Math.PI * 2);
  c.fill();
  c.fillStyle = p.color;
  c.beginPath();
  c.arc(0, -6, 5, Math.PI, 0);
  c.fill();
  c.fillStyle = '#111';
  [
    [-11, -10],
    [11, -10],
    [-11, 10],
    [11, 10],
  ].forEach(([x, y]) => c.fillRect(x - 3, y - 5, 6, 10));
  c.restore();
  c.fillStyle = '#fff';
  c.strokeStyle = p.color;
  c.lineWidth = 3;
  c.font = 'bold 14px Arial';
  c.textAlign = 'center';
  c.strokeText(p.name, p.x, p.y - 28);
  c.fillText(p.name, p.x, p.y - 28);
};
