import { chooseLights, type LightSource } from './light-pool';

const source = (id: string, x: number, priority = 1): LightSource => ({ id, x, y: 1, z: 0, color: '#fff', intensity: 1, distance: 4, priority });

describe('点光源の使い回し', () => {
  test('近い順に、決まった数だけ選ぶ', () => {
    const all = [source('遠', 9), source('近', 1), source('中', 4)];
    expect(chooseLights(all, { x: 0, z: 0 }, [null, null])).toEqual(['近', '中']);
  });

  test('すでに照らしている物は、同じ灯りのまま続ける', () => {
    const all = [source('a', 1), source('b', 2)];
    expect(chooseLights(all, { x: 0, z: 0 }, ['b', null])).toEqual(['b', 'a']);
  });

  test('優先度の高い物は、少し遠くても先に選ぶ', () => {
    expect(chooseLights([source('松明', 2), source('影', 3, 3)], { x: 0, z: 0 }, [null])).toEqual(['影']);
  });

  test('わずかな差では入れ替えない（境目でちらつくため）', () => {
    const all = [source('a', 3), source('b', 2.8)];
    expect(chooseLights(all, { x: 0, z: 0 }, ['a'])).toEqual(['a']);
  });

  test('足りない分は空にする', () => {
    expect(chooseLights([source('a', 1)], { x: 0, z: 0 }, [null, null])).toEqual(['a', null]);
  });
});
