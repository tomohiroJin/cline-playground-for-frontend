import React from 'react';
import { render, screen } from '@testing-library/react';
import LaneGrid from './LaneGrid';
import { createSegTexts, createSegments } from '../hooks/segment-helpers';
import type { SegState } from '../hooks/use-game-engine';
import type { GameState } from '../../domain/types';

describe('危険強調', () => {
  const html = (state: SegState, danger: boolean) => {
    const segments = createSegments([]);
    segments[0][2] = state;
    const { container, unmount } = render(
      <LaneGrid
        game={{ lane: 1, alive: true, artFrame: 0 } as GameState}
        segments={segments}
        segTexts={createSegTexts([])}
        laneArt={['ghost', 'idle', 'ghost']}
        beatMs={null}
        paused={false}
        aids={{ danger, timing: false }}
        shaking={false}
        flash={false}
        popText={null}
        getLaneInfo={() => ({ mult: 1, shelter: false, forecast: 8 })}
      />,
    );
    const result = container.innerHTML;
    unmount();
    return result;
  };

  it.each<SegState>(['warn', 'danger', 'impact'])('障害の予告（%s）が出たレーンを強調する', (state) => {
    expect(html(state, true)).not.toBe(html(state, false));
  });

  it.each<SegState>(['fake', 'fakeTrail', 'fakeSafe', 'safe', 'shieldWarn'])('%s のレーンは強調しない', (state) => {
    expect(html(state, true)).toBe(html(state, false));
  });
});

describe('予告の長さの表示', () => {
  it('見出しに段数を出し、光り始める行にだけ目印を置く', () => {
    const forecasts = [8, 4, 1];
    const { container } = render(
      <LaneGrid
        game={{ lane: 1, alive: true, artFrame: 0 } as GameState}
        segments={createSegments([])}
        segTexts={createSegTexts([])}
        laneArt={['ghost', 'idle', 'ghost']}
        beatMs={null}
        paused={false}
        aids={{ danger: false, timing: false }}
        shaking={false}
        flash={false}
        popText={null}
        getLaneInfo={lane => ({ mult: 1, shelter: false, forecast: forecasts[lane] })}
      />,
    );

    forecasts.forEach(steps => expect(screen.getByText(`予告${steps}`)).toBeInTheDocument());
    const marks = [...container.querySelectorAll('[data-forecast-start]')];
    expect(marks.map(mark => [...(mark.parentElement?.children ?? [])].indexOf(mark))).toEqual([0, 4, 7]);
  });
});
