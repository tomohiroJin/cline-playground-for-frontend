import { readRouteRecords, saveRouteCleared } from './route-records';
import { routeKeyOf } from '../../domain/expedition/route-record';
import { STAGES } from '../../domain/expedition/stage-pool';

const KEY = 'ashen-rampart:route-records-v1';
const route = ['narrows', 'quarry', 'castle-town'].map((id) => STAGES.find((stage) => stage.id === id)!);

describe('踏破の記録の保存', () => {
  beforeEach(() => localStorage.clear());

  it('何も無ければ空。踏破を保存すると読み直しても残る', () => {
    expect(readRouteRecords()).toEqual({});
    saveRouteCleared(route, 8);
    expect(readRouteRecords()).toEqual({ [routeKeyOf(route)]: 8 });
  });

  it('保存済みの記録に重ね、ほかの並びを消さず、低い体力で上書きしない', () => {
    localStorage.setItem(KEY, JSON.stringify({ other: 3, [routeKeyOf(route)]: 11 }));
    saveRouteCleared(route, 2);
    expect(readRouteRecords()).toEqual({ other: 3, [routeKeyOf(route)]: 11 });
  });

  it.each(['壊れた値', '[1,2]', 'null', '"文字"'])('読めない値（%s）は空として扱う', (value) => {
    const consoleSpy = jest.spyOn(console, 'error').mockImplementation();
    localStorage.setItem(KEY, value);
    expect(readRouteRecords()).toEqual({});
    consoleSpy.mockRestore();
  });

  it('体力として読めない項目だけを捨てる', () => {
    localStorage.setItem(KEY, JSON.stringify({ a: 5, b: '12', c: -1, d: null }));
    expect(readRouteRecords()).toEqual({ a: 5 });
  });

  it('保存できない環境でも例外を投げない', () => {
    const consoleSpy = jest.spyOn(console, 'error').mockImplementation();
    const setSpy = jest.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('quota');
    });
    expect(() => saveRouteCleared(route, 5)).not.toThrow();
    setSpy.mockRestore();
    consoleSpy.mockRestore();
  });
});
