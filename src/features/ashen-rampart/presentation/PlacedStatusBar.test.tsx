/**
 * 状態バーのテスト
 *
 * バーは常に1本で、意味は役割が決める（設計書 §5.1）。
 * 意味の切り替えは board-plates.ts が済ませているため、
 * ここでは「モデルどおりに描くこと」だけを検証する。
 */
import React from 'react';
import { render, screen } from '@testing-library/react';
import { PlacedStatusBar } from './PlacedStatusBar';
import { appliedLengthOf, appliedValueOf } from './applied-css';
import { COLORS } from './theme';
import { buildPlates } from './board-plates';
import type { CombatState, PlacedUnit, PlacedTrap, PlacedReactor, PlacedEmber } from '../domain/combat/combat-state';
import { createCombatState } from '../domain/combat/combat-state';
import type { DeckState } from '../domain/cards/deck';

/**
 * テスト用に必要な部分だけ持つ CombatState を組む
 *
 * 最小限の有効な DeckState で createCombatState を初期化し、
 * spread で overrides を適用する。これにより TypeScript は完全な
 * CombatState を保証し、as キャストを避けられる。
 */
const stateWith = (overrides: {
  units?: PlacedUnit[];
  traps?: PlacedTrap[];
  reactors?: PlacedReactor[];
  embers?: PlacedEmber[];
  events?: CombatState['events'];
}): CombatState => {
  const emptyDeck: DeckState = { drawPile: [], hand: [], graveyard: [] };
  const base = createCombatState(emptyDeck, []);
  return {
    ...base,
    units: overrides.units ?? [],
    traps: overrides.traps ?? [],
    reactors: overrides.reactors ?? [],
    embers: overrides.embers ?? [],
    events: overrides.events ?? [],
  };
};

describe('PlacedStatusBar', () => {
  it('守り手は残HPを progressbar として出す', () => {
    const plate = buildPlates(
      stateWith({
        units: [{ cardId: 'ballista', pos: { x: 1, y: 2 }, hp: 5, maxHp: 12, cooldownLeft: 0 }],
      })
    )[0];
    render(<PlacedStatusBar plate={plate} columns={9} rows={7} />);
    const bar = screen.getByRole('progressbar', { name: '弩砲 の耐久' });
    expect(bar).toHaveAttribute('aria-valuenow', '5');
    expect(bar).toHaveAttribute('aria-valuemax', '12');
  });

  it('罠は残り回数を出す', () => {
    const plate = buildPlates(
      stateWith({
        traps: [{ cardId: 'spike-trap', pos: { x: 1, y: 2 }, usesLeft: 1, hitEnemyIds: [] }],
      })
    )[0];
    render(<PlacedStatusBar plate={plate} columns={9} rows={7} />);
    expect(screen.getByRole('progressbar', { name: '棘罠 の残り回数' })).toHaveAttribute(
      'aria-valuenow',
      '1'
    );
  });

  it('塗りの幅が残量の比率になる（見た目が満タンのまま固定されない）', () => {
    // aria-valuenow だけを見ていると、Fill の $ratio を 1 固定にしても
    // 全テストが通り、盤面のバーは常に満タンで描かれる（最終レビュー指摘H-1）。
    // 実際に適用された width を読んで、目に見える塗りの長さを検証する。
    const plate = buildPlates(
      stateWith({
        units: [{ cardId: 'ballista', pos: { x: 1, y: 2 }, hp: 3, maxHp: 12, cooldownLeft: 0 }],
      })
    )[0];
    render(<PlacedStatusBar plate={plate} columns={9} rows={7} />);
    const fill = screen.getByTestId('unit-status-1-2').firstElementChild;
    expect(fill).not.toBeNull();
    expect(appliedLengthOf(fill!, 'width')).toBeCloseTo(25, 5);
  });

  it('残量が0でも負でも塗りは0%に収まる（下限のクランプ）', () => {
    const plate = buildPlates(
      stateWith({
        units: [{ cardId: 'ballista', pos: { x: 1, y: 2 }, hp: 0, maxHp: 12, cooldownLeft: 0 }],
      })
    )[0];
    render(<PlacedStatusBar plate={plate} columns={9} rows={7} />);
    const fill = screen.getByTestId('unit-status-1-2').firstElementChild;
    expect(appliedLengthOf(fill!, 'width')).toBe(0);
  });

  it('最大値が0のときはバーを描かない（0除算を避ける）', () => {
    const plate = buildPlates(
      stateWith({
        units: [{ cardId: 'arrow-tower', pos: { x: 1, y: 2 }, hp: 0, maxHp: 0, cooldownLeft: 0 }],
      })
    )[0];
    const { container } = render(<PlacedStatusBar plate={plate} columns={9} rows={7} />);
    expect(container).toBeEmptyDOMElement();
  });

  it('守り手の HP バーには暗い縁（outline 1px・COLORS.dominant）が付く（草原の上で読めるように）', () => {
    // outline は高さに数えられないので、バーの位置と大きさは変わらない
    const plate = buildPlates(
      stateWith({ units: [{ cardId: 'arrow-tower', pos: { x: 1, y: 1 }, hp: 5, maxHp: 8, cooldownLeft: 0 }] })
    )[0];
    render(<PlacedStatusBar plate={plate} columns={9} rows={7} />);
    expect(appliedValueOf(screen.getByRole('progressbar'), 'outline')).toBe(`1px solid ${COLORS.dominant}`);
    expect(appliedValueOf(screen.getByRole('progressbar'), 'height')).toBe('5px');
  });
  describe('守り手の体力バーの色分け（data-level）', () => {
    const levelOf = (hp: number, maxHp = 12) => {
      const plate = buildPlates(
        stateWith({ units: [{ cardId: 'ballista', pos: { x: 1, y: 2 }, hp, maxHp, cooldownLeft: 0 }] })
      )[0];
      render(<PlacedStatusBar plate={plate} columns={9} rows={7} />);
      const bar = screen.getByTestId('unit-status-1-2');
      return { bar, fill: bar.firstElementChild as Element, level: bar.getAttribute('data-level') };
    };

    it.each([
      [12, 'ok'],
      [7, 'ok'], // 7/12 > 0.5
      [6, 'warn'], // ちょうど 0.5 は warn
      [4, 'warn'], // 4/12 > 0.25
      [3, 'danger'], // ちょうど 0.25 は danger
      [1, 'danger'],
      [0, 'danger'],
    ])('HP %i/12 は %s', (hp, expected) => {
      expect(levelOf(hp).level).toBe(expected);
    });

    it('塗りの色が段階ごとに変わる', () => {
      expect(appliedValueOf(levelOf(12).fill, 'background')).toBe(COLORS.heal);
    });

    it('warn は好機色、danger は危険色', () => {
      const warn = levelOf(5);
      expect(appliedValueOf(warn.fill, 'background')).toBe(COLORS.opportunity);
    });

    it('danger は危険の赤', () => {
      expect(appliedValueOf(levelOf(2).fill, 'background')).toBe(COLORS.dangerText);
    });
  });

  it('罠・魔力炉・燠火のバーは data-level を持たず今の色のまま', () => {
    const plates = buildPlates(
      stateWith({
        traps: [{ cardId: 'spike-trap', pos: { x: 1, y: 2 }, usesLeft: 1, hitEnemyIds: [] }],
        reactors: [{ cardId: 'reactor', pos: { x: 2, y: 2 }, ticksToMana: 1 }],
        embers: [{ cardId: 'ember-blast', pos: { x: 3, y: 2 }, cooldownLeft: 0 }],
      })
    );
    expect(plates).toHaveLength(3);
    plates.forEach((plate) => {
      const { unmount } = render(<PlacedStatusBar plate={plate} columns={9} rows={7} />);
      const bar = screen.getByTestId(`unit-status-${plate.pos.x}-${plate.pos.y}`);
      expect(bar).not.toHaveAttribute('data-level');
      expect(appliedValueOf(bar.firstElementChild!, 'background')).toBe(COLORS.heal);
      unmount();
    });
  });
});
