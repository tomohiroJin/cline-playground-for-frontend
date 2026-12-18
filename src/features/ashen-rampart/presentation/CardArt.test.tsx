/**
 * 手札・デッキ構成・獲得の3択で使う札の絵のテスト
 *
 * 盤面の台座（UnitPlate）と同じ絵を使うことが要件。ここが崩れると「持っていた札」と
 * 「置いたもの」が繋がらない（見た目の作り直しの設計書 §2 の2）。
 */
import React from 'react';
import { render, screen } from '@testing-library/react';
import { CardArt, CARD_ART_SIZE_PX } from './CardArt';
import { UnitPlate } from './UnitPlate';
import { plateKeyOf, type PlateModel } from './board-plates';
import { getUnitVisual } from './unit-visual';
import { appliedValueOf } from './applied-css';
import { CARD_IDS } from '../domain/cards/card-pool';

/** 盤面の座標。この検証では位置に意味はないので固定値で足りる */
const TEST_POS = { x: 0, y: 0 };
const TEST_COLUMNS = 9;
const TEST_ROWS = 7;

/**
 * cardId から UnitPlate 用の PlateModel を手で組む
 *
 * buildPlates は CombatState から作るため、盤面に残らない呪文（mud-time）・
 * 徴発（levy）を含む17種すべてを経由させられない。絵の一致だけを見たいので、
 * 状態バーなど絵に関係しない値はダミーで埋める。
 */
const plateFor = (cardId: string): PlateModel => ({
  key: plateKeyOf(TEST_POS),
  cardId,
  pos: TEST_POS,
  visual: getUnitVisual(cardId),
  statusNow: 0,
  statusMax: 0,
  statusLabel: '',
  statusKind: 'progress',
  isFiring: false,
  isReady: false,
});

describe('CardArt', () => {
  it('既定の大きさは 36px', () => expect(CARD_ART_SIZE_PX).toBe(36));

  it('その札の絵（svg[data-art=id]）を描き、幅と高さが 36px', () => {
    render(<CardArt cardId="ballista" />);
    const el = screen.getByTestId('card-art-ballista');
    expect(el.querySelector('svg[data-art="ballista"]')).not.toBeNull();
    expect(appliedValueOf(el, 'width')).toBe('36px');
    expect(appliedValueOf(el, 'height')).toBe('36px');
  });

  it('sizePx を渡すとその大きさになる', () => {
    render(<CardArt cardId="ballista" sizePx={28} />);
    const el = screen.getByTestId('card-art-ballista');
    expect(appliedValueOf(el, 'width')).toBe('28px');
    expect(appliedValueOf(el, 'height')).toBe('28px');
  });

  it('役割を data-role に持ち、読み上げから隠す', () => {
    render(<CardArt cardId="mud-time" />);
    const el = screen.getByTestId('card-art-mud-time');
    expect(el).toHaveAttribute('data-role', 'spell');
    expect(el).toHaveAttribute('aria-hidden', 'true');
  });

  it('強化した札には金の縁と星（upgrade-mark）を重ね、data-upgraded="true" を付ける', () => {
    render(<CardArt cardId="ballista+" />);
    const el = screen.getByTestId('card-art-ballista+');
    expect(el).toHaveAttribute('data-upgraded', 'true');
    expect(el.querySelector('[data-testid="upgrade-mark"]')).not.toBeNull();
    // 絵は基の札の絵
    expect(el.querySelector('svg[data-art]')?.innerHTML).toBe(
      render(<CardArt cardId="ballista" />).container.querySelector('svg[data-art]')?.innerHTML
    );
    // 重ねる印が絵の箱の中に収まるよう、枠が位置の基準になる
    expect(appliedValueOf(el, 'position')).toBe('relative');
  });

  it('強化していない札には印も data-upgraded も無い', () => {
    render(<CardArt cardId="ballista" />);
    const el = screen.getByTestId('card-art-ballista');
    expect(el).not.toHaveAttribute('data-upgraded');
    expect(el.querySelector('[data-testid="upgrade-mark"]')).toBeNull();
  });

  it('全17種で、盤面の台座（UnitPlate）と手札の絵（CardArt）が同じ絵を描く', () => {
    CARD_IDS.forEach((id) => {
      const { unmount: unmountPlate } = render(
        <UnitPlate plate={plateFor(id)} columns={TEST_COLUMNS} rows={TEST_ROWS} />
      );
      const plateArt = screen
        .getByTestId(`unit-plate-${TEST_POS.x}-${TEST_POS.y}`)
        .querySelector('svg[data-art]');

      const { unmount: unmountArt } = render(<CardArt cardId={id} />);
      const cardArt = screen.getByTestId(`card-art-${id}`).querySelector('svg[data-art]');

      expect(plateArt?.getAttribute('data-art')).toBe(id);
      expect(cardArt?.getAttribute('data-art')).toBe(plateArt?.getAttribute('data-art'));
      // 同じ id を名乗るだけでなく、描いた中身も同じ
      expect(cardArt?.innerHTML).toBe(plateArt?.innerHTML);

      unmountPlate();
      unmountArt();
    });
  });
});
