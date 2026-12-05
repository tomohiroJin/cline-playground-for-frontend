/**
 * 敵7種の絵のテスト
 *
 * 絵が無い敵・細すぎる線・同じ見た目の敵があると、360px の盤面で敵が見分けられない。
 */
import React from 'react';
import { render } from '@testing-library/react';
import { ENEMY_IDS } from '../../domain/combat/enemies';
import { enemyArtOf, MISSING_ENEMY_ART_IDS } from './enemy-art';
import { DRAWN_SELECTOR, inheritedAttr, MIN_STROKE } from './art-test-helpers';

describe('敵の絵', () => {
  it('全敵に絵がある', () => expect(MISSING_ENEMY_ART_IDS).toEqual([]));

  it.each(ENEMY_IDS)('%s の絵は SVG の要素を1つ以上描き、線は太さ 5 以上', (id) => {
    const { container } = render(<svg>{enemyArtOf(id)()}</svg>);
    const drawn = [...container.querySelectorAll(DRAWN_SELECTOR)];
    expect(drawn.length).toBeGreaterThan(0);
    drawn.forEach((el) => {
      const stroke = inheritedAttr(el, 'stroke');
      if (stroke === undefined || stroke === 'none') return;
      expect(Number(inheritedAttr(el, 'stroke-width') ?? '1')).toBeGreaterThanOrEqual(MIN_STROKE);
    });
  });

  it('未知の id は例外', () => expect(() => enemyArtOf('nope')).toThrow());

  it('7種の絵は描いた結果がすべて互いに違う', () =>
    expect(
      new Set(ENEMY_IDS.map((id) => render(<svg>{enemyArtOf(id)()}</svg>).container.innerHTML)).size
    ).toBe(ENEMY_IDS.length));
});
