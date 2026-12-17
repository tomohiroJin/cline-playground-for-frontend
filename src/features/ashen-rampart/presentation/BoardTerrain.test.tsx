/**
 * 盤面の地面の SVG（見た目の作り直し・設計書 2026-12-04 §6）
 */
import React from 'react';
import { render, screen } from '@testing-library/react';
import { BoardTerrain } from './BoardTerrain';
import { BoardGrid } from './BoardGrid';
import { terrainShapesOf } from './board-terrain-shapes';
import { PLAINS_MAP } from '../domain/board/stage-map';
import { createCombatState } from '../domain/combat/combat-state';
import { PLAINS_WAVES } from '../domain/combat/waves';

// 地面の形を求める回数を数える（中身は本物のまま）
jest.mock('./board-terrain-shapes', () => ({
  ...jest.requireActual<typeof import('./board-terrain-shapes')>('./board-terrain-shapes'),
  terrainShapesOf: jest.fn(
    jest.requireActual<typeof import('./board-terrain-shapes')>('./board-terrain-shapes').terrainShapesOf
  ),
}));

const terrainShapesOfMock = jest.mocked(terrainShapesOf);

const terrainOf = (container: HTMLElement, kind: string): NodeListOf<Element> =>
  container.querySelectorAll(`[data-terrain="${kind}"]`);

beforeEach(() => {
  terrainShapesOfMock.mockClear();
});

describe('BoardTerrain 砦の傷み', () => {
  const fortOf = (life: number) => {
    const { container } = render(<BoardTerrain map={PLAINS_MAP} fortLife={life} />);
    return container.querySelector('[data-terrain="fort"]') as Element;
  };

  it.each([
    [12, 'intact'],
    [7, 'intact'],
    [6, 'damaged'],
    [4, 'damaged'],
    [3, 'critical'],
    [0, 'critical'],
  ])('体力 %i のとき data-state は %s', (life, state) => {
    expect(fortOf(life)).toHaveAttribute('data-state', state);
  });

  it('intact はひびも炎もない', () => {
    const fort = fortOf(12);
    expect(fort.querySelector('[data-fort-part="crack"]')).toBeNull();
    expect(fort.querySelector('[data-fort-part="flame"]')).toBeNull();
  });

  it('damaged はひびだけ、critical はひび＋炎', () => {
    const damaged = fortOf(5);
    expect(damaged.querySelector('[data-fort-part="crack"]')).not.toBeNull();
    expect(damaged.querySelector('[data-fort-part="flame"]')).toBeNull();
    const critical = fortOf(2);
    expect(critical.querySelector('[data-fort-part="crack"]')).not.toBeNull();
    expect(critical.querySelector('[data-fort-part="flame"]')).not.toBeNull();
  });

  it('傷みの段階が同じなら体力が変わっても描き直さず、段階が変われば描き直す', () => {
    const { rerender } = render(<BoardTerrain map={PLAINS_MAP} fortLife={12} />);
    const first = terrainShapesOfMock.mock.calls.length;
    rerender(<BoardTerrain map={PLAINS_MAP} fortLife={10} />);
    expect(terrainShapesOfMock.mock.calls.length).toBe(first);
    rerender(<BoardTerrain map={PLAINS_MAP} fortLife={5} />);
    expect(terrainShapesOfMock.mock.calls.length).toBe(first + 1);
  });

  it('地図が替われば、傷みの段階が同じでも描き直す', () => {
    const { rerender } = render(<BoardTerrain map={PLAINS_MAP} fortLife={12} />);
    const first = terrainShapesOfMock.mock.calls.length;
    rerender(<BoardTerrain map={{ ...PLAINS_MAP }} fortLife={12} />);
    expect(terrainShapesOfMock.mock.calls.length).toBe(first + 1);
  });

  it('BoardGrid は state の life から砦の傷みを渡す', () => {
    const state = { ...createCombatState({ drawPile: [], hand: [], graveyard: [] }, PLAINS_WAVES), life: 2 };
    const { container } = render(
      <BoardGrid map={PLAINS_MAP} state={state} placeableCells={[]} effects={[]} onCellClick={() => undefined} />
    );
    expect(container.querySelector('[data-terrain="fort"]')).toHaveAttribute('data-state', 'critical');
  });
});

describe('BoardTerrain', () => {
  it('盤面の大きさの viewBox を持つ、読み上げない SVG を1枚描く', () => {
    render(<BoardTerrain map={PLAINS_MAP} />);
    const svg = screen.getByTestId('board-terrain');

    expect(svg.tagName.toLowerCase()).toBe('svg');
    expect(svg).toHaveAttribute('viewBox', '0 0 900 700');
    expect(svg).toHaveAttribute('preserveAspectRatio', 'none');
    expect(svg).toHaveAttribute('aria-hidden', 'true');
  });

  it('道はレーンの数だけ（data-lane 0・1）', () => {
    const { container } = render(<BoardTerrain map={PLAINS_MAP} />);
    const roads = Array.from(terrainOf(container, 'road'));

    expect(roads.map((road) => road.getAttribute('data-lane'))).toEqual(['0', '1']);
  });

  it('高台・滞留は地図の数だけ、砦は1つ', () => {
    const { container } = render(<BoardTerrain map={PLAINS_MAP} />);

    expect(terrainOf(container, 'high')).toHaveLength(PLAINS_MAP.highGround?.length ?? 0);
    expect(terrainOf(container, 'mud')).toHaveLength(PLAINS_MAP.slowCells?.length ?? 0);
    expect(terrainOf(container, 'fort')).toHaveLength(1);
  });

  it('React.memo で包まれている', () => {
    expect((BoardTerrain as unknown as { $$typeof: symbol }).$$typeof).toBe(Symbol.for('react.memo'));
  });

  it('同じ map のまま BoardGrid に別の state を渡して再描画しても、地面の形は描き直さない', () => {
    const stateA = createCombatState({ drawPile: [], hand: [], graveyard: [] }, PLAINS_WAVES);
    const stateB = { ...stateA, tick: stateA.tick + 1 };
    const props = { map: PLAINS_MAP, placeableCells: [], effects: [], onCellClick: jest.fn() };

    const { rerender } = render(<BoardGrid {...props} state={stateA} />);
    rerender(<BoardGrid {...props} state={stateB} />);

    expect(terrainShapesOfMock).toHaveBeenCalledTimes(1);
  });
});
