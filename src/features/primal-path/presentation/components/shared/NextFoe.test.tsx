/**
 * 次の敵の予告のテスト
 */
import React from 'react';
import { render } from '@testing-library/react';
import '@testing-library/jest-dom';
import { NextFoe } from './NextFoe';
import { makeRun } from '../../../__tests__/test-helpers';
import { TRAITS } from '../../../domain/constants/battle';

const lineup = [{ foe: 1, elite: false }, { foe: 2, elite: true }, { foe: 0, elite: false }, { foe: 3, elite: false }];
const textAt = (cW: number) => render(<NextFoe run={makeRun({ cW, lineup })} />).container.textContent;

describe('NextFoe', () => {
  it('次のウェーブの敵を、精鋭と個性の説明つきで出す', () => {
    expect(textAt(1)).toBe(`次の敵: ⭐精鋭 オオカミ ⚔️連撃${TRAITS.flurry.desc}`);
  });
  it('個性の無い敵は名前だけ、5戦目はボスを出す', () => {
    expect(textAt(0)).toBe('次の敵: イノシシ');
    expect(textAt(4)).toBe('次の敵: 👑サーベルタイガー');
  });
});
