import { CONFIG } from '../config';
import { OBSTACLE_TYPE, RAMP_COLORS, RAMP_TYPE } from '../constants';
import { Obstacle, Ramp, RampGeometry } from '../types';
import { mathUtils } from '../math-utils';

/** ランプ形状・座標計算ドメインサービス */
export const geometryDomain = {
  /** ランプのジオメトリ情報を取得する */
  getRampGeometry: (ramp: Ramp, width: number, height: number): RampGeometry => {
    const margin = 20;
    const lx = ramp.dir === 1 ? margin : margin + 10;
    const rx = ramp.dir === 1 ? width - margin - 10 : width - margin;
    const slopes = {
      [RAMP_TYPE.STEEP]: {
        ty: ramp.dir === 1 ? 0 : height * 0.75,
        by: ramp.dir === 1 ? height * 0.75 : 0,
        midY: undefined,
      },
      [RAMP_TYPE.GENTLE]: {
        ty: ramp.dir === 1 ? height * 0.25 : height * 0.45,
        by: ramp.dir === 1 ? height * 0.45 : height * 0.25,
        midY: undefined,
      },
      [RAMP_TYPE.V_SHAPE]: { ty: height * 0.15, by: height * 0.15, midY: height * 0.55 },
      [RAMP_TYPE.NORMAL]: {
        ty: ramp.dir === 1 ? height * 0.1 : height * 0.55,
        by: ramp.dir === 1 ? height * 0.55 : height * 0.1,
        midY: undefined,
      },
    } as const;
    const slope = slopes[ramp.type] || slopes[RAMP_TYPE.NORMAL];
    return { lx, rx, ...slope };
  },
  /** 指定X座標でのスロープのY座標を取得する */
  getSlopeY: (x: number, geo: RampGeometry, type: Ramp['type']): number => {
    const t = mathUtils.clamp((x - geo.lx) / (geo.rx - geo.lx), 0, 1);
    if (type === RAMP_TYPE.V_SHAPE && geo.midY !== undefined) {
      return t < 0.5
        ? mathUtils.lerp(geo.ty, geo.midY, t * 2)
        : mathUtils.lerp(geo.midY, geo.by, (t - 0.5) * 2);
    }
    return mathUtils.lerp(geo.ty, geo.by, t);
  },
  /** 障害物のX座標を取得する */
  getObstacleX: (obs: { pos: number }, ramp: Pick<Ramp, 'dir'>, width: number): number =>
    ramp.dir === 1 ? 40 + obs.pos * (width - 80) : width - 40 - obs.pos * (width - 80),
  /** 敵の揺れと飛ぶ高さによる、坂の表面からの位置のずれを取得する（描画と当たり判定で共用。dy は下向きが正） */
  getObstacleOffset: (obs: Obstacle, frame: number): { dx: number; dy: number } => {
    switch (obs.t) {
      case OBSTACLE_TYPE.ENEMY:
        return {
          dx: Math.sin(frame * 0.05 + (obs.walkPos ?? 0)) * CONFIG.enemy.walkSwing * (obs.moveDir ?? 1),
          dy: Math.sin(frame * 0.15 + (obs.phase ?? 0)) * 2,
        };
      case OBSTACLE_TYPE.ENEMY_V:
        return { dx: 0, dy: Math.sin(frame * (obs.vSpeed ?? 0.1)) * CONFIG.enemy.flySwing - CONFIG.enemy.flyHeight };
      default:
        return { dx: 0, dy: 0 };
    }
  },
  /** ランプインデックスに応じた色情報を取得する */
  getRampColor: (index: number) => RAMP_COLORS[Math.floor(index / 15) % RAMP_COLORS.length],
  /** ランプが画面内に表示されているか判定する */
  isInViewport: (ry: number, rampH: number, screenH: number): boolean =>
    ry > -rampH - 20 && ry < screenH + 20,
} as const;
