/**
 * 次に戦う敵の予告（進化を選ぶときの手がかり）
 */
import React from 'react';
import type { RunState } from '../../../domain/types/game-state';
import { TRAITS } from '../../../domain/constants/battle';
import { foeAt } from '../../../domain/battle/enemy-traits';

export const NextFoe: React.FC<{ run: RunState }> = ({ run }) => {
  const { src, boss, elite } = foeAt(run, run.cW + 1);
  const trait = src.trait && TRAITS[src.trait];
  return (
    <div style={{ fontSize: 11, color: '#c0a080', textAlign: 'center', marginBottom: 3, lineHeight: 1.5 }}>
      次の敵: <span style={{ color: '#f07060' }}>{boss && '👑'}{elite && '⭐精鋭 '}{src.n}</span>
      {trait && <> {trait.ic}{trait.nm}<div style={{ color: '#988070' }}>{trait.desc}</div></>}
    </div>
  );
};
