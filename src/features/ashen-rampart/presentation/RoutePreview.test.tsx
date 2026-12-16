import React from 'react';
import { render, screen } from '@testing-library/react';
import { RoutePreview } from './RoutePreview';
import { previewExpeditionStages } from '../application/use-cases/preview-expedition';
import { createSeededRandom } from '../infrastructure/random/seeded-random';
import { STAGE_TEMPO_LABEL } from '../domain/expedition/stage-definition';
import { appliedValueOf } from './applied-css';

const stages = previewExpeditionStages(12, createSeededRandom);

describe('RoutePreview', () => {
  it('見出しと、層・名前・型の3行を出す', () => {
    render(<RoutePreview stages={stages} />);
    const root = screen.getByTestId('route-preview');
    expect(root).toHaveTextContent('この遠征で戦うステージ');
    const rows = screen.getAllByTestId('route-preview-row');
    expect(rows).toHaveLength(3);
    stages.forEach((stage, i) => {
      expect(rows[i]).toHaveTextContent(`層${stage.tier} ${stage.name} — ${STAGE_TEMPO_LABEL[stage.tempo]}`);
    });
  });

  it('型の文言は「序盤から速い」「後半に重い」', () => {
    expect(STAGE_TEMPO_LABEL.rush).toBe('序盤から速い');
    expect(STAGE_TEMPO_LABEL.late).toBe('後半に重い');
  });

  it('stages が undefined なら案内文を出す', () => {
    render(<RoutePreview stages={undefined} />);
    expect(screen.getByTestId('route-preview')).toHaveTextContent('シードを数字で入れると、戦うステージが出ます');
    expect(screen.queryAllByTestId('route-preview-row')).toHaveLength(0);
  });

  it('案内文でも3ステージでも、予約する高さは同じ', () => {
    const { unmount } = render(<RoutePreview stages={stages} />);
    const withStages = appliedValueOf(screen.getByTestId('route-preview'), 'height');
    unmount();
    render(<RoutePreview stages={undefined} />);
    const guide = appliedValueOf(screen.getByTestId('route-preview'), 'height');
    expect(withStages).toBe('80px');
    expect(guide).toBe(withStages);
  });
});
