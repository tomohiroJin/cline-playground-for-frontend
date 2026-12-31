/**
 * 地図の手がかり（見たものの印・まだ見ていないものの方角）の描画
 */
import { AutoMapState, Landmark, LandmarkKind, MapHint, Position } from '../../domain/types/world';
import type { MapFrame } from './auto-mapping';

const CLUE_COLORS: Record<LandmarkKind, string> = {
  key: '#fbbf24', potion: '#4ade80', boss: '#f87171', survey: '#22d3ee', surveyDone: '#64748b',
};

/** 印の半径（px）。小地図の1マスは2〜3pxしかないので、下限を設ける */
const getMarkRadius = (size: number): number => Math.max(4, size * 0.022);

/** 塗ってから暗い縁を付ける（床の青や、印どうしの重なりに埋もれないように） */
const fillShape = (ctx: CanvasRenderingContext2D, points: readonly Position[], color: string): void => {
  ctx.beginPath();
  points.forEach(({ x, y }, i) => (i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
  ctx.closePath();
  ctx.fillStyle = color;
  ctx.fill();
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 1;
  ctx.stroke();
};

/** 印の形（色が見分けにくくても区別できるように、種類ごとに変える） */
const getMarkPoints = (kind: LandmarkKind, { x, y }: Position, r: number): Position[] => {
  const t = r / 3;
  switch (kind) {
    case 'key':
      return [{ x, y: y - r }, { x: x + r, y }, { x, y: y + r }, { x: x - r, y }];
    case 'potion':
      return [
        [-t, -r], [t, -r], [t, -t], [r, -t], [r, t], [t, t], [t, r], [-t, r], [-t, t], [-r, t], [-r, -t], [-t, -t],
      ].map(([dx, dy]) => ({ x: x + dx, y: y + dy }));
    case 'survey':
    case 'surveyDone':
      return [0, 1, 2, 3, 4, 5].map(i => ({ x: x + Math.cos((i * Math.PI) / 3) * r, y: y + Math.sin((i * Math.PI) / 3) * r }));
    case 'boss':
      return [[-r, -r], [-t, -t], [0, -r], [t, -t], [r, -r], [r, r], [-r, r]].map(([dx, dy]) => ({ x: x + dx, y: y + dy }));
  }
};

/**
 * 方角の印を置く位置（開始位置からその方角へ伸ばした線が、地図の縁に当たる所）
 *
 * @returns 地図の幅と高さを 0〜1 とした位置
 */
export const getHintAnchor = ({ origin, direction }: MapHint, mapWidth: number, mapHeight: number): Position => {
  const from = { x: (origin.x + 0.5) / mapWidth, y: (origin.y + 0.5) / mapHeight };
  const reach = (at: number, step: number) => (step === 0 ? Infinity : step > 0 ? 1 - at : at);
  const length = Math.min(reach(from.x, direction.x), reach(from.y, direction.y));
  const travel = Number.isFinite(length) ? length : 0;
  return { x: from.x + direction.x * travel, y: from.y + direction.y * travel };
};

const drawLandmark = (
  ctx: CanvasRenderingContext2D, { kind, x, y }: Landmark, frame: MapFrame, tileSize: number
): void => {
  const center = { x: frame.x + (x + 0.5) * tileSize, y: frame.y + (y + 0.5) * tileSize };
  fillShape(ctx, getMarkPoints(kind, center, getMarkRadius(frame.size)), CLUE_COLORS[kind]);
};

/** 方角の印（縁の内側に置いた印と、外を向いた矢じり） */
const drawHint = (
  ctx: CanvasRenderingContext2D, hint: MapHint, frame: MapFrame, extent: Position, mapSize: Position, shift: number
): void => {
  const r = getMarkRadius(frame.size) * 1.25;
  const anchor = getHintAnchor(hint, mapSize.x, mapSize.y);
  const norm = Math.hypot(hint.direction.x, hint.direction.y) || 1;
  const ahead = { x: hint.direction.x / norm, y: hint.direction.y / norm };
  const side = { x: -ahead.y, y: ahead.x };
  const keepInside = (value: number, start: number, length: number) =>
    Math.max(start + r * 2.4, Math.min(start + length - r * 2.4, value));
  const center = {
    x: keepInside(frame.x + anchor.x * extent.x + side.x * shift * r * 3, frame.x, extent.x),
    y: keepInside(frame.y + anchor.y * extent.y + side.y * shift * r * 3, frame.y, extent.y),
  };
  const at = (forward: number, sideways: number): Position => ({
    x: center.x + (ahead.x * forward + side.x * sideways) * r,
    y: center.y + (ahead.y * forward + side.y * sideways) * r,
  });
  fillShape(ctx, getMarkPoints(hint.kind, center, r), CLUE_COLORS[hint.kind]);
  fillShape(ctx, [at(2.4, 0), at(1.4, 0.9), at(1.4, -0.9)], CLUE_COLORS[hint.kind]);
};

const LANDMARK_ORDER: readonly LandmarkKind[] = ['surveyDone', 'potion', 'survey', 'key', 'boss'];

/** 印と方角を描く（鍵とボスが回復薬の印に隠れない順に重ねる） */
export const drawMapClues = (
  ctx: CanvasRenderingContext2D,
  { landmarks, hints }: Pick<AutoMapState, 'landmarks' | 'hints'>,
  frame: MapFrame,
  tileSize: number,
  mapWidth: number,
  mapHeight: number
): void => {
  const extent = { x: mapWidth * tileSize, y: mapHeight * tileSize };
  for (const kind of LANDMARK_ORDER) {
    landmarks.filter(landmark => landmark.kind === kind).forEach(landmark => drawLandmark(ctx, landmark, frame, tileSize));
  }
  hints.forEach((hint, i) => {
    // 鍵とボスが同じ方角のときは、左右にずらして並べる
    const isShared = hints.some(({ direction }, j) =>
      i !== j && direction.x === hint.direction.x && direction.y === hint.direction.y
    );
    drawHint(ctx, hint, frame, extent, { x: mapWidth, y: mapHeight }, isShared ? (i === 0 ? -0.5 : 0.5) : 0);
  });
};
