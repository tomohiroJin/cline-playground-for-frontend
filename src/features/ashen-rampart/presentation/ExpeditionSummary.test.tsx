import React from 'react';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import {
  ExpeditionSummary,
  NEW_ROUTE_LABEL,
  NEXT_ARRIVAL_NOTE,
  REMATCH_LABEL,
  expeditionHeadline,
} from './ExpeditionSummary';
import { routeKeyOf, type RouteRecords } from '../domain/expedition/route-record';
import { arrivalReviewText } from './stage-arrival';
import { PRESET_DECKS, getCardDefinition } from '../domain/cards/card-pool';
import {
  chooseAcquisition,
  completeStage,
  presentOffer,
  type ExpeditionState,
} from '../domain/expedition/expedition-state';
import { startExpedition } from '../application/use-cases/start-expedition';
import { createSeededRandom } from '../infrastructure/random/seeded-random';

const WIN = { won: true, lifeLeft: 10 };
const start = () => startExpedition([...PRESET_DECKS.swift!.cards], 42, createSeededRandom);
const winAndAcquire = (exp: ExpeditionState): ExpeditionState =>
  chooseAcquisition(presentOffer(completeStage(exp, WIN), ['arrow-tower']), 'arrow-tower');

/** 層2 で敗れた遠征（強化1回） */
const failedAtTier2 = (): ExpeditionState =>
  completeStage(winAndAcquire(start()), { won: false, lifeLeft: 0 });

const cleared = (): ExpeditionState => completeStage(winAndAcquire(winAndAcquire(start())), WIN);

const renderSummary = (expedition: ExpeditionState, routeRecords?: RouteRecords) => {
  const handlers = {
    onRematch: jest.fn(),
    onRebuild: jest.fn(),
    onShowBriefing: jest.fn(),
  };
  render(<ExpeditionSummary expedition={expedition} routeRecords={routeRecords} {...handlers} />);
  return handlers;
};

describe('expeditionHeadline', () => {
  it('踏破と、敗れた層を言い分ける', () => {
    expect(expeditionHeadline(cleared())).toBe('遠征を踏破した');
    expect(expeditionHeadline(failedAtTier2())).toBe('遠征は層2 で潰えた');
  });
});

describe('ExpeditionSummary', () => {
  it('描画した直後に勝敗の見出し・強化した札・操作ボタンが出る（敗北）', () => {
    renderSummary(failedAtTier2());

    expect(screen.getByRole('heading', { name: '遠征は層2 で潰えた' })).toBeInTheDocument();
    expect(screen.getByText(/強化した札/)).toHaveTextContent(getCardDefinition('arrow-tower').name);
    [REMATCH_LABEL, NEW_ROUTE_LABEL, '説明をもう一度見る'].forEach((name) =>
      expect(screen.getByRole('button', { name })).toBeInTheDocument()
    );
  });

  it('踏破した遠征も、すぐ「遠征を踏破した」が出る', () => {
    renderSummary(cleared());
    expect(screen.getByRole('heading', { name: '遠征を踏破した' })).toBeInTheDocument();
  });

  it('メモ欄・記録ボタン・ログのコピー・「遠征が終わった」は出ない', () => {
    renderSummary(failedAtTier2());

    expect(screen.queryByRole('textbox')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: '記録する' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /記録をコピー/ })).not.toBeInTheDocument();
    expect(screen.queryByText(/遠征が終わった/)).not.toBeInTheDocument();
    expect(screen.queryByText(/振り返り/)).not.toBeInTheDocument();
  });

  it('各ボタンがそれぞれのコールバックへ届く', () => {
    const handlers = renderSummary(cleared());

    fireEvent.click(screen.getByRole('button', { name: REMATCH_LABEL }));
    expect(handlers.onRematch).toHaveBeenCalledTimes(1);
    expect(handlers.onRebuild).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: NEW_ROUTE_LABEL }));
    fireEvent.click(screen.getByRole('button', { name: '説明をもう一度見る' }));

    expect(handlers.onRebuild).toHaveBeenCalledTimes(1);
    expect(handlers.onShowBriefing).toHaveBeenCalledTimes(1);
  });

  it('操作はスクロールする本文の外の固定の帯に並ぶ（設計書 §5）', () => {
    renderSummary(failedAtTier2());
    const actions = screen.getByTestId('summary-actions');
    const body = screen.getByTestId('summary-body');
    expect(body.contains(actions)).toBe(false);
    [REMATCH_LABEL, NEW_ROUTE_LABEL, '説明をもう一度見る'].forEach((name) => {
      expect(within(actions).getByRole('button', { name })).toBeInTheDocument();
    });
    expect(body).toHaveAttribute('data-scroll-allowed', 'true');
  });

  it('遠征の道のりを層ごとに出し、倒した敵の数を出す（Issue #219 候補4）', () => {
    const exp = completeStage(
      chooseAcquisition(
        presentOffer(completeStage(start(), { won: true, lifeLeft: 9, enemiesDefeated: 20 }), ['arrow-tower']),
        'arrow-tower'
      ),
      { won: false, lifeLeft: 0, enemiesDefeated: 7 }
    );
    renderSummary(exp);

    const rows = within(screen.getByRole('list', { name: '遠征の道のり' })).getAllByRole('listitem');
    expect(rows.map((row) => row.textContent)).toEqual([
      `層1 ${exp.stages[0]!.name}: 守り切った（砦 9 / 12）`,
      `層2 ${exp.stages[1]!.name}: 潰えた`,
      `層3 ${exp.stages[2]!.name}: 届かず`,
    ]);
    expect(screen.getByText('倒した敵: 27体')).toBeInTheDocument();
    // 振り返りはスクロールする本文の中（操作の帯を画面の外へ押し出さない）
    expect(screen.getByTestId('summary-body')).toContainElement(screen.getByRole('list', { name: '遠征の道のり' }));
  });

  it('倒した数の分からない決着があれば、倒した敵の行は出さない', () => {
    renderSummary(failedAtTier2());
    expect(screen.queryByText(/倒した敵/)).not.toBeInTheDocument();
  });

  it('戦った面の来方を予告と同じカードで出し、潰えた面の来方を文で言う（Issue #244）', () => {
    const exp = failedAtTier2();
    renderSummary(exp);

    const review = screen.getByTestId('arrival-review');
    const cards = within(review).getAllByTestId('route-preview-row');
    // 届かなかった層3 は出さない
    expect(cards.map((card) => card.textContent)).toEqual([
      expect.stringContaining(exp.stages[0]!.name),
      expect.stringContaining(exp.stages[1]!.name),
    ]);
    expect(review).toHaveTextContent(arrivalReviewText(exp.stages[1]!));
    expect(review).toHaveTextContent(NEXT_ARRIVAL_NOTE);
    expect(screen.getByTestId('summary-body')).toContainElement(review);
  });

  it('踏破したら3面とも出し、潰えた面の文は出さない', () => {
    const exp = cleared();
    renderSummary(exp);

    const review = screen.getByTestId('arrival-review');
    expect(within(review).getAllByTestId('route-preview-row')).toHaveLength(3);
    exp.stages.forEach((stage) => expect(review).not.toHaveTextContent(arrivalReviewText(stage)));
  });

  it('敗れたときは「同じ敵に組み直して挑む」を、踏破したときは「新しい敵に挑む」を先頭の主な操作にする（Issue #460）', () => {
    const labels = () => within(screen.getByTestId('summary-actions')).getAllByRole('button').map((el) => el.textContent);
    const primary = () => screen.getByTestId('summary-actions').querySelectorAll('[data-primary="true"]');
    const { unmount } = render(
      <ExpeditionSummary expedition={failedAtTier2()} onRematch={jest.fn()} onRebuild={jest.fn()} onShowBriefing={jest.fn()} />
    );
    expect(labels()).toEqual([REMATCH_LABEL, NEW_ROUTE_LABEL, '説明をもう一度見る']);
    expect([...primary()].map((el) => el.textContent)).toEqual([REMATCH_LABEL]);
    unmount();

    renderSummary(cleared());
    expect(labels()).toEqual([NEW_ROUTE_LABEL, REMATCH_LABEL, '説明をもう一度見る']);
    expect([...primary()].map((el) => el.textContent)).toEqual([NEW_ROUTE_LABEL]);
  });

  it('踏破したら、並びに付いた印を出す。敗れたときは出さない（Issue #460）', () => {
    const exp = cleared();
    renderSummary(exp, { [routeKeyOf(exp.stages)]: 10 });
    expect(screen.getByTestId('route-record')).toHaveTextContent('8通り中1つ踏破。この並びは最高で砦 10 / 12');
    cleanup();
    renderSummary(failedAtTier2(), { [routeKeyOf(exp.stages)]: 10 });
    expect(screen.queryByTestId('route-record')).not.toBeInTheDocument();
  });

  it('砦に通した敵を、層ごとの内訳と合計で出す（Issue #460）', () => {
    const leaks = [{ laneIndex: 0, enemyId: 'swarm', count: 7 }];
    const exp = completeStage(start(), { won: false, lifeLeft: 0, leaks });
    renderSummary(exp);
    const rows = within(screen.getByRole('list', { name: '遠征の道のり' })).getAllByRole('listitem');
    expect(rows[0]).toHaveTextContent(`通した敵: ${exp.stages[0]!.map.laneNames[0]} 群れ7`);
    expect(screen.getByText('通した敵の合計: 7体')).toBeInTheDocument();
  });
});
