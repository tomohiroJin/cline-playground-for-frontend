/**
 * 選んだ後の値の表示（「HP 33→13」のように、変わるものだけを並べる）
 */
import React from 'react';
import type { RunState } from '../../../domain/types/game-state';
import { effATK } from '../../../domain/battle/combat-calculator';

/** 表示する値（表示順） */
const STATS: readonly { label: string; read: (r: RunState) => number }[] = [
  { label: 'HP', read: r => r.hp },
  { label: '最大HP', read: r => r.mhp },
  { label: 'ATK', read: effATK },
  { label: 'DEF', read: r => r.def },
  { label: '🦴', read: r => r.bE },
];

export interface StatChangesProps {
  before: RunState;
  after: RunState;
  /** HP が変わらなくても出す（満タンでの回復など） */
  showHp?: boolean;
}

export const StatChanges: React.FC<StatChangesProps> = ({ before, after, showHp }) => {
  const rows = STATS
    .map(({ label, read }) => ({ label, from: read(before), to: read(after) }))
    .filter(({ label, from, to }) => from !== to || (showHp && label === 'HP'));
  if (rows.length === 0) return null;
  return (
    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0 12px', marginTop: 3, fontSize: 13 }}>
      {rows.map(({ label, from, to }) => (
        <span key={label} style={{ color: to > from ? '#50e090' : to < from ? '#ff7070' : '#a09878' }}>
          {label} {from}→{to}
        </span>
      ))}
    </div>
  );
};
