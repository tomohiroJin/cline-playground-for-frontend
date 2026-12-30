/**
 * HPバーコンポーネント
 * プレイヤー/敵のHP表示用
 */
import React from 'react';

export interface HpBarProps {
  value: number;
  max: number;
  variant: 'hp' | 'eh' | 'armor';
  /** 数値の前に付ける見出し */
  label?: string;
  showPct?: boolean;
  low?: boolean;
}

const BAR_BG: Readonly<Record<HpBarProps['variant'], string>> = {
  hp: 'linear-gradient(180deg,#5e5,#2a2)',
  eh: 'linear-gradient(180deg,#e55,#a22)',
  armor: 'linear-gradient(180deg,#6f8fb0,#3d5878)',
};

export const HpBar: React.FC<HpBarProps> = ({ value, max, variant, label, showPct, low }) => {
  const pct = Math.max(0, (value / max) * 100);
  return (
    <div style={{ background: '#16161e', height: 14, width: '100%', border: '1px solid #2a2a3a', position: 'relative', borderRadius: 2, overflow: 'hidden', margin: '2px 0' }}>
      <div style={{
        height: '100%', transition: 'width .3s', width: `${pct}%`, background: low ? BAR_BG.eh : BAR_BG[variant],
        ...(low ? { animation: 'barPulse .8s infinite' } : {}),
      }} />
      <div style={{ position: 'absolute', top: 0, left: 0, width: '100%', textAlign: variant === 'armor' ? 'left' : 'center', textIndent: variant === 'armor' ? 6 : 0, fontSize: 12, lineHeight: '14px', color: '#fff', textShadow: '0 1px 2px #000' }}>
        {label ? `${label} ` : ''}{Math.max(0, value)}/{max}{showPct ? ` (${Math.round(pct)}%)` : ''}
      </div>
    </div>
  );
};
