/** 逃走中に、扉へ漂っていく小さな灯の並べ方。描画に触れない純粋モジュール */
import type { Entity } from '../../domain/types';

/** 灯の間隔と、見せる範囲（プレイヤーからの道のり。セル） */
const GAP = 0.85;
const NEAR = 1.3;
const FAR = 15;
/** 漂う速さ（セル/ms） */
const DRIFT = 0.0022;
/** 灯の数の上限 */
export const WISP_COUNT = Math.ceil((FAR - NEAR) / GAP) + 1;

export interface Wisp extends Entity {
  readonly height: number;
  /** 大きさの倍率。範囲の端で消えるように絞る */
  readonly size: number;
}

/** 道の終わりから back セル戻った場所 */
const pointFromEnd = (route: readonly Entity[], back: number): Entity => {
  let left = back;
  for (let i = route.length - 1; i > 0; i--) {
    const [to, from] = [route[i], route[i - 1]];
    const length = Math.hypot(to.x - from.x, to.y - from.y);
    if (left <= length && length > 0) {
      const t = left / length;
      return { x: to.x + (from.x - to.x) * t, y: to.y + (from.y - to.y) * t };
    }
    left -= length;
  }
  return route[0];
};

/** 道に沿って灯を並べる。扉からの道のりで数えるので、プレイヤーが進んでも灯は跳ばない */
export const planWisps = (route: readonly Entity[], timeMs: number): Wisp[] => {
  const total = route.slice(1).reduce((sum, p, i) => sum + Math.hypot(p.x - route[i].x, p.y - route[i].y), 0);
  const flow = (timeMs * DRIFT) % GAP;
  const wisps: Wisp[] = [];
  for (let back = GAP - flow; back <= total - NEAR; back += GAP) {
    const ahead = total - back;
    if (ahead > FAR) continue;
    const { x, y } = pointFromEnd(route, back);
    const size = Math.min(1, (ahead - NEAR) / 0.8, (FAR - ahead) / 4, back / 0.5);
    wisps.push({ x, y, height: 0.95 + Math.sin(timeMs / 420 + x * 1.7 + y * 2.3) * 0.12, size: Math.max(0, size) });
  }
  return wisps.slice(-WISP_COUNT);
};
