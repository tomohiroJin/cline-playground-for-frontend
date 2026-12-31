/**
 * デッキ構築 UI のテスト
 *
 * 「情報が存在する」ではなく「レンダリングされ操作できる」ことを検証する。
 * 検証ロジックはドメインの validateDeck を使うため、ここでは
 * 「UI が検証結果を正しく反映するか」を見る。
 */
import React from 'react';
import { render, screen, fireEvent, within, act } from '@testing-library/react';
import { DeckBuilder } from './DeckBuilder';
import { cardBadgesOf } from './card-text';
import { getUnitVisual, roleLabelOf } from './unit-visual';
import {
  BUILDABLE_CARD_IDS,
  DECK_SIZE,
  PRESET_DECKS,
  getCardDefinition,
} from '../domain/cards/card-pool';
import { HEADER_CLEARANCE } from './layout-constants';
import { appliedValueOf } from './applied-css';
import { STAGE_TEMPO_LABEL } from '../domain/expedition/stage-definition';
import { previewExpeditionStages } from '../application/use-cases/preview-expedition';
import { createSeededRandom } from '../infrastructure/random/seeded-random';
import { DECK_FOOTER_COLORS, MORE_CARDS_BELOW_TEXT } from './deck-footer';

describe('DeckBuilder', () => {
  it('画面上端にフローティングホームボタンぶんの余白がある', () => {
    render(<DeckBuilder onStart={jest.fn()} />);
    // フローティングホームボタン（App.tsx, position: fixed）は常に画面左上に
    // 重なるため、共通側を変更せずこちら側で余白を確保して吸収する
    expect(screen.getByTestId('ashen-rampart-deckbuilder-layout')).toHaveAttribute(
      'data-header-clearance',
      HEADER_CLEARANCE
    );
  });

  it('構築で選べる16種すべてが名前とコスト付きで並ぶ', () => {
    render(<DeckBuilder onStart={jest.fn()} />);
    BUILDABLE_CARD_IDS.forEach((id) => {
      const card = getCardDefinition(id);
      // eslint-disable-next-line security/detect-non-literal-regexp
      expect(screen.getByRole('group', { name: new RegExp(card.name) })).toBeInTheDocument();
    });
  });

  it('構築で選べる16種すべてでコストが「目に見える文字」として出る（読み上げラベルだけに残さない）', () => {
    // 行の aria-label には元からコストが入っているため、可視表示を消しても
    // 名前でのクエリは通ってしまう（最終レビュー指摘D の退行が見逃された理由）。
    // getByText は aria-label を見ないので、可視テキストの有無だけを問える。
    render(<DeckBuilder onStart={jest.fn()} />);
    BUILDABLE_CARD_IDS.forEach((id) => {
      const card = getCardDefinition(id);
      const row = screen.getByRole('group', { name: `${card.name} コスト${card.cost}` });
      expect(within(row).getByText(`コスト${card.cost}`)).toBeInTheDocument();
    });
  });

  it('各カードに「効かない相手」が表示される', () => {
    render(<DeckBuilder onStart={jest.fn()} />);
    expect(screen.getByText('飛行に当たらない')).toBeInTheDocument();
  });

  it('指摘5: 守り手にはHPと攻撃力が表示される（石壁60/0と弓兵8/4の逆相関が読める）', () => {
    render(<DeckBuilder onStart={jest.fn()} />);
    expect(screen.getByText('HP60 / 攻撃0')).toBeInTheDocument();
    expect(screen.getByText('HP8 / 攻撃4 / 射程1.6')).toBeInTheDocument();
  });

  it('指摘5: 守り手でないカード（魔力炉）にはHP表示が無い', () => {
    render(<DeckBuilder onStart={jest.fn()} />);
    const reactorRow = screen.getByRole('group', { name: /魔力炉/ });
    expect(within(reactorRow).queryByText(/^HP/)).not.toBeInTheDocument();
  });

  it('初期状態では0枚で、開始できない', () => {
    render(<DeckBuilder onStart={jest.fn()} />);
    expect(screen.getByText(`0 / ${DECK_SIZE}`)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'この構成で始める' })).toBeDisabled();
  });

  it('カードを足すと枚数が増える', () => {
    render(<DeckBuilder onStart={jest.fn()} />);
    fireEvent.click(screen.getByRole('button', { name: '弓兵 を1枚増やす' }));
    expect(screen.getByText(`1 / ${DECK_SIZE}`)).toBeInTheDocument();
  });

  it('同名の上限に達すると増やすボタンが無効になる', () => {
    render(<DeckBuilder onStart={jest.fn()} />);
    const add = screen.getByRole('button', { name: '弓兵 を1枚増やす' });
    fireEvent.click(add);
    fireEvent.click(add);
    fireEvent.click(add);
    expect(add).toBeDisabled();
  });

  it('魔力炉は同名上限（8枚）に達すると増やすボタンが無効になる（反復8 で魔力炉だけ8枚）', () => {
    render(<DeckBuilder onStart={jest.fn()} />);
    const addReactor = screen.getByRole('button', { name: '魔力炉 を1枚増やす' });
    for (let i = 0; i < 7; i++) fireEvent.click(addReactor);
    expect(addReactor).toBeEnabled();
    fireEvent.click(addReactor);
    expect(addReactor).toBeDisabled();
  });

  it('減らすボタンで枚数が減り、0枚では無効', () => {
    render(<DeckBuilder onStart={jest.fn()} />);
    const remove = screen.getByRole('button', { name: '弓兵 を1枚減らす' });
    expect(remove).toBeDisabled();
    fireEvent.click(screen.getByRole('button', { name: '弓兵 を1枚増やす' }));
    expect(remove).toBeEnabled();
    fireEvent.click(remove);
    expect(screen.getByText(`0 / ${DECK_SIZE}`)).toBeInTheDocument();
  });

  it('プリセットを読み込むと DECK_SIZE 枚になり開始できる', () => {
    render(<DeckBuilder onStart={jest.fn()} />);
    fireEvent.click(screen.getByRole('button', { name: /速攻型 を読み込む/ }));
    expect(screen.getByText(`${DECK_SIZE} / ${DECK_SIZE}`)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'この構成で始める' })).toBeEnabled();
  });

  it('開始すると組んだカード配列が渡る', () => {
    const onStart = jest.fn();
    render(<DeckBuilder onStart={onStart} />);
    fireEvent.click(screen.getByRole('button', { name: /速攻型 を読み込む/ }));
    fireEvent.click(screen.getByRole('button', { name: 'この構成で始める' }));
    expect(onStart).toHaveBeenCalledTimes(1);
    const [cards] = onStart.mock.calls[0] as [string[], number | undefined];
    expect(cards).toHaveLength(DECK_SIZE);
    expect([...cards].sort()).toEqual([...PRESET_DECKS.swift!.cards].sort());
  });

  it('シードの入力欄・「前回のシードを使う」・エラー文が画面に無く、開始ボタンは常に押せる', () => {
    render(<DeckBuilder onStart={jest.fn()} initialCards={PRESET_DECKS.swift!.cards} />);
    expect(screen.queryByRole('textbox')).not.toBeInTheDocument();
    expect(screen.queryByText(/シード/)).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'この構成で始める' })).toBeEnabled();
  });

  it('initialSeed を渡すと、開始時にその値が渡る（URL の ?seed= の入口）', () => {
    const onStart = jest.fn();
    render(<DeckBuilder onStart={onStart} initialSeed={4242} />);
    fireEvent.click(screen.getByRole('button', { name: /速攻型 を読み込む/ }));
    fireEvent.click(screen.getByRole('button', { name: 'この構成で始める' }));
    expect(onStart.mock.calls[0]![1]).toBe(4242);
  });

  it('DECK_SIZE 枚に足りないと理由が表示される', () => {
    render(<DeckBuilder onStart={jest.fn()} />);
    fireEvent.click(screen.getByRole('button', { name: '弓兵 を1枚増やす' }));
    // security/detect-non-literal-regexp を避けるため、動的な RegExp ではなく
    // 部分一致の文字列判定関数で探す
    expect(
      screen.getByText((content) => content.includes(`${DECK_SIZE}枚ちょうどにしてください`))
    ).toBeInTheDocument();
  });

  it('コスト曲線が表示される', () => {
    render(<DeckBuilder onStart={jest.fn()} />);
    fireEvent.click(screen.getByRole('button', { name: /速攻型 を読み込む/ }));
    expect(screen.getByRole('list', { name: 'コスト曲線' })).toBeInTheDocument();
  });

  it('initialCards を渡すと、そのデッキ枚数から始まる（指摘4: 再挑戦のたびに組み直させない）', () => {
    render(<DeckBuilder onStart={jest.fn()} initialCards={PRESET_DECKS.heavy!.cards} />);
    expect(screen.getByText(`${DECK_SIZE} / ${DECK_SIZE}`)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'この構成で始める' })).toBeEnabled();
  });

  it('構築で選べる16種すべてのカードに札の絵が出る', () => {
    render(<DeckBuilder onStart={jest.fn()} />);
    BUILDABLE_CARD_IDS.forEach((id) => {
      expect(screen.getByTestId(`card-art-${id}`)).toBeInTheDocument();
    });
  });

  it('構築で選べる16種すべてのカードに役割名が出る', () => {
    render(<DeckBuilder onStart={jest.fn()} />);
    BUILDABLE_CARD_IDS.forEach((id) => {
      const card = getCardDefinition(id);
      // eslint-disable-next-line security/detect-non-literal-regexp
      const cardRow = screen.getByRole('group', { name: new RegExp(card.name) });
      const roleLabel = roleLabelOf(getUnitVisual(id).role);
      // その行の中だけで役割名を検証。複数カードが同じ役割を持っても、
      // 1枚のカードの役割名が消えれば、その行では見つからない
      // 役割名とカード名が同じ場合もあるため（魔力炉など）、getAllByText を使用
      expect(within(cardRow).getAllByText(roleLabel).length).toBeGreaterThan(0);
    });
  });

  it('属性バッジを持つカードにバッジが出る', () => {
    render(<DeckBuilder onStart={jest.fn()} />);
    BUILDABLE_CARD_IDS.forEach((id) => {
      const card = getCardDefinition(id);
      const badges = cardBadgesOf(id);
      if (badges.length === 0) return; // このカードはバッジがない
      // eslint-disable-next-line security/detect-non-literal-regexp
      const cardRow = screen.getByRole('group', { name: new RegExp(card.name) });
      // その行の中だけでバッジを検証。複数カードが同じバッジを持っても、
      // 1枚のカードのバッジが消えれば、その行では見つからない
      badges.forEach((badge) => {
        expect(within(cardRow).getAllByText(badge).length).toBeGreaterThan(0);
      });
    });
  });
});

describe('デッキ全体の残り（画面の寸法の設計書 §4.2）', () => {
  it('札を足す・減らすたびに「あと N 枚」が変わる', () => {
    render(<DeckBuilder onStart={jest.fn()} />);
    const remaining = screen.getByTestId('deck-remaining');
    expect(remaining).toHaveTextContent('あと20枚');
    expect(remaining).toHaveAttribute('aria-live', 'polite');
    fireEvent.click(screen.getByRole('button', { name: '弩砲 を1枚増やす' }));
    expect(remaining).toHaveTextContent('あと19枚');
    fireEvent.click(screen.getByRole('button', { name: '弩砲 を1枚減らす' }));
    expect(remaining).toHaveTextContent('あと20枚');
  });

  it('型ごとに用意してある説明を、読み込むボタンに添える（Issue #460）', () => {
    render(<DeckBuilder onStart={jest.fn()} />);
    Object.values(PRESET_DECKS).forEach((preset) => {
      const button = screen.getByRole('button', { name: `${preset.name} を読み込む` });
      expect(screen.getByText(preset.description)).toBeInTheDocument();
      expect(button).toHaveAccessibleDescription(preset.description);
    });
  });

  it('再戦では並びのシードで予告し、始めるときは新しいシードを渡す（Issue #460）', () => {
    const onStart = jest.fn();
    render(<DeckBuilder onStart={onStart} initialCards={PRESET_DECKS.swift!.cards} initialSeed={5} rematchRouteSeed={11} />);
    const names = screen.getAllByTestId('route-preview-row').map((row) => row.textContent);
    previewExpeditionStages(11, createSeededRandom).forEach((stage, i) => expect(names[i]).toContain(stage.name));
    fireEvent.click(screen.getByRole('button', { name: 'この構成で始める' }));
    expect(onStart).toHaveBeenCalledWith([...PRESET_DECKS.swift!.cards], 5);
  });

  it('予告パネルは見出しの直後・プリセットのボタンより前にあり、足元の帯には入らない', () => {
    render(<DeckBuilder onStart={jest.fn()} />);
    const slot = screen.getByTestId('route-preview');
    const preset = screen.getByRole('button', { name: /速攻型 を読み込む/ });
    const heading = screen.getByRole('heading', { name: 'デッキを組む' });
    expect(heading.compareDocumentPosition(slot) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(slot.compareDocumentPosition(preset) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(screen.getByTestId('deck-footer')).not.toContainElement(slot);
    expect(appliedValueOf(slot, 'overflow')).toBe('hidden');
    expect(slot).not.toHaveAttribute('aria-hidden');
  });

  it('画面の最低の高さを 70vh に固定しない（他の画面と揃える）', () => {
    render(<DeckBuilder onStart={jest.fn()} />);
    expect(appliedValueOf(screen.getByTestId('ashen-rampart-deckbuilder-layout'), 'min-height')).toBeUndefined();
  });
});

describe('DeckBuilder の足元の帯（札の一覧と区切り、下に札が残っていれば知らせる）', () => {
  /** data-testid ごとの画面上の上端・下端（jsdom はレイアウトを計算しないので差し替える） */
  const mockRects = (rects: Record<string, { top: number; bottom: number }>) =>
    jest.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (this: HTMLElement) {
      const rect = rects[this.dataset.testid ?? ''] ?? { top: 0, bottom: 0 };
      return { ...rect, left: 0, right: 0, width: 0, height: rect.bottom - rect.top, x: 0, y: rect.top, toJSON: () => ({}) };
    });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('帯の地は不透明で札の一覧と別の色、上端に線と影がある', () => {
    render(<DeckBuilder onStart={jest.fn()} />);
    const footer = screen.getByTestId('deck-footer');
    expect(appliedValueOf(footer, 'background')).toBe(DECK_FOOTER_COLORS.background);
    expect(appliedValueOf(footer, 'border-top')).toBe(`1px solid ${DECK_FOOTER_COLORS.line}`);
    expect(appliedValueOf(footer, 'box-shadow')).toBeDefined();
    // 下に貼り付いたままであること（低い画面の static と併存）は E2E で測る（appliedValueOf は media query の中の値も拾う）
  });

  it('手がかりは押せない飾りとして置き、読み上げからは外す', () => {
    render(<DeckBuilder onStart={jest.fn()} />);
    const cue = screen.getByTestId('deck-more-below');
    expect(cue).toHaveTextContent(MORE_CARDS_BELOW_TEXT);
    expect(cue).toHaveAttribute('aria-hidden', 'true');
    // 下の札の −/＋ を押す邪魔をしない
    expect(appliedValueOf(cue, 'pointer-events')).toBe('none');
  });

  it('一覧の下端が帯の上端より下に隠れていれば手がかりを出す', () => {
    mockRects({ 'deck-card-list': { top: 160, bottom: 1040 }, 'deck-footer': { top: 536, bottom: 657 } });
    render(<DeckBuilder onStart={jest.fn()} />);
    expect(appliedValueOf(screen.getByTestId('deck-more-below'), 'visibility')).toBe('visible');
  });

  it('一番下までスクロールして一覧の下端が帯より上に来たら手がかりを消す', () => {
    const rects = { 'deck-card-list': { top: 160, bottom: 1040 }, 'deck-footer': { top: 536, bottom: 657 } };
    mockRects(rects);
    render(<DeckBuilder onStart={jest.fn()} />);
    rects['deck-card-list'] = { top: -340, bottom: 524 };
    act(() => {
      fireEvent.scroll(window);
    });
    expect(appliedValueOf(screen.getByTestId('deck-more-below'), 'visibility')).toBe('hidden');
  });

  it('全部収まっていれば手がかりを出さない', () => {
    mockRects({ 'deck-card-list': { top: 160, bottom: 600 }, 'deck-footer': { top: 612, bottom: 733 } });
    render(<DeckBuilder onStart={jest.fn()} />);
    expect(appliedValueOf(screen.getByTestId('deck-more-below'), 'visibility')).toBe('hidden');
  });

  it('窓の大きさが変わったら判定し直す', () => {
    const rects = { 'deck-card-list': { top: 160, bottom: 600 }, 'deck-footer': { top: 612, bottom: 733 } };
    mockRects(rects);
    render(<DeckBuilder onStart={jest.fn()} />);
    rects['deck-footer'] = { top: 400, bottom: 521 };
    act(() => {
      fireEvent(window, new Event('resize'));
    });
    expect(appliedValueOf(screen.getByTestId('deck-more-below'), 'visibility')).toBe('visible');
  });
});

describe('この遠征で戦う3ステージ', () => {
  const rowTexts = () => screen.queryAllByTestId('route-preview-row').map((row) => row.textContent);
  const expectedRows = (seed: number) =>
    previewExpeditionStages(seed, createSeededRandom).map(
      (stage) => `層${stage.tier} ${stage.name} ${STAGE_TEMPO_LABEL[stage.tempo]}`
    );

  it('開いた時点で3ステージが出て、見出しに「シード」の語が無い', () => {
    render(<DeckBuilder onStart={jest.fn()} />);
    expect(rowTexts()).toHaveLength(3);
    expect(screen.getByTestId('route-preview')).toHaveTextContent('この遠征で戦うステージ');
    expect(screen.getByTestId('route-preview')).not.toHaveTextContent('シード');
  });

  it('開くたびに新しいシードを決める（組は偶然一致しうるので、シードそのものを比べる）', () => {
    const startWithPreset = (): number => {
      const onStart = jest.fn();
      const r = render(<DeckBuilder onStart={onStart} />);
      fireEvent.click(screen.getByRole('button', { name: /速攻型 を読み込む/ }));
      fireEvent.click(screen.getByRole('button', { name: 'この構成で始める' }));
      r.unmount();
      const [, seed] = onStart.mock.calls[0] as [string[], number];
      return seed;
    };
    expect(startWithPreset()).not.toBe(startWithPreset());
  });

  it('表示している3ステージと、始めたときの onStart のシードから引いた3ステージが一致する', () => {
    const onStart = jest.fn();
    render(<DeckBuilder onStart={onStart} />);
    fireEvent.click(screen.getByRole('button', { name: /速攻型 を読み込む/ }));
    const shown = rowTexts();
    fireEvent.click(screen.getByRole('button', { name: 'この構成で始める' }));
    const [, seed] = onStart.mock.calls[0] as [string[], number];
    expect(shown).toEqual(expectedRows(seed));
  });

  it('initialSeed の予告と、始めたときのシードが一致する', () => {
    const onStart = jest.fn();
    render(<DeckBuilder onStart={onStart} initialSeed={777} />);
    expect(rowTexts()).toEqual(expectedRows(777));
    fireEvent.click(screen.getByRole('button', { name: /速攻型 を読み込む/ }));
    fireEvent.click(screen.getByRole('button', { name: 'この構成で始める' }));
    expect(onStart.mock.calls[0]![1]).toBe(777);
  });
});
