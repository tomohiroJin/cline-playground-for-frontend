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
import { appliedCssOf, appliedValueOf } from './applied-css';
import { HAND_SLOT_COUNT, MEDIA_HAND_COMPACT } from './layout-constants';

const stateWith = (hand: string[], mana = 5) => ({
  ...createCombatState({ drawPile: ['a'], hand, graveyard: [] }, PLAINS_WAVES),
  mana,
});

/** 手札の枚数だけを指定する。中身は arrow-tower を積むだけで良い（枚数が本質） */
const stateWithHandSize = (size: number) => stateWith(Array(size).fill('arrow-tower'));

/** 6枚の手札（魔力炉が上限を1枚超えて入った状態。画面の寸法の設計書 §3.2） */
const SIX_CARD_HAND = ['reactor', 'ballista', 'ballista', 'cannon-tower', 'cannon-tower', 'piercer'];

/** n 枚の手札の HandArea の props（SIX_CARD_HAND の先頭から n 枚） */
const propsWithHand = (n: number) => ({
  state: stateWith(SIX_CARD_HAND.slice(0, n)),
  selectedIndex: null,
  onSelect: jest.fn(),
  onDiscard: jest.fn(),
});

/** 注入済みの CSS をすべて連結する */
const injectedCss = (): string =>
  Array.from(document.querySelectorAll('style'))
    .map((el) => el.textContent ?? '')
    .join('');

/**
 * `@media ${MEDIA_HAND_COMPACT}{...}` の中身をすべて連結して返す
 *
 * styled-components は部品ごとに同じメディアクエリのブロックを出すので、すべて拾う。
 * 中括弧の対応を数えて、ブロックの外（後続の部品の宣言）を含めない。
 */
const compactMediaCss = (): string => {
  const css = injectedCss();
  const header = `@media ${MEDIA_HAND_COMPACT}{`;
  const bodies: string[] = [];
  let from = 0;
  for (;;) {
    const start = css.indexOf(header, from);
    if (start < 0) return bodies.join('');
    const open = start + header.length - 1;
    let depth = 0;
    let close = -1;
    for (let i = open; i < css.length; i++) {
      if (css[i] === '{') depth += 1;
      else if (css[i] === '}') {
        depth -= 1;
        if (depth === 0) {
          close = i;
          break;
        }
      }
    }
    if (close < 0) return bodies.join('');
    bodies.push(css.slice(open + 1, close));
    from = close + 1;
  }
};

/** 要素のクラスのうち、与えた CSS の中に `.クラス名` で現れるもの */
const classIn = (element: Element | null, css: string): string | undefined =>
  Array.from(element?.classList ?? []).find((name) => css.includes(`.${name}`));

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

  it('城の基本収入の次の +1 までの秒数が見える文字で出る', () => {
    const state = { ...stateWith(['arrow-tower']), tick: 25 };
    render(<HandArea state={state} selectedIndex={null} onSelect={jest.fn()} onDiscard={jest.fn()} />);
    expect(screen.getByTestId('base-income')).toHaveTextContent('城+1 4秒');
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
    // 簡略化のとき（MEDIA_HAND_COMPACT）は数値をすべて隠す CSS が付くが、
    // jsdom はメディアクエリを解釈しないので、実際に隠れるかは E2E（screen-layout.spec.ts）で測る。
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

    it('簡略化のとき（MEDIA_HAND_COMPACT）は絵を 28px に縮める CSS が付く', () => {
      render(
        <HandArea state={stateWith(['ballista'])} selectedIndex={null} onSelect={jest.fn()} onDiscard={jest.fn()} />
      );
      const slot = screen.getByTestId('card-art-ballista').parentElement;
      const compact = compactMediaCss();
      const classes = (slot?.className ?? '').split(' ').filter(Boolean);
      expect(classes.some((c) => compact.includes(`.${c}>*{width:28px;height:28px;}`))).toBe(true);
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

  describe('手札の帯の枠（画面の寸法の設計書 §3.2・§3.4）', () => {
    it('横並びの手札は HAND_LIMIT + 1 枠の格子（6枚目が2行目に回らない）', () => {
      render(<HandArea {...propsWithHand(6)} />);
      const cards = screen.getByRole('group', { name: '手札' });
      expect(HAND_SLOT_COUNT).toBe(HAND_LIMIT + 1);
      expect(cards).toHaveAttribute('data-slot-count', String(HAND_SLOT_COUNT));
      expect(appliedCssOf(cards)).toContain(`repeat(${HAND_SLOT_COUNT}, minmax(0, 1fr))`);
      expect(appliedValueOf(cards, 'display')).toBe('grid');
    });

    it('札は格子の枠より広がらない（札と枠の最小幅が 0）', () => {
      render(<HandArea {...propsWithHand(6)} />);
      const card = screen.getByRole('button', { name: '攻撃塔 徹甲弩 コスト4' });
      expect(appliedValueOf(card, 'min-width')).toBe('0');
      expect(appliedValueOf(card.parentElement!, 'min-width')).toBe('0');
    });

    it('手札の帯の高さは StageView の決めた変数に従う（既定は横並びの帯の高さ）', () => {
      render(<HandArea {...propsWithHand(6)} />);
      expect(appliedValueOf(screen.getByTestId('hand-band'), 'height')).toMatch(/^var\(--hand-band-h, \d+px\)$/);
    });

    it('簡略化のとき、数値はコストだけ（1つ目の数値も隠す）・絵は 28px（本人の選択 2026-12-04）', () => {
      render(<HandArea {...propsWithHand(6)} />);
      const compact = compactMediaCss();
      // 数値の要素（Stat）は1つ目も含めて隠れる。コスト（data-hand-cost）は残る
      const stats = Array.from(document.querySelectorAll('[data-hand-stat]'));
      expect(stats.length).toBeGreaterThan(0);
      stats.forEach((stat) => {
        const statClass = classIn(stat, compact);
        expect(statClass).toBeDefined();
        expect(compact).toContain(`.${statClass}{display:none;}`);
      });
      const costs = Array.from(document.querySelectorAll('[data-hand-cost]'));
      expect(costs).toHaveLength(6);
      costs.forEach((cost) => {
        expect(cost).toHaveTextContent(/^コスト\d+$/);
        expect(classIn(cost, compact)).toBeUndefined();
      });
      expect(compact).toMatch(/width:28px;height:28px;/);
      // 古い 480px の簡略化（隠す・縮める）は残らない。480px の条件は縦1列の2列の格子
      // （MEDIA_STACKED_NARROW_HAND）にだけ使う
      const narrowBlocks = injectedCss().split('@media (max-width: 480px){').slice(1);
      narrowBlocks.forEach((block) => {
        const body = block.slice(0, block.indexOf('}}'));
        expect(body).not.toContain('display:none');
        expect(body).not.toContain('28px');
      });
    });

    it('属性バッジは MEDIA_HAND_COMPACT のメディアクエリの中で隠れ、480px の古い条件は残らない', () => {
      render(<HandArea {...propsWithHand(6)} />);
      const badges = document.querySelector('[data-hand-badges="true"]');
      expect(badges).not.toBeNull();
      const css = injectedCss();
      expect(css.indexOf(`@media ${MEDIA_HAND_COMPACT}{`)).toBeGreaterThanOrEqual(0);
      const className = classIn(badges, compactMediaCss());
      expect(className).toBeDefined();
      expect(compactMediaCss()).toContain(`.${className}{display:none;}`);
      expect(css).not.toContain('max-width: 480px){.' + className);
    });

    it('計測用に名前の行と数値の行の印、魔力炉のゲージに「わざとはみ出す飾り」の印がある', () => {
      render(<HandArea {...propsWithHand(6)} />);
      const piercer = screen.getByRole('button', { name: '攻撃塔 徹甲弩 コスト4' });
      expect(piercer.querySelector('[data-hand-part="head"]')).toHaveTextContent('徹甲弩');
      expect(piercer.querySelector('[data-hand-part="stats"]')).toHaveTextContent(/コスト4/);
      expect(screen.getByLabelText(/次に置けるまで/)).toHaveAttribute('data-overflow-decoration', 'true');
    });
  });
});
