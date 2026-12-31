/**
 * 各層の前の「地図と初手を見る時間」（Issue #460）
 *
 * 「開始」を押すまで時間・マナ・ドローが進まず、置くこともできない。
 */
import React from 'react';
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { StageView } from './StageView';
import { TICK_INTERVAL_MS } from './use-ashen-rampart-game';
import { createCombatState } from '../domain/combat/combat-state';
import { STAGES } from '../domain/expedition/stage-pool';
import { nextWavePreview } from './wave-preview';

const ravenValley = STAGES.find((stage) => stage.id === 'raven-valley')!;
const narrows = STAGES.find((stage) => stage.id === 'narrows')!;
const HAND = ['ballista', 'mud-time', 'siege-bow'];

const renderPreparing = (options: { stage?: typeof ravenValley; isFirstVisit?: boolean } = {}) => {
  const stage = options.stage ?? ravenValley;
  const handlers = { onBegin: jest.fn(), onQuit: jest.fn(), onSettled: jest.fn() };
  render(
    <StageView
      cards={HAND}
      seed={1}
      map={stage.map}
      initialState={createCombatState({ drawPile: ['ballista', 'reactor'], hand: HAND, graveyard: [] }, stage.waves)}
      expeditionId="exp-test"
      stageIndex={1}
      isFinalStage={false}
      isFirstVisit={options.isFirstVisit}
      {...handlers}
    />
  );
  return handlers;
};

const advance = (ticks: number): void => {
  act(() => {
    jest.advanceTimersByTime(TICK_INTERVAL_MS * ticks);
  });
};
const startButton = () => screen.queryByRole('button', { name: '開始' });
const begin = (): void => {
  fireEvent.click(startButton()!);
};
const handNames = (): string[] =>
  within(screen.getByRole('group', { name: '手札' }))
    .getAllByRole('button', { name: /コスト/ })
    .map((el) => el.getAttribute('aria-label') ?? '');
const cardButton = (name: RegExp) => screen.getByRole('button', { name });
const resourceText = () => screen.getByText(/^マナ \d+$/).textContent;

describe('各層の前の、地図と初手を見る時間', () => {
  let scrollToSpy: jest.SpyInstance;
  beforeEach(() => {
    jest.useFakeTimers();
    localStorage.clear();
    scrollToSpy = jest.spyOn(window, 'scrollTo').mockImplementation(() => undefined);
  });
  afterEach(() => {
    scrollToSpy.mockRestore();
    jest.useRealTimers();
  });

  it('「開始」を押すまで、秒読み・マナ・ドローが進まない。押すと秒読みが始まり、ドローも進む', () => {
    const { onBegin } = renderPreparing();
    const hand = handNames();
    const mana = resourceText();

    advance(600);
    expect(handNames()).toEqual(hand);
    expect(resourceText()).toBe(mana);
    expect(screen.queryByText('いまのうちに置けます')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: '一時停止' })).not.toBeInTheDocument();

    begin();
    expect(onBegin).toHaveBeenCalledTimes(1);
    expect(startButton()).toBeNull();
    expect(screen.getByText('いまのうちに置けます')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '一時停止' })).toBeInTheDocument();
    advance(41);
    expect(handNames()).toHaveLength(hand.length + 1);
  });

  it('スペースキーでも始められ、始めた後は一時停止になる', () => {
    renderPreparing();
    fireEvent.keyDown(window, { code: 'Space' });
    expect(startButton()).toBeNull();
    fireEvent.keyDown(window, { code: 'Space' });
    expect(screen.getByRole('button', { name: '再開' })).toBeInTheDocument();
  });

  it('止まっている間に札を押すと説明は出るが、置くことも捨てることもできない', () => {
    renderPreparing();
    const hand = handNames();
    fireEvent.click(cardButton(/弩砲 コスト/));
    expect(screen.getByTestId('card-info-panel')).toHaveTextContent('弩砲');
    expect(screen.queryAllByRole('button', { name: /ここに置ける/ })).toHaveLength(0);
    fireEvent.click(screen.getByTestId('cell-0-0'));
    fireEvent.click(screen.getByRole('button', { name: '弩砲を捨てる' }));

    fireEvent.click(cardButton(/弩砲 コスト/)); // 選択を外してから始める
    begin();
    advance(1);
    expect(screen.queryByTestId('unit-plate-0-0')).not.toBeInTheDocument();
    expect(handNames()).toEqual(hand);
  });

  it('置く札を選んだまま始めると、すぐ置ける', () => {
    renderPreparing();
    fireEvent.click(cardButton(/弩砲 コスト/));
    begin();
    fireEvent.click(screen.getByTestId('cell-0-0'));
    advance(1);
    expect(screen.getByTestId('unit-plate-0-0')).toBeInTheDocument();
  });

  it('その場で効く札・マナの足りない札も説明を読めるが、始めたときに選択は外れ、使われない', () => {
    [/時泥 コスト/, /攻城弩 コスト/].forEach((name) => {
      const hand = HAND.length;
      renderPreparing();
      fireEvent.click(cardButton(name));
      expect(screen.getByTestId('card-info-panel')).toBeInTheDocument();
      begin();
      advance(1);
      expect(handNames()).toHaveLength(hand);
      expect(screen.queryByTestId('card-info-panel')).not.toBeInTheDocument();
      cleanup();
    });
  });

  it('地図の上に、道ごとの入口の名前と最初の波、2種類の地形の働きを出す。始めると消える', () => {
    renderPreparing();
    const labels = screen.getAllByTestId('prepare-label').map((el) => el.textContent);
    expect(labels).toEqual(['北 俊足3', '南 鴉2', '高台 攻撃1.3倍', 'ぬかるみ 敵が遅い']);
    // 入口の文言は、予告の行と同じ台本から作る
    expect(screen.getByTestId('info-preview')).toHaveTextContent(
      nextWavePreview({ waves: ravenValley.waves, tick: -1 }, ravenValley.map.laneNames)
    );
    begin();
    expect(screen.queryAllByTestId('prepare-label')).toHaveLength(0);
  });

  it('無い地形の説明は出さない', () => {
    renderPreparing({ stage: narrows });
    const labels = screen.getAllByTestId('prepare-label').map((el) => el.textContent);
    expect(labels).toEqual(['西 雑兵2', '高台 攻撃1.3倍']);
  });

  it('初めての人には目的と置き方を、2回目からは見る所だけを出す', () => {
    renderPreparing({ isFirstVisit: true });
    expect(screen.getByTestId('prepare-guide')).toHaveTextContent('0 で敗北');
    expect(screen.getByTestId('prepare-guide')).toHaveTextContent('道に置くと足止め');
    cleanup();
    renderPreparing();
    expect(screen.getByTestId('prepare-guide')).not.toHaveTextContent('敗北');
  });

  it('「説明」で詳しい説明を開け、開いている間は時間が進まず、閉じると元の画面に戻る', () => {
    renderPreparing();
    fireEvent.click(screen.getByRole('button', { name: '説明' }));
    expect(screen.getByTestId('ashen-rampart-start-overlay')).toBeInTheDocument();
    expect(screen.getByTestId('ashen-rampart-layout').closest('[inert]')).not.toBeNull();
    // 説明の裏で始まってしまわない
    fireEvent.keyDown(window, { code: 'Space' });
    fireEvent.click(screen.getByRole('button', { name: '閉じる' }));
    expect(startButton()).toBeInTheDocument();
    expect(screen.getByTestId('ashen-rampart-layout').closest('[inert]')).toBeNull();
  });

  it('始める前にも遠征をやめられる（確認をはさむ）', () => {
    const { onQuit } = renderPreparing();
    fireEvent.click(screen.getByRole('button', { name: 'やめる' }));
    fireEvent.keyDown(window, { code: 'Space' });
    const dialog = screen.getByRole('alertdialog', { name: '遠征をやめる確認' });
    fireEvent.click(within(dialog).getByRole('button', { name: '遠征をやめる' }));
    expect(onQuit).toHaveBeenCalledTimes(1);
  });
});
