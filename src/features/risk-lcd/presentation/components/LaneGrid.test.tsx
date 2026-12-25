import React from 'react';
import { render } from '@testing-library/react';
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
        getLaneInfo={() => ({ mult: 1, shelter: false, forecast: '' })}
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
