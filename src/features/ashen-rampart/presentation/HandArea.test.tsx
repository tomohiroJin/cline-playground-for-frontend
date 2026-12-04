/**
 * 手札エリアのテスト
 *
 * 配置クールダウンとドローは周期が異なる2本のタイマーだが、
 * 1本のトラックに統合して「次に何かできるのはいつか」を1箇所で読ませる（設計書 §9.2）。
 */
import React from 'react';
import { render, screen, fireEvent, within } from '@testing-library/react';
import { HandArea } from './HandArea';
import { createCombatState } from '../domain/combat/combat-state';
import { PLAINS_WAVES } from '../domain/combat/waves';
import { createDeck, HAND_LIMIT } from '../domain/cards/deck';
import { getCardDefinition } from '../domain/cards/card-pool';
import { appliedValueOf } from './applied-css';

const stateWith = (hand: string[], mana = 5) => ({
  ...createCombatState({ drawPile: ['a'], hand, graveyard: [] }, PLAINS_WAVES),
  mana,
});

/** 手札の枚数だけを指定する。中身は arrow-tower を積むだけで良い（枚数が本質） */
const stateWithHandSize = (size: number) => stateWith(Array(size).fill('arrow-tower'));

describe('HandArea', () => {
  it('手札のカード名とコストが表示される', () => {
    render(
      <HandArea state={stateWith(['arrow-tower'])} selectedIndex={null} onSelect={jest.fn()} onDiscard={jest.fn()} />
    );
    expect(screen.getByRole('button', { name: /弓兵 コスト/ })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /コスト1/ })).toBeInTheDocument();
  });

  it('カードを押すと index が渡る', () => {
    const onSelect = jest.fn();
    render(
      <HandArea
        state={stateWith(['arrow-tower', 'ballista'])}
        selectedIndex={null}
        onSelect={onSelect}
        onDiscard={jest.fn()}
      />
    );
    fireEvent.click(screen.getByRole('button', { name: /弩砲 コスト/ }));
    expect(onSelect).toHaveBeenCalledWith(1);
  });

  it('選択中のカードは aria-pressed が true になる', () => {
    render(
      <HandArea state={stateWith(['arrow-tower'])} selectedIndex={0} onSelect={jest.fn()} onDiscard={jest.fn()} />
    );
    expect(screen.getByRole('button', { name: /弓兵 コスト/ })).toHaveAttribute(
      'aria-pressed',
      'true'
    );
  });

  it('マナ不足のカードは押せず不足量が示される', () => {
    render(
      <HandArea state={stateWith(['ballista'], 1)} selectedIndex={null} onSelect={jest.fn()} onDiscard={jest.fn()} />
    );
    const card = screen.getByRole('button', { name: /弩砲 コスト/ });
    expect(card).toBeDisabled();
    expect(screen.getByText('マナが1足りません')).toBeInTheDocument();
  });

  it('現在のマナと墓地の枚数が表示される', () => {
    const state = {
      ...stateWith(['arrow-tower'], 4),
      deck: { drawPile: ['a'], hand: ['arrow-tower'], graveyard: ['x', 'y'] },
    };
    render(<HandArea state={state} selectedIndex={null} onSelect={jest.fn()} onDiscard={jest.fn()} />);
    expect(screen.getByText('マナ 4')).toBeInTheDocument();
    expect(screen.getByText('墓地 2')).toBeInTheDocument();
  });

  it('溢れて失った札が通知として表示される', () => {
    render(
      <HandArea
        state={stateWith(['arrow-tower'])}
        selectedIndex={null}
        onSelect={jest.fn()}
        overflowNotice="火砲台"
        onDiscard={jest.fn()}
      />
    );
    expect(screen.getByText('火砲台 を手札に持てず失いました')).toBeInTheDocument();
  });

  it('ドローの残りが読める', () => {
    const state = { ...stateWith(['arrow-tower']), placeCooldown: 30, ticksToDraw: 10 };
    render(<HandArea state={state} selectedIndex={null} onSelect={jest.fn()} onDiscard={jest.fn()} />);
    expect(screen.getByLabelText('次のドローまで 1秒')).toBeInTheDocument();
  });

  it('魔力炉には配置クールダウンのゲージが出る', () => {
    // 反復3: クールダウンは魔力炉だけに課すため、ゲージも魔力炉の札にだけ出す
    const state = { ...stateWith(['reactor']), placeCooldown: 30 };
    render(<HandArea state={state} selectedIndex={null} onSelect={jest.fn()} onDiscard={jest.fn()} />);
    expect(screen.getByLabelText('次に置けるまで 3秒')).toBeInTheDocument();
  });

  it('魔力炉以外の札には配置クールダウンのゲージが出ない（マナが唯一の律速のため）', () => {
    const state = { ...stateWith(['arrow-tower']), placeCooldown: 30 };
    render(<HandArea state={state} selectedIndex={null} onSelect={jest.fn()} onDiscard={jest.fn()} />);
    expect(screen.queryByLabelText(/次に置けるまで/)).not.toBeInTheDocument();
  });

  it('マナが足りない札でも捨てられる', () => {
    const onDiscard = jest.fn();
    const state = {
      ...createCombatState(createDeck(['ballista', 'reactor', 'reactor', 'reactor'], () => 0), PLAINS_WAVES),
      mana: 0,
    };
    render(
      <HandArea
        state={state}
        selectedIndex={null}
        onSelect={() => undefined}
        onDiscard={onDiscard}
      />
    );

    // 捨札ボタンは Card ボタンとは別要素にする。
    // Card は disabled={!affordable} のため、内包すると押せなくなる
    const discardButtons = screen.getAllByRole('button', { name: /を捨てる$/ });
    fireEvent.click(discardButtons[0]);
    expect(onDiscard).toHaveBeenCalledWith(0);
  });

  it('手札のカードに札の絵・名前・両方の主要数値・属性バッジが出る（最終レビュー指摘 I2）', () => {
    // 手札に徹甲弩がある状態で描画する（既存のセットアップ流儀に合わせること）
    render(
      <HandArea state={stateWith(['piercer'])} selectedIndex={null} onSelect={jest.fn()} onDiscard={jest.fn()} />
    );
    expect(screen.getByTestId('card-art-piercer')).toBeInTheDocument();
    // DOM には両方の主要数値（cardStatsOf の HP14・攻撃14）を常に出す。
    // 狭い画面（HAND_NARROW_MAX_WIDTH 以下）でだけ2つ目を隠す CSS が付くが、
    // jsdom はメディアクエリを解釈しないためここでは検査できない。
    // 実際に隠れることは E2E の360px計測（docs/superpowers/specs/
    // 2026-09-23-ashen-rampart-iteration7-stage1-360px.json）側で確認する。
    expect(screen.getByText('HP14')).toBeInTheDocument();
    expect(screen.getByText('攻撃14')).toBeInTheDocument();
    // 属性バッジ（対空・貫通）も同様に DOM には常に出す
    expect(screen.getByText('対空')).toBeInTheDocument();
    expect(screen.getByText('貫通')).toBeInTheDocument();
  });

  it('カードの aria-label に役割が入る', () => {
    render(
      <HandArea state={stateWith(['piercer'])} selectedIndex={null} onSelect={jest.fn()} onDiscard={jest.fn()} />
    );
    expect(
      screen.getByRole('button', { name: '攻撃塔 徹甲弩 コスト4' })
    ).toBeInTheDocument();
  });

  describe('手札上限の警告（反復5）', () => {
    it('手札が上限のとき、次のドローでライフを失うと分かる警告が出る', () => {
      render(
        <HandArea
          state={stateWithHandSize(HAND_LIMIT)}
          selectedIndex={null}
          onSelect={jest.fn()}
          onDiscard={jest.fn()}
        />
      );
      expect(screen.getByText(/あふれ/)).toBeInTheDocument();
    });

    it('手札に空きがあるときは警告を出さない', () => {
      render(
        <HandArea
          state={stateWithHandSize(HAND_LIMIT - 1)}
          selectedIndex={null}
          onSelect={jest.fn()}
          onDiscard={jest.fn()}
        />
      );
      expect(screen.queryByText(/あふれ/)).not.toBeInTheDocument();
    });

    it('山札が尽きていれば、手札が上限でも警告を出さない（起きない溢れの誤警報を防ぐ）', () => {
      // runDraw は山札が空でもドローのタイマーを回し続けるため、手札の枚数だけを
      // 見ると終盤（山札が尽きた後）ずっと誤警報になる。終盤に札を抱えることは
      // 判定項目3 が誘発したい行動そのものであり、常時の警告にしてはいけない。
      const state = {
        ...stateWithHandSize(HAND_LIMIT),
        deck: { drawPile: [], hand: Array(HAND_LIMIT).fill('arrow-tower') as string[], graveyard: [] },
      };
      render(
        <HandArea state={state} selectedIndex={null} onSelect={jest.fn()} onDiscard={jest.fn()} />
      );
      expect(screen.queryByText(/あふれ/)).not.toBeInTheDocument();
      // 読み上げラベルも同じ条件に従う（画面の文言だけ直して aria が残る事故を防ぐ）
      expect(screen.getByLabelText(/次のドローまで/)).toBeInTheDocument();
      expect(screen.queryByLabelText(/手札がいっぱいです/)).not.toBeInTheDocument();
    });
  });
  describe('札の絵（見た目の作り直しの計画 Task 5）', () => {
    it('手札の各札に、その札の絵がある', () => {
      render(
        <HandArea
          state={stateWith(['arrow-tower', 'stone-wall', 'mud-time'])}
          selectedIndex={null}
          onSelect={jest.fn()}
          onDiscard={jest.fn()}
        />
      );
      ['arrow-tower', 'stone-wall', 'mud-time'].forEach((id) => {
        const button = screen.getByRole('button', {
          name: (accessibleName) => accessibleName.includes(`${getCardDefinition(id).name} コスト`),
        });
        expect(within(button).getByTestId(`card-art-${id}`)).toBeInTheDocument();
      });
    });

    it('絵は名前の左（DOM 順で名前と数値の行より前）に置き、2行にまたがる', () => {
      render(
        <HandArea state={stateWith(['ballista'])} selectedIndex={null} onSelect={jest.fn()} onDiscard={jest.fn()} />
      );
      const art = screen.getByTestId('card-art-ballista');
      const name = screen.getByText('弩砲');
      const cost = screen.getByText('コスト2');
      // 名前の行と数値の行の両方より前にある（同じ行の中ではない）
      expect(art.compareDocumentPosition(name) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
      expect(art.compareDocumentPosition(cost) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
      expect(art.parentElement?.contains(name)).toBe(false);
      // 絵の高さは手札では 36px（札の高さ 50px の中に収める）
      expect(appliedValueOf(art, 'height')).toBe('36px');
    });

    it('狭い画面（HAND_NARROW_MAX_WIDTH 以下）では絵を 28px に縮める CSS が付く', () => {
      render(
        <HandArea state={stateWith(['ballista'])} selectedIndex={null} onSelect={jest.fn()} onDiscard={jest.fn()} />
      );
      const slot = screen.getByTestId('card-art-ballista').parentElement;
      const css = Array.from(document.querySelectorAll('style'))
        .map((el) => el.textContent ?? '')
        .join('');
      const classes = (slot?.className ?? '').split(' ').filter(Boolean);
      const narrowBlocks = css.split('@media (max-width: 480px){').slice(1);
      const hit = narrowBlocks.some((block) =>
        classes.some((c) => block.includes(`.${c}>*{width:28px;height:28px;}`))
      );
      expect(hit).toBe(true);
    });

    it('古い形アイコンはどこにも無い', () => {
      const { container } = render(
        <HandArea state={stateWith(['piercer'])} selectedIndex={null} onSelect={jest.fn()} onDiscard={jest.fn()} />
      );
      // 役割を持つ飾り（aria-hidden・data-role）は札の絵だけ。古い形アイコンが残れば別の testid で数に出る
    container.querySelectorAll('[aria-hidden="true"][data-role]').forEach((el) =>
      expect(el.getAttribute('data-testid')).toMatch(/^card-art-/)
    );
    });
  });
});
