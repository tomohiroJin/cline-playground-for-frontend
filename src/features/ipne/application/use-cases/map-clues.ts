/**
 * 地図の手がかり
 *
 * 一度見た鍵・回復薬・ボスを地図に残す。まだ見ていない鍵とボスは、開始位置から見た方角だけを伝える。
 */
import { Enemy, EnemyType } from '../../domain/types/enemy';
import { Item, ItemType, ItemTypeValue } from '../../domain/types/items';
import { SurveyPoint, SurveyState } from '../../domain/types/survey';
import { AutoMapState, Landmark, LandmarkKind, MapHint, Position } from '../../domain/types/world';

/** 画面に映っている範囲（タイル単位） */
export interface VisibleArea {
  x: number;
  y: number;
  width: number;
  height: number;
}

const ITEM_KINDS: Partial<Record<ItemTypeValue, LandmarkKind>> = {
  [ItemType.KEY]: 'key',
  [ItemType.HEALTH_SMALL]: 'potion',
  [ItemType.HEALTH_LARGE]: 'potion',
  [ItemType.HEALTH_FULL]: 'potion',
};

/** いま迷宮にあり、地図に載せる対象になるもの */
const listTargets = (items: readonly Item[], enemies: readonly Enemy[], surveyPoints: readonly SurveyPoint[] = []): Landmark[] => [
  ...items.flatMap(({ id, type, x, y }) => {
    const kind = ITEM_KINDS[type];
    return kind ? [{ id, kind, x, y }] : [];
  }),
  ...enemies
    .filter(({ type, hp }) => hp > 0 && (type === EnemyType.BOSS || type === EnemyType.MEGA_BOSS))
    .map(({ id, x, y }): Landmark => ({ id, kind: 'boss', x, y })),
  ...surveyPoints.map(({ id, x, y, state }): Landmark => ({
    id, kind: state === SurveyState.DONE ? 'surveyDone' : 'survey', x, y,
  })),
];

/** 8方位に丸める */
const roundToCompass = (from: Position, to: Position): Position => {
  const octant = Math.round(Math.atan2(to.y - from.y, to.x - from.x) / (Math.PI / 4));
  const angle = octant * (Math.PI / 4);
  // -0 を 0 にそろえる
  return { x: Math.round(Math.cos(angle)) + 0, y: Math.round(Math.sin(angle)) + 0 };
};

/** ステージ開始時の、鍵とボスのおおよその方角 */
export const createMapHints = (
  origin: Position, items: readonly Item[], enemies: readonly Enemy[]
): MapHint[] =>
  listTargets(items, enemies)
    .filter(({ kind }) => kind !== 'potion')
    .map(target => ({ targetId: target.id, kind: target.kind, origin, direction: roundToCompass(origin, target) }));

const isInside = ({ x, y }: Position, area: VisibleArea): boolean =>
  x >= area.x && x < area.x + area.width && y >= area.y && y < area.y + area.height;

const isSameLandmarks = (a: readonly Landmark[], b: readonly Landmark[]): boolean =>
  a.length === b.length && a.every(({ id, kind, x, y }, i) =>
    id === b[i].id && kind === b[i].kind && x === b[i].x && y === b[i].y
  );

/**
 * 画面に映ったものを地図に書き足し、なくなったものを消す（変わらなければ同じ状態を返す）
 *
 * 鍵は1つあれば足りるので、持った後は残りの鍵を示さない。
 */
export const updateMapClues = (
  state: AutoMapState, area: VisibleArea, items: readonly Item[], enemies: readonly Enemy[], hasKey = false,
  surveyPoints: readonly SurveyPoint[] = []
): AutoMapState => {
  const known = new Map(state.landmarks.map(landmark => [landmark.id, landmark]));
  const targets = listTargets(items, enemies, surveyPoints).filter(({ kind }) => !(hasKey && kind === 'key'));
  const landmarks = targets.flatMap(target => {
    const landmark = isInside(target, area) ? target : known.get(target.id);
    return landmark ? [landmark] : [];
  });
  const hints = state.hints.filter(({ targetId }) =>
    targets.some(({ id }) => id === targetId) && !landmarks.some(({ id }) => id === targetId)
  );
  if (hints.length === state.hints.length && isSameLandmarks(landmarks, state.landmarks)) return state;
  return { ...state, landmarks, hints };
};
