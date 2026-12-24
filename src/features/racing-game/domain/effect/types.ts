// エフェクト（粒子・火花・紙吹雪・飾り）の型定義

export type Particle = {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  life: number;
};
export type Spark = { x: number; y: number; vx: number; vy: number; color: string; life: number };
export type Confetti = {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  rot: number;
  rotSpd: number;
};

export type Decoration = { x: number; y: number; variant: number };
