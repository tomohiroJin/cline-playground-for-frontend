/**
 * 構築画面の1行（DeckCardRow）のテスト（PR #211 Fix G）
 *
 * DeckBuilder から反復7 段階1 で分割されたが、コロケートされたテストが無いまま
 * 残っていた。DeckBuilder.test.tsx の検証（BUILDABLE_CARD_IDS 全13種）とは別に、
 * この行単体の増減ボタンの有効/無効・クリックの結線を見る。
 */
import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import { DeckCardRow } from './DeckCardRow';
import { getCardDefinition, maxCopiesOf } from '../domain/cards/card-pool';

const CARD_ID = 'arrow-tower';
const card = getCardDefinition(CARD_ID);

describe('DeckCardRow', () => {
  it('カード名と「コストN」が表示される', () => {
    render(<DeckCardRow cardId={CARD_ID} count={1} onAdd={jest.fn()} onRemove={jest.fn()} />);

    expect(screen.getByText(card.name)).toBeInTheDocument();
    expect(screen.getByText(`コスト${card.cost}`)).toBeInTheDocument();
  });

  it('枚数0のときは「1枚減らす」ボタンが無効になる', () => {
    render(<DeckCardRow cardId={CARD_ID} count={0} onAdd={jest.fn()} onRemove={jest.fn()} />);

    expect(screen.getByRole('button', { name: `${card.name} を1枚減らす` })).toBeDisabled();
  });

  it('同名上限に達すると「1枚増やす」ボタンが無効になる', () => {
    render(
      <DeckCardRow cardId={CARD_ID} count={maxCopiesOf(CARD_ID)} onAdd={jest.fn()} onRemove={jest.fn()} />
    );

    expect(screen.getByRole('button', { name: `${card.name} を1枚増やす` })).toBeDisabled();
  });

  it('「1枚増やす」を押すと onAdd が呼ばれる', () => {
    const onAdd = jest.fn();
    render(<DeckCardRow cardId={CARD_ID} count={1} onAdd={onAdd} onRemove={jest.fn()} />);

    fireEvent.click(screen.getByRole('button', { name: `${card.name} を1枚増やす` }));

    expect(onAdd).toHaveBeenCalledTimes(1);
  });

  it('「1枚減らす」を押すと onRemove が呼ばれる', () => {
    const onRemove = jest.fn();
    render(<DeckCardRow cardId={CARD_ID} count={1} onAdd={jest.fn()} onRemove={onRemove} />);

    fireEvent.click(screen.getByRole('button', { name: `${card.name} を1枚減らす` }));

    expect(onRemove).toHaveBeenCalledTimes(1);
  });
  it('札の絵（card-art-{id}）を出し、古い形アイコンは出さない', () => {
    const { container } = render(<DeckCardRow cardId={CARD_ID} count={1} onAdd={jest.fn()} onRemove={jest.fn()} />);

    expect(screen.getByTestId(`card-art-${CARD_ID}`)).toBeInTheDocument();
    // 役割を持つ飾り（aria-hidden・data-role）は札の絵だけ。古い形アイコンが残れば別の testid で数に出る
    container.querySelectorAll('[aria-hidden="true"][data-role]').forEach((el) =>
      expect(el.getAttribute('data-testid')).toMatch(/^card-art-/)
    );
  });
});

describe('入れた枚数 / 上限（画面の寸法の設計書 §4.2）', () => {
  it('数字は「入れた枚数 / 上限」で、読み上げにも枚数と上限が入る', () => {
    render(<DeckCardRow cardId="ballista" count={2} onAdd={jest.fn()} onRemove={jest.fn()} />);
    const copies = screen.getByTestId('copies-ballista');
    expect(copies).toHaveTextContent('2 / 3');
    expect(copies).toHaveAccessibleName('弩砲 2枚 / 上限3枚');
    expect(screen.queryByText('上限')).toBeNull();
  });

  it('上限に達すると「上限」と文字で添える（色だけに頼らない）', () => {
    render(<DeckCardRow cardId="ballista" count={3} onAdd={jest.fn()} onRemove={jest.fn()} />);
    expect(screen.getByText('上限')).toBeInTheDocument();
  });
});
