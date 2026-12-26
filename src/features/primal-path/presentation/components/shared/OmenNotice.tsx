/**
 * 予兆の表示
 * 最終ボスが恐れるタグと、備えの数を知らせる。予兆の無いランでは何も出さない
 */
import React from 'react';
import type { RunState } from '../../../domain/types/game-state';
import { omenRageStep, omenStatus } from '../../../domain/battle/omen-service';
import { SYNERGY_TAG_INFO } from '../../../domain/constants/evolution';

interface Props {
  run: RunState;
}

export const OmenNotice: React.FC<Props> = ({ run }) => {
  const omen = omenStatus(run);
  if (!omen) return null;
  const info = SYNERGY_TAG_INFO[omen.tag];
  const ready = omen.short === 0;
  const color = ready ? '#50e090' : '#f0a060';
  return (
    <div role="note" aria-label="予兆" style={{
      fontSize: 11, color, background: color + '12', border: `1px solid ${color}50`,
      padding: '2px 8px', borderRadius: 6, margin: '2px 0 4px', textAlign: 'center', lineHeight: 1.5,
    }}>
      🌑 予兆: 最終ボスは<span style={{ color: info.cl }}>{info.ic}{info.nm}</span>の進化を恐れる {omen.count}/{omen.need}枚
      <br />
      {ready
        ? '備えは十分。最終ボスは怒らない'
        : `怒り: 被ダメージが毎ターン最大HPの${Math.round(omenRageStep(run) * 100)}%ずつ増える`}
    </div>
  );
};
