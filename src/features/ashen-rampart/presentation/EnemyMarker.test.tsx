/**
 * 敵マーカーの描画テスト（見た目の作り直しの計画 Task 4）
 *
 * 敵は色の形から敵ごとの絵に置き換えた。読み上げ（role="img"・aria-label）と
 * ×N のバッジ・外周の暗い縁取りは変えない。見た目は実際に適用された CSS で確かめる。
 */
import React from 'react';
import { render, screen } from '@testing-library/react';
import { EnemyMarker } from './EnemyMarker';
import { TEXT_OUTLINE_SHADOW } from './text-outline';
import type { EnemyStack } from './enemy-stack';
import { ENEMY_IDS, getEnemySpec } from '../domain/combat/enemies';
import { getEnemyVisual } from './enemy-visual';
import { appliedLengthOf, appliedValueOf } from './applied-css';
import { COLORS } from './theme';

const COLUMNS = 9;
const ROWS = 7;

const stackOf = (enemyId: string, count = 1): EnemyStack => ({
  id: 1,
  enemyId,
  count,
  hp: 10,
  maxHp: 20,
  pos: { x: 2, y: 3 },
});

describe('EnemyMarker', () => {
  it.each(ENEMY_IDS.map((id) => [id]))('%s は role="img" の中にその敵の絵を1つ描く', (enemyId) => {
    render(<EnemyMarker stack={stackOf(enemyId)} columns={COLUMNS} rows={ROWS} />);
    const marker = screen.getByRole('img', { name: getEnemySpec(enemyId).name });
    expect(marker.querySelectorAll(`svg[data-art="${enemyId}"]`)).toHaveLength(1);
    expect(marker.querySelectorAll('svg[data-art]')).toHaveLength(1);
  });

  it('束ねた敵は「名前 N体」と読み上げ、×N のバッジを出す', () => {
    render(<EnemyMarker stack={stackOf('swarm', 3)} columns={COLUMNS} rows={ROWS} />);
    const marker = screen.getByRole('img', { name: '群れ 3体' });
    expect(marker).toHaveTextContent('×3');
  });

  it('×N のバッジは縁取り文字（地の箱を持たず、盤面の上で白に黒縁。設計書 §10）', () => {
    render(<EnemyMarker stack={stackOf('swarm', 3)} columns={COLUMNS} rows={ROWS} />);
    const badge = screen.getByText('×3');
    // stylis はカンマの後の空白を消すので、空白を除いて比べる
    expect(appliedValueOf(badge, 'text-shadow')?.replace(/\s+/g, '')).toBe(TEXT_OUTLINE_SHADOW.replace(/\s+/g, ''));
  });

  it('飛ぶ敵（鴉）だけが data-flying="true" で、浮かせた絵の下に影を置く', () => {
    ENEMY_IDS.forEach((enemyId) => {
      const { unmount } = render(<EnemyMarker stack={stackOf(enemyId)} columns={COLUMNS} rows={ROWS} />);
      const marker = screen.getByRole('img');
      const flying = getEnemySpec(enemyId).flying;
      expect(marker.getAttribute('data-flying')).toBe(flying ? 'true' : null);
      expect(marker.querySelectorAll('[data-mark="flying-shadow"]')).toHaveLength(flying ? 1 : 0);
      unmount();
    });
    render(<EnemyMarker stack={stackOf('raven')} columns={COLUMNS} rows={ROWS} />);
    const art = screen.getByRole('img').querySelector('svg[data-art="raven"]')!;
    expect(appliedValueOf(art.parentElement!, 'transform')).toBe('translateY(-0.8cqw)');
  });

  it('外周の暗い縁取り（drop-shadow・COLORS.dominant）が残っている', () => {
    render(<EnemyMarker stack={stackOf('brute')} columns={COLUMNS} rows={ROWS} />);
    const filter = appliedValueOf(screen.getByRole('img'), 'filter');
    expect(filter).toContain('drop-shadow');
    expect(filter).toContain(COLORS.dominant);
  });

  it('絵の大きさは sizePct の 1.4 倍、ただしマスの幅の 90% を超えない', () => {
    const cellLimit = (100 / COLUMNS) * 0.9;
    ENEMY_IDS.forEach((enemyId) => {
      const { unmount } = render(<EnemyMarker stack={stackOf(enemyId)} columns={COLUMNS} rows={ROWS} />);
      const art = screen.getByRole('img').querySelector('svg[data-art]')!;
      const figure = art.parentElement!.parentElement!;
      const expected = Math.min(getEnemyVisual(enemyId).sizePct * 1.4, cellLimit);
      expect(appliedLengthOf(figure, 'width')).toBeCloseTo(expected, 3);
      expect(appliedLengthOf(figure, 'height')).toBeCloseTo(expected, 3);
      unmount();
    });
  });
});
