import React from 'react';
import { render, screen, within } from '@testing-library/react';
import { withRouteCleared } from '../domain/expedition/route-record';
import { REMATCH_LEAD, ROUTE_PREVIEW_LEAD, RoutePreview, TEMPO_BADGE_COLORS, routeRecordText } from './RoutePreview';
import { previewExpeditionStages } from '../application/use-cases/preview-expedition';
import { createSeededRandom } from '../infrastructure/random/seeded-random';
import { STAGE_TEMPO_LABEL } from '../domain/expedition/stage-definition';
import { arrivalText, stageArrivalOf } from './stage-arrival';
import { STAGES } from '../domain/expedition/stage-pool';
import { appliedValueOf } from './applied-css';

const stages = previewExpeditionStages(12, createSeededRandom);

describe('RoutePreview', () => {
  it('見出しと、層・名前・型のバッジを持つ3枚のカードを出す', () => {
    render(<RoutePreview stages={stages} />);
    const root = screen.getByTestId('route-preview');
    expect(root).toHaveTextContent('この遠征で戦うステージ');
    expect(root).not.toHaveTextContent('シード');
    const rows = screen.getAllByTestId('route-preview-row');
    expect(rows).toHaveLength(3);
    stages.forEach((stage, i) => {
      expect(rows[i]).toHaveTextContent(`層${stage.tier} ${stage.name} ${STAGE_TEMPO_LABEL[stage.tempo]}`);
    });
  });

  it('絵の読み方と、何のために見るかを1行で言う', () => {
    render(<RoutePreview stages={stages} />);
    expect(screen.getByTestId('route-preview')).toHaveTextContent(ROUTE_PREVIEW_LEAD);
  });

  it('どのカードにも来方の絵があり、序盤と後半の敵の絵が台本どおりに並ぶ', () => {
    render(<RoutePreview stages={stages} />);
    const rows = screen.getAllByTestId('route-preview-row');
    stages.forEach((stage, i) => {
      const arrival = stageArrivalOf(stage.waves);
      const picture = within(rows[i]!).getByRole('img', { name: arrivalText(arrival) });
      const enemyIds = [...picture.querySelectorAll('[data-art]')].map((el) => el.getAttribute('data-art'));
      expect(enemyIds).toEqual([...arrival.earlyEnemyIds, ...arrival.lateEnemyIds]);
    });
  });

  it('片側に並ぶ敵の種類は、どのステージでも用意した幅（5種）に収まる', () => {
    STAGES.forEach((stage) => {
      const { earlyEnemyIds, lateEnemyIds } = stageArrivalOf(stage.waves);
      expect(Math.max(earlyEnemyIds.length, lateEnemyIds.length)).toBeLessThanOrEqual(5);
    });
  });

  it('型はバッジの文字と data-tempo で分かり、型ごとに色が違う', () => {
    render(<RoutePreview stages={stages} />);
    const rows = screen.getAllByTestId('route-preview-row');
    const badgeColors = new Map<string, string | undefined>();
    stages.forEach((stage, i) => {
      expect(rows[i]).toHaveAttribute('data-tempo', stage.tempo);
      const badge = within(rows[i]!).getByTestId('route-preview-badge');
      expect(badge).toHaveTextContent(STAGE_TEMPO_LABEL[stage.tempo]);
      expect(badge).toHaveAttribute('data-tempo', stage.tempo);
      badgeColors.set(stage.tempo, appliedValueOf(badge, 'background'));
    });
    expect(badgeColors.size).toBe(2);
    expect(new Set(badgeColors.values()).size).toBe(2);
  });

  it('型の文言は「序盤から速い」「後半に重い」', () => {
    expect(STAGE_TEMPO_LABEL.rush).toBe('序盤から速い');
    expect(STAGE_TEMPO_LABEL.late).toBe('後半に重い');
  });

  it('型のバッジの文字は、地に対してコントラスト 4.5:1 以上', () => {
    (Object.keys(TEMPO_BADGE_COLORS) as Array<keyof typeof TEMPO_BADGE_COLORS>).forEach((tempo) => {
      const { text, background } = TEMPO_BADGE_COLORS[tempo];
      expect(contrastRatio(text, background)).toBeGreaterThanOrEqual(4.5);
    });
  });

  it('予約する高さは固定で、はみ出しは隠す', () => {
    render(<RoutePreview stages={stages} />);
    expect(appliedValueOf(screen.getByTestId('route-preview'), 'height')).toMatch(/^\d+px$/);
    expect(appliedValueOf(screen.getByTestId('route-preview'), 'overflow')).toBe('hidden');
  });
});

describe('踏破の印と再戦の案内（Issue #460）', () => {
  it('踏破した並びの数と、この並びの最高の体力を出す', () => {
    expect(routeRecordText({}, stages)).toBe('8通り中0つ踏破。この並びは未踏破');
    const records = withRouteCleared({}, stages, 9);
    render(<RoutePreview stages={stages} records={records} />);
    expect(screen.getByTestId('route-record')).toHaveTextContent('8通り中1つ踏破。この並びは最高で砦 9 / 12');
  });

  it('再戦のときだけ、同じ敵で札の順が変わることを言う', () => {
    const { rerender } = render(<RoutePreview stages={stages} />);
    expect(screen.queryByText(REMATCH_LEAD)).not.toBeInTheDocument();
    rerender(<RoutePreview stages={stages} isRematch />);
    expect(screen.getByText(REMATCH_LEAD)).toBeInTheDocument();
  });
});

/** WCAG の相対輝度からコントラスト比を出す（#rrggbb のみ） */
function contrastRatio(a: string, b: string): number {
  const lum = (hex: string): number => {
    const [r, g, bl] = [1, 3, 5].map((i) => {
      const c = parseInt(hex.slice(i, i + 2), 16) / 255;
      return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
    });
    return 0.2126 * r! + 0.7152 * g! + 0.0722 * bl!;
  };
  const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x);
  return (hi! + 0.05) / (lo! + 0.05);
}
