// コース脇の飾り（木・建物・岩など）の描画

import type { Decoration } from '../../domain/effect/types';

const fillCircle = (c: CanvasRenderingContext2D, x: number, y: number, r: number, col: string) => {
  c.fillStyle = col;
  c.beginPath();
  c.arc(x, y, r, 0, Math.PI * 2);
  c.fill();
};

const fillEllipse = (
  c: CanvasRenderingContext2D,
  x: number,
  y: number,
  rx: number,
  ry: number,
  col: string
) => {
  c.fillStyle = col;
  c.beginPath();
  c.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  c.fill();
};

const fillRect = (c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, col: string) => {
  c.fillStyle = col;
  c.fillRect(x, y, w, h);
};

const fillTriangle = (c: CanvasRenderingContext2D, pts: number[], col: string) => {
  c.fillStyle = col;
  c.beginPath();
  c.moveTo(pts[0], pts[1]);
  c.lineTo(pts[2], pts[3]);
  c.lineTo(pts[4], pts[5]);
  c.fill();
};

// デコレーション描画関数
const DECO_RENDERERS: Record<
  string,
  ((c: CanvasRenderingContext2D, x: number, y: number) => void)[]
> = {
  forest: [
    (c, x, y) => {
      fillCircle(c, x, y, 15, '#0a5f0a');
      fillRect(c, x - 3, y + 8, 6, 10, '#4a2800');
    },
    (c, x, y) => {
      fillTriangle(c, [x, y - 20, x - 12, y + 10, x + 12, y + 10], '#2d5a1d');
      fillRect(c, x - 2, y + 10, 4, 8, '#4a2800');
    },
    (c, x, y) => fillEllipse(c, x, y, 8, 5, '#654321'),
  ],
  city: [
    (c, x, y) => {
      fillRect(c, x - 12, y - 25, 24, 35, '#555');
      for (let i = 0; i < 6; i++)
        fillRect(c, x - 8 + (i % 2) * 12, y - 20 + Math.floor(i / 2) * 10, 5, 6, '#ff0');
    },
    (c, x, y) => {
      fillRect(c, x - 8, y - 35, 16, 45, '#444');
      for (let i = 0; i < 4; i++) fillRect(c, x - 5, y - 30 + i * 10, 10, 5, '#0ff');
    },
    (c, x, y) => {
      fillRect(c, x - 2, y - 25, 4, 30, '#333');
      fillCircle(c, x, y - 27, 5, '#ff0');
    },
  ],
  mountain: [
    (c, x, y) => fillEllipse(c, x, y, 14, 9, '#666'),
    (c, x, y) => {
      fillEllipse(c, x, y, 10, 6, '#f40');
      fillEllipse(c, x, y, 5, 3, '#f80');
    },
    (c, x, y) => {
      fillTriangle(c, [x, y - 18, x - 15, y + 8, x + 15, y + 8], '#5a4a3a');
      fillTriangle(c, [x, y - 18, x - 5, y - 10, x + 5, y - 10], '#fff');
    },
  ],
  beach: [
    (c, x, y) => {
      fillEllipse(c, x, y, 18, 10, '#2196F3');
      fillEllipse(c, x, y - 3, 8, 4, '#fff');
    },
    (c, x, y) => {
      fillRect(c, x - 2, y - 20, 4, 25, '#8B4513');
      fillCircle(c, x + 8, y - 18, 10, '#228B22');
    },
    (c, x, y) => fillEllipse(c, x, y, 10, 6, '#f4a460'),
  ],
  night: [
    (c, x, y) => {
      fillCircle(c, x, y, 2, '#ffeb3b');
      fillCircle(c, x, y, 6, 'rgba(255,235,59,0.15)');
    },
    (c, x, y) => {
      fillRect(c, x - 10, y - 20, 20, 30, '#333');
      fillRect(c, x - 7, y - 15, 6, 8, '#0ff');
      fillRect(c, x + 1, y - 15, 6, 8, '#0ff');
      fillRect(c, x - 7, y - 2, 14, 6, '#f0f');
    },
    (c, x, y) => {
      fillRect(c, x - 1, y - 18, 2, 20, '#444');
      fillCircle(c, x, y - 20, 4, '#f0f');
    },
  ],
  snow: [
    (c, x, y) => {
      fillCircle(c, x, y + 5, 10, '#fff');
      fillCircle(c, x, y - 5, 7, '#fff');
      fillCircle(c, x, y - 13, 5, '#fff');
      fillCircle(c, x - 2, y - 14, 1.5, '#333');
      fillCircle(c, x + 2, y - 14, 1.5, '#333');
      fillTriangle(c, [x, y - 12, x + 4, y - 11, x, y - 10], '#f60');
    },
    (c, x, y) => {
      fillTriangle(c, [x, y - 22, x - 12, y + 10, x + 12, y + 10], '#1a5c1a');
      fillEllipse(c, x - 5, y - 8, 4, 2, '#fff');
      fillEllipse(c, x + 6, y, 5, 2, '#fff');
    },
    (c, x, y) => fillEllipse(c, x, y, 15, 8, '#a0c4e8'),
  ],
};

export const drawDecos = (
  c: CanvasRenderingContext2D,
  decos: Decoration[],
  type: string
) => {
  const fns = DECO_RENDERERS[type];
  if (fns) decos.forEach(d => fns[d.variant % 3]?.(c, d.x, d.y));
};
