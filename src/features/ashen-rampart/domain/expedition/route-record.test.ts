import { ALL_ROUTE_KEYS, clearedRouteCount, routeKeyOf, withRouteCleared } from './route-record';
import { STAGES } from './stage-pool';

const pick = (...ids: string[]) => ids.map((id) => STAGES.find((stage) => stage.id === id)!);
const first = pick('narrows', 'quarry', 'castle-town');
const second = pick('dry-creek', 'quarry', 'castle-town');

describe('遠征の並びごとの踏破の記録（Issue #460）', () => {
  it('並びは各層2本ずつの 8 通りで、重ならない', () => {
    expect(ALL_ROUTE_KEYS).toHaveLength(8);
    expect(new Set(ALL_ROUTE_KEYS).size).toBe(8);
    expect(ALL_ROUTE_KEYS).toContain(routeKeyOf(first));
    expect(routeKeyOf(first)).not.toBe(routeKeyOf(second));
  });

  it('踏破すると、その並びに残った砦の体力が付く。元の記録は書き換えない', () => {
    const before = {};
    const after = withRouteCleared(before, first, 7);
    expect(after).toEqual({ [routeKeyOf(first)]: 7 });
    expect(before).toEqual({});
  });

  it('同じ並びをまた踏破しても、いちばん高い体力を残す', () => {
    const best = withRouteCleared({}, first, 9);
    expect(withRouteCleared(best, first, 4)).toEqual(best);
    expect(withRouteCleared(best, first, 12)[routeKeyOf(first)]).toBe(12);
  });

  it('踏破した並びを数える。いまのステージに無い並びは数えないが、消しもしない', () => {
    const records = withRouteCleared(withRouteCleared({ 'old/old/old': 5 }, first, 9), second, 3);
    expect(clearedRouteCount(records)).toBe(2);
    expect(records['old/old/old']).toBe(5);
  });
});
