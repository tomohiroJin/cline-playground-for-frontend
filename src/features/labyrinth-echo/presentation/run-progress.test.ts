import { computeProgress, describeNext, sceneLabel } from './run-progress';

describe('sceneLabel（場面の番号）', () => {
  it.each([
    [1, 0, '#1/15'],
    [2, 1, '#5/15'],
    [5, 2, '#15/15'],
  ])('第%i層の%i場面を終えた後は %s', (floor, step, expected) => {
    expect(sceneLabel(floor, step, false)).toBe(expected);
  });

  it('連鎖で場面が延びても、次の階層の番号に食い込まない', () => {
    expect(sceneLabel(2, 3, false)).toBe('#6/15');
  });

  it('最後の扉と、扉に退けられた後の場面は、総数を超えた番号を出さない', () => {
    expect(sceneLabel(5, 3, true)).toBe('最後の扉');
    expect(sceneLabel(5, 4, false)).toBe('#15/15');
  });
});

describe('computeProgress（全体進捗）', () => {
  it('始まりは0%で、階層を下りるほど増える', () => {
    expect(computeProgress(1, 0)).toBe(0);
    expect(computeProgress(3, 0)).toBeGreaterThan(computeProgress(2, 2));
  });

  it('最後の扉の前では、まだ100%にならない', () => {
    expect(computeProgress(5, 3)).toBeLessThan(100);
    expect(computeProgress(5, 6)).toBe(computeProgress(5, 3));
  });
});

describe('describeNext（結果の後に待つもの）', () => {
  const next = (floor: number, step: number, over: { chained?: boolean; shortcut?: boolean } = {}) =>
    describeNext({ floor, step, chained: false, shortcut: false, ...over });

  it.each([
    [0, 'この層 残り2イベント'],
    [1, 'この層 残り1イベント'],
    [2, '→ 第3層へ'],
  ])('第2層で、進む前の段数が%iなら「%s」', (step, expected) => {
    expect(next(2, step)).toBe(expected);
  });

  it('第5層の最後の場面の後は、最後の扉', () => {
    expect(next(5, 2)).toBe('→ 最後の扉へ');
  });

  it('扉に退けられた後は、残りの数を出さない', () => {
    expect(next(5, 3)).toBeUndefined();
  });

  it('連鎖する時は、残りの数でも次の階層でもなく、続きがあると伝える', () => {
    expect(next(2, 2, { chained: true })).toBe('→ 続きの場面へ');
  });

  it('近道を見つけたら、実際に着く階層を伝える', () => {
    expect(next(2, 0, { shortcut: true })).toBe('→ 第4層へ');
    expect(next(4, 0, { shortcut: true })).toBe('→ 第5層へ');
    expect(next(5, 2, { shortcut: true })).toBeUndefined();
  });
});
