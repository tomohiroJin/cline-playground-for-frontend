import React from 'react';
import { render, screen } from '@testing-library/react';
import { ExpeditionBar } from './ExpeditionBar';
import { STAGE_TEMPO_LABEL } from '../domain/expedition/stage-definition';
import { PRESET_DECKS } from '../domain/cards/card-pool';
import { chooseAcquisition, completeStage, presentOffer } from '../domain/expedition/expedition-state';
import { startExpedition } from '../application/use-cases/start-expedition';
import { createSeededRandom } from '../infrastructure/random/seeded-random';

const start = () => startExpedition([...PRESET_DECKS.swift!.cards], 42, createSeededRandom);

describe('ExpeditionBar', () => {
  it('層・ステージ名・強化した回数を出す', () => {
    const exp = start();
    render(<ExpeditionBar expedition={exp} />);

    const bar = screen.getByRole('status', { name: '遠征の進み具合' });
    expect(bar).toHaveTextContent('層 1 / 3');
    expect(bar).toHaveTextContent(exp.stages[0]!.name);
    expect(bar).toHaveTextContent('強化 0');
  });

  it('いまのステージの型を括弧で添える（序盤から速い／後半に重い）', () => {
    const exp = start();
    const bar = () => screen.getByRole('status', { name: '遠征の進み具合' });
    const { rerender } = render(<ExpeditionBar expedition={exp} />);
    expect(bar()).toHaveTextContent(`${exp.stages[0]!.name}（${STAGE_TEMPO_LABEL[exp.stages[0]!.tempo]}）`);
    for (const tempo of ['rush', 'late'] as const) {
      const forced = { ...exp, stages: [{ ...exp.stages[0]!, tempo }, ...exp.stages.slice(1)] };
      rerender(<ExpeditionBar expedition={forced} />);
      expect(bar()).toHaveTextContent(tempo === 'rush' ? '（序盤から速い）' : '（後半に重い）');
    }
  });

  it('予告を渡したときは型を出さない（獲得の画面。帯の幅を増やさない）', () => {
    render(<ExpeditionBar expedition={start()} preview="次: 石切場" />);
    expect(screen.getByRole('status', { name: '遠征の進み具合' })).not.toHaveTextContent('（');
  });

  it('強化した後は次の層と強化の回数が増える', () => {
    const offered = presentOffer(completeStage(start(), { won: true, lifeLeft: 10 }), ['arrow-tower']);
    const exp = chooseAcquisition(offered, 'arrow-tower');
    render(<ExpeditionBar expedition={exp} />);

    expect(screen.getByRole('status', { name: '遠征の進み具合' })).toHaveTextContent('層 2 / 3');
    expect(screen.getByRole('status', { name: '遠征の進み具合' })).toHaveTextContent('強化 1');
  });
});
