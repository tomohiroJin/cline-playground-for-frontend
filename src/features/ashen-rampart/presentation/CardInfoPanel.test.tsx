/**
 * 選んだ札の説明（Issue #460）
 */
import React from 'react';
import { render, screen } from '@testing-library/react';
import { CardInfoPanel } from './CardInfoPanel';
import { BoardInfoSlot } from './BoardInfoSlot';
import { getCardDefinition } from '../domain/cards/card-pool';

describe('CardInfoPanel', () => {
  it('攻撃塔は名前・説明・射程を出す', () => {
    render(<CardInfoPanel cardId="ballista" />);
    const panel = screen.getByTestId('card-info-panel');
    expect(panel).toHaveTextContent('弩砲');
    expect(panel).toHaveTextContent(getCardDefinition('ballista').description);
    expect(panel).toHaveTextContent('射程2.4');
  });

  it('射程の無い札（石壁・魔力炉）には射程を出さない', () => {
    const { unmount } = render(<CardInfoPanel cardId="stone-wall" />);
    expect(screen.getByTestId('card-info-panel')).not.toHaveTextContent('射程');
    unmount();
    render(<CardInfoPanel cardId="reactor" />);
    expect(screen.getByTestId('card-info-panel')).not.toHaveTextContent('射程');
  });
});

describe('BoardInfoSlot の札の説明', () => {
  it('札を選んでいる間は導線の代わりに説明を出す', () => {
    render(<BoardInfoSlot selectedCardId="ballista" />);
    expect(screen.getByTestId('card-info-panel')).toBeInTheDocument();
    expect(screen.queryByTestId('inspect-hint')).not.toBeInTheDocument();
  });
});
