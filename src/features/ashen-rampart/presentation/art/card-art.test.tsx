/**
 * 札14種の絵のテスト
 *
 * 絵が無い札・細すぎる線・同じ見た目の札があると、360px の盤面で札が見分けられない。
 */
import React from 'react';
import { render } from '@testing-library/react';
import { CARD_IDS } from '../../domain/cards/card-pool';
import { cardArtOf, MISSING_CARD_ART_IDS } from './card-art';
import { DRAWN_SELECTOR, inheritedAttr, MIN_STROKE } from './art-test-helpers';

describe('札の絵', () => {
  it('全札に絵がある', () => expect(MISSING_CARD_ART_IDS).toEqual([]));

  it.each(CARD_IDS)('%s の絵は SVG の要素を1つ以上描き、線は太さ 5 以上', (id) => {
    const { container } = render(<svg>{cardArtOf(id)()}</svg>);
    const drawn = [...container.querySelectorAll(DRAWN_SELECTOR)];
    expect(drawn.length).toBeGreaterThan(0);
    drawn.forEach((el) => {
      const stroke = inheritedAttr(el, 'stroke');
      if (stroke === undefined || stroke === 'none') return;
      expect(Number(inheritedAttr(el, 'stroke-width') ?? '1')).toBeGreaterThanOrEqual(MIN_STROKE);
    });
  });

  it('未知の id は例外', () => expect(() => cardArtOf('nope')).toThrow());

  it('強化した札（+ の id）は基の札と同じ絵を返す', () => {
    expect(cardArtOf('ballista+')).toBe(cardArtOf('ballista'));
    expect(cardArtOf('stone-wall+')).toBe(cardArtOf('stone-wall'));
  });

  it('未知の札に + を付けても例外', () => expect(() => cardArtOf('nope+')).toThrow());

  it('14種の絵は描いた結果がすべて互いに違う', () =>
    expect(
      new Set(CARD_IDS.map((id) => render(<svg>{cardArtOf(id)()}</svg>).container.innerHTML)).size
    ).toBe(CARD_IDS.length));
});
