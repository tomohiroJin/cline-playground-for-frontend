import type { CSSProperties } from 'react';
import type { Player } from '../domain/models/player';

/** ビネット視覚効果をプレイヤーのHPから計算 */
export const computeVignette = (player: Player | null): CSSProperties => {
  if (!player) return {};
  const hr = player.hp / player.maxHp, mr = player.mn / player.maxMn;
  const spread = hr < 0.5 ? Math.round((1 - hr) * 200) : 0;
  return {
    boxShadow: spread > 0 ? `inset 0 0 ${spread}px ${Math.round(spread * 0.4)}px rgba(${hr < 0.25 ? "180,0,0" : "60,0,0"},${(0.6 - hr).toFixed(2)})` : "none",
    filter: mr < 0.3 ? `blur(${Math.round((0.3 - mr) * 3)}px) saturate(${(mr * 3).toFixed(1)})` : "none",
  };
};
