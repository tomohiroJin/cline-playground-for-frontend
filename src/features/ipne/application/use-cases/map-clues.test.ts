/**
 * 地図の手がかり（見たものの印・鍵とボスの方角）のテスト
 */
import { createTestEnemy, createTestItem } from '../../__tests__/test-utils';
import { EnemyType } from '../../domain/types/enemy';
import { ItemType } from '../../domain/types/items';
import { SurveyState } from '../../domain/types/survey';
import { AutoMapState } from '../../domain/types/world';
import { createMapHints, updateMapClues } from './map-clues';

const START = { x: 40, y: 40 };
const view = (x: number, y: number) => ({ x, y, width: 15, height: 11 });
const key = createTestItem(ItemType.KEY, 60, 41);
const potion = createTestItem(ItemType.HEALTH_LARGE, 62, 42);
const boss = createTestEnemy(EnemyType.BOSS, 20, 20);

const createState = (): AutoMapState => ({
  exploration: [], isMapVisible: true, isFullScreen: false,
  landmarks: [], hints: createMapHints(START, [key, potion], [boss]),
});
const kinds = (state: AutoMapState) => state.landmarks.map(({ kind, x, y }) => ({ kind, x, y }));

describe('鍵とボスの方角', () => {
  it('開始位置から見た8方位だけを伝え、位置は伝えない', () => {
    const { hints } = createState();
    expect(hints.map(({ kind, direction }) => ({ kind, direction }))).toEqual([
      { kind: 'key', direction: { x: 1, y: 0 } },
      { kind: 'boss', direction: { x: -1, y: -1 } },
    ]);
    expect(hints.every(({ origin }) => origin.x === START.x && origin.y === START.y)).toBe(true);
  });

  it('同じ方位なら、距離が違っても同じ手がかりになる', () => {
    const near = createTestItem(ItemType.KEY, 45, 40);
    expect(createMapHints(START, [near], [])[0].direction).toEqual({ x: 1, y: 0 });
  });

  it('最後のステージでは、メガボスの方角を伝える', () => {
    const mega = createTestEnemy(EnemyType.MEGA_BOSS, 40, 70);
    expect(createMapHints(START, [], [mega])).toMatchObject([{ kind: 'boss', direction: { x: 0, y: 1 } }]);
  });

  it('見つけたら方角は消え、もう一方の方角は残る', () => {
    const seen = updateMapClues(createState(), view(53, 36), [key, potion], [boss]);
    expect(seen.hints.map(({ kind }) => kind)).toEqual(['boss']);
  });
});

describe('見たものの印', () => {
  it('画面に入っていないものには印を付けない', () => {
    const state = createState();
    expect(updateMapClues(state, view(33, 35), [key, potion], [boss])).toBe(state);
  });

  it('見た鍵と回復薬は、画面の外に出ても印が残る', () => {
    const seen = updateMapClues(createState(), view(53, 36), [key, potion], [boss]);
    const left = updateMapClues(seen, view(33, 35), [key, potion], [boss]);
    expect(kinds(left)).toEqual([{ kind: 'key', x: 60, y: 41 }, { kind: 'potion', x: 62, y: 42 }]);
    expect(left).toBe(seen);
  });

  it('拾ったものの印は消える', () => {
    const seen = updateMapClues(createState(), view(53, 36), [key, potion], [boss]);
    expect(kinds(updateMapClues(seen, view(53, 36), [potion], [boss]))).toEqual([{ kind: 'potion', x: 62, y: 42 }]);
  });

  it('ボスの印は最後に見た位置に残り、倒すと消える', () => {
    const seen = updateMapClues(createState(), view(12, 14), [], [boss]);
    const moved = updateMapClues(seen, view(12, 14), [], [{ ...boss, x: 22 }]);
    const hidden = updateMapClues(moved, view(33, 35), [], [{ ...boss, x: 30, y: 30 }]);
    expect(kinds(hidden)).toEqual([{ kind: 'boss', x: 22, y: 20 }]);
    expect(kinds(updateMapClues(hidden, view(33, 35), [], [{ ...boss, hp: 0 }]))).toEqual([]);
  });

  it('鍵を持ったら、残っている別の鍵の印と方角は消える', () => {
    const seen = updateMapClues(createState(), view(53, 36), [key, potion], [boss], true);
    expect(kinds(seen)).toEqual([{ kind: 'potion', x: 62, y: 42 }]);
    expect(seen.hints.map(({ kind }) => kind)).toEqual(['boss']);
  });

  it('地図のほかの状態は変えない', () => {
    const state = { ...createState(), isMapVisible: false };
    expect(updateMapClues(state, view(53, 36), [key], [boss])).toMatchObject({ isMapVisible: false, exploration: [] });
  });
});

describe('調査地点の印', () => {
  const point = { id: 'survey-1', x: 60, y: 40, progress: 0, state: SurveyState.UNTOUCHED };

  it('画面に映ると印が付き、離れても残る。方角は出さない', () => {
    expect(updateMapClues(createState(), view(33, 35), [], [boss], false, [point]).landmarks).toEqual([]);
    const seen = updateMapClues(createState(), view(53, 36), [], [boss], false, [point]);
    expect(kinds(updateMapClues(seen, view(33, 35), [], [boss], false, [point]))).toEqual([{ kind: 'survey', x: 60, y: 40 }]);
    expect(seen.hints.map(({ kind }) => kind)).toEqual(['boss']);
  });

  it('調べ終えると、別の印に変わる', () => {
    const seen = updateMapClues(createState(), view(53, 36), [], [boss], false, [point]);
    const done = updateMapClues(seen, view(53, 36), [], [boss], false, [{ ...point, progress: 1, state: SurveyState.DONE }]);
    expect(kinds(done)).toEqual([{ kind: 'surveyDone', x: 60, y: 40 }]);
  });
});
