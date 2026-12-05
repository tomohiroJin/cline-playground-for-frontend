import React from 'react';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { OfferChoice, offerButtonLabel } from './OfferChoice';
import { getCardDefinition } from '../domain/cards/card-pool';
import { upgradeDiffOf } from './upgrade-diff';

const OFFER = ['arrow-tower', 'stone-wall', 'ballista'];

describe('OfferChoice', () => {
  it('ボタンの名前は「〇〇を強化」', () => {
    expect(offerButtonLabel('ballista')).toBe('弩砲を強化');
    render(<OfferChoice offer={OFFER} onChoose={jest.fn()} />);
    expect(screen.getByRole('button', { name: '弩砲を強化' })).toBeInTheDocument();
  });

  it('見出しは「強化する札を1つ選ぶ（同じ名前の札すべてが強くなる）」', () => {
    render(<OfferChoice offer={OFFER} onChoose={jest.fn()} />);
    expect(
      screen.getByRole('heading', { name: '強化する札を1つ選ぶ（同じ名前の札すべてが強くなる）' })
    ).toBeInTheDocument();
  });

  it('提示された札を1枚ずつ、強化後の名前とコストつきのボタンで出す', () => {
    render(<OfferChoice offer={OFFER} onChoose={jest.fn()} />);

    OFFER.forEach((id) => {
      const button = screen.getByRole('button', { name: offerButtonLabel(id) });
      expect(button).toHaveTextContent(getCardDefinition(`${id}+`).name);
      expect(button).toHaveTextContent(`コスト${getCardDefinition(id).cost}`);
    });
  });

  it('各ボタンに強化後の絵（金の縁と星）と「強化前 → 強化後」の行を出し、説明文は出さない', () => {
    render(<OfferChoice offer={OFFER} onChoose={jest.fn()} />);

    OFFER.forEach((id) => {
      const button = screen.getByRole('button', { name: offerButtonLabel(id) });
      expect(within(button).getByTestId(`card-art-${id}+`)).toHaveAttribute('data-upgraded', 'true');
      expect(within(button).getByTestId('upgrade-mark')).toBeInTheDocument();
      const rows = upgradeDiffOf(id);
      expect(rows.length).toBeGreaterThan(0);
      rows.forEach((row) =>
        expect(button).toHaveTextContent(`${row.label} ${row.before} → ${row.after}`)
      );
      // 説明文は強化前の数値が残るため出さない
      expect(button).not.toHaveTextContent(getCardDefinition(id).description);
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
  it('3択の各札に札の絵（card-art-{id}+）があり、古い形アイコンは無い', () => {
    const { container } = render(<OfferChoice offer={OFFER} onChoose={jest.fn()} />);

    OFFER.forEach((id) => {
      const button = screen.getByRole('button', { name: offerButtonLabel(id) });
      expect(within(button).getByTestId(`card-art-${id}+`)).toBeInTheDocument();
    });
    // 役割を持つ飾り（aria-hidden・data-role）は札の絵だけ。古い形アイコンが残れば別の testid で数に出る
    container.querySelectorAll('[aria-hidden="true"][data-role]').forEach((el) =>
      expect(el.getAttribute('data-testid')).toMatch(/^card-art-/)
    );
  });
});
