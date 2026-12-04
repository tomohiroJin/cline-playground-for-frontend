import React from 'react';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { OfferChoice, offerButtonLabel } from './OfferChoice';
import { getCardDefinition } from '../domain/cards/card-pool';

const OFFER = ['arrow-tower', 'stone-wall', 'ballista'];

describe('OfferChoice', () => {
  it('提示された札を1枚ずつ、名前とコストつきのボタンで出す', () => {
    render(<OfferChoice offer={OFFER} onChoose={jest.fn()} />);

    OFFER.forEach((id) => {
      const button = screen.getByRole('button', { name: offerButtonLabel(id) });
      expect(button).toHaveTextContent(getCardDefinition(id).name);
      expect(button).toHaveTextContent(`コスト${getCardDefinition(id).cost}`);
    });
  });

  it('押した札の id で onChoose が呼ばれる', () => {
    const onChoose = jest.fn();
    render(<OfferChoice offer={OFFER} onChoose={onChoose} />);

    fireEvent.click(screen.getByRole('button', { name: offerButtonLabel('stone-wall') }));

    expect(onChoose).toHaveBeenCalledWith('stone-wall');
  });

  it('辞退の手段を出さない（declineOffer は UI に出さない契約）', () => {
    render(<OfferChoice offer={OFFER} onChoose={jest.fn()} />);

    expect(screen.getAllByRole('button')).toHaveLength(OFFER.length);
  });

  it('1枚選ぶと選択肢がすべて無効になり、もう一度押しても onChoose は再度呼ばれない（PR #211 Fix A）', () => {
    // 二重クリックで acquire が再描画前に2回呼ばれる経路をUI側でも塞ぐ
    const onChoose = jest.fn();
    render(<OfferChoice offer={OFFER} onChoose={onChoose} />);

    fireEvent.click(screen.getByRole('button', { name: offerButtonLabel('stone-wall') }));

    OFFER.forEach((id) => {
      expect(screen.getByRole('button', { name: offerButtonLabel(id) })).toBeDisabled();
    });

    fireEvent.click(screen.getByRole('button', { name: offerButtonLabel('arrow-tower') }));
    expect(onChoose).toHaveBeenCalledTimes(1);
  });
  it('3択の各札に札の絵（card-art-{id}）があり、古い形アイコンは無い', () => {
    const { container } = render(<OfferChoice offer={OFFER} onChoose={jest.fn()} />);

    OFFER.forEach((id) => {
      const button = screen.getByRole('button', { name: offerButtonLabel(id) });
      expect(within(button).getByTestId(`card-art-${id}`)).toBeInTheDocument();
    });
    // 役割を持つ飾り（aria-hidden・data-role）は札の絵だけ。古い形アイコンが残れば別の testid で数に出る
    container.querySelectorAll('[aria-hidden="true"][data-role]').forEach((el) =>
      expect(el.getAttribute('data-testid')).toMatch(/^card-art-/)
    );
  });
});
