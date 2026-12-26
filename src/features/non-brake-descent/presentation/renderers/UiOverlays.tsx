import React from 'react';
import { getCourseSection } from '../../domain/course-sections';
import { speedDomain } from '../../domain/services/speed-service';
import {
  EffectState,
  Player,
  TouchKeys,
} from '../../domain/types';

// コンボ表示コンポーネント
const ComboDisplay: React.FC<{ combo: number; timer: number }> = ({ combo, timer }) =>
  combo <= 1 || timer <= 0 ? (
    <></>
  ) : (
    <div
      style={{
        position: 'absolute',
        top: 70,
        left: '50%',
        transform: `translateX(-50%) scale(${1 + Math.sin(timer * 0.2) * 0.1})`,
        color: ['#fff', '#ffcc00', '#ff8800', '#ff4400', '#ff00ff'][Math.min(combo - 1, 4)],
        fontSize: 20,
        fontWeight: 'bold',
        textShadow: '0 0 10px currentColor',
      }}
    >
      {combo}x COMBO!
    </div>
  );

// ステージインジケーターコンポーネント
const StageIndicator: React.FC<{ rampIndex: number; total: number }> = ({ rampIndex, total }) => {
  const section = getCourseSection(rampIndex, total);
  return (
    <div
      style={{
        position: 'absolute',
        top: 58,
        left: 10,
        color: section.color,
        fontSize: 10,
        fontWeight: 'bold',
        opacity: 0.8,
      }}
    >
      {section.name}
    </div>
  );
};

/** 速度帯の名前（遊び方の表記とそろえる） */
const SPEED_RANK_NAMES = ['LOW', 'MID', 'HIGH'] as const;

// スピードメーターコンポーネント
const SpeedMeter: React.FC<{ speed: number }> = ({ speed }) => {
  const col = speedDomain.getColor(speed);
  const pct = speedDomain.getNormalized(speed) * 100;
  return (
    <div style={{ position: 'absolute', top: 10, right: 10, display: 'flex', alignItems: 'center', gap: 6 }}>
      <span style={{ color: '#aaa', fontSize: 10 }}>SPEED</span>
      <span style={{ color: col, fontSize: 11, fontWeight: 'bold' }}>
        {SPEED_RANK_NAMES[speedDomain.getRank(speed)]} {speed.toFixed(1)}
      </span>
      <div style={{ width: 60, height: 8, background: '#222', borderRadius: 4, overflow: 'hidden' }}>
        <div
          style={{
            width: `${pct}%`,
            height: '100%',
            background: `linear-gradient(90deg, #00aa44, ${col})`,
            transition: 'all 0.1s',
          }}
        />
      </div>
    </div>
  );
};

// プログレスバーコンポーネント
const ProgressBar: React.FC<{ current: number; total: number }> = ({ current, total }) => (
  <div
    style={{
      position: 'absolute',
      bottom: 12,
      left: 10,
      width: 90,
      height: 6,
      background: '#222',
      borderRadius: 3,
    }}
  >
    <div
      style={{
        width: `${(current / total) * 100}%`,
        height: '100%',
        background: 'linear-gradient(90deg, #00ddff, #44ffaa)',
        borderRadius: 3,
      }}
    />
  </div>
);

// UIオーバーレイコンポーネント
export const UIOverlay: React.FC<{
  score: number;
  speed: number;
  player: Player;
  effect: EffectState;
  total: number;
  speedBonus: number;
  combo: number;
  comboTimer: number;
  nearMissCount: number;
}> = ({ score, speed, player, effect, total, speedBonus, combo, comboTimer, nearMissCount }) => (
  <>
    <div style={{ position: 'absolute', top: 10, left: 10, color: '#fff', fontSize: 15, fontWeight: 'bold', textShadow: '0 0 8px #000' }}>
      SCORE: {score}
    </div>
    {speedBonus > 0 ? (
      <div style={{ position: 'absolute', top: 28, left: 10, color: '#ffaa00', fontSize: 11 }}>
        SPEED BONUS: +{speedBonus}
      </div>
    ) : undefined}
    {nearMissCount > 0 ? (
      <div style={{ position: 'absolute', top: 42, left: 10, color: '#44ffaa', fontSize: 10 }}>
        NEAR MISS: x{nearMissCount}
      </div>
    ) : undefined}
    <ComboDisplay combo={combo} timer={comboTimer} />
    <StageIndicator rampIndex={player.ramp} total={total} />
    <SpeedMeter speed={speed} />
    <div style={{ position: 'absolute', top: 32, right: 10, color: '#888', fontSize: 11 }}>
      {player.ramp + 1} / {total}
    </div>
    <ProgressBar current={player.ramp} total={total} />
    {effect.type ? (
      <div
        style={{
          position: 'absolute',
          top: 65,
          right: 10,
          padding: '3px 8px',
          background: effect.type === 'reverse' ? 'rgba(150,50,255,0.85)' : 'rgba(50,130,255,0.85)',
          borderRadius: 4,
          color: '#fff',
          fontSize: 10,
          fontWeight: 'bold',
        }}
      >
        {effect.type === 'reverse' ? '↺ REVERSE!' : '⇡ AUTO-JUMP!'}
      </div>
    ) : undefined}
  </>
);

// カウントダウンオーバーレイコンポーネント
export const CountdownOverlay: React.FC<{ count: number }> = ({ count }) => (
  <div
    style={{
      position: 'absolute',
      inset: 0,
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      background: 'rgba(0,0,0,0.5)',
      zIndex: 30,
    }}
  >
    <div
      style={{
        fontSize: 80,
        color: count === 0 ? '#44ffaa' : '#fff',
        fontWeight: 'bold',
        textShadow: `0 0 30px ${count === 0 ? '#44ffaa' : '#00eeff'}`,
      }}
    >
      {count === 0 ? 'GO!' : count}
    </div>
  </div>
);

// クリア直後の脱出の演出
export const ClearAnimation: React.FC<{ frame: number }> = ({ frame }) => (
  <div
    style={{
      position: 'absolute',
      inset: 0,
      zIndex: 30,
      background: 'linear-gradient(180deg, rgba(20,80,50,0.3) 0%, rgba(0,30,15,0.5) 100%)',
    }}
  >
    <svg width="100%" height="100%" viewBox="0 0 400 700" style={{ position: 'absolute', top: 0, left: 0 }}>
      {Array.from({ length: 15 }, (_, index) => (
        <line
          key={index}
          x1={400}
          y1={50 + index * 40}
          x2={400 - frame * 20 - index * 25}
          y2={50 + index * 40}
          stroke={`rgba(0, 255, 150, ${0.4 - index * 0.02})`}
          strokeWidth="3"
        />
      ))}
      <g transform={`translate(${200 + frame * 10}, ${300 + Math.sin(frame * 0.5) * 5})`}>
        <ellipse cx={-frame * 3} cy={0} rx={Math.min(frame * 4, 100)} ry={5} fill="#00ff88" opacity="0.6" />
        <rect x={-12} y={-15} width={24} height={20} fill="#00ff88" stroke="#fff" strokeWidth="2" rx="4" />
        <circle cx={-4} cy={-8} r="3" fill="#fff" />
        <circle cx={6} cy={-8} r="3" fill="#fff" />
      </g>
    </svg>
    <div
      style={{
        position: 'absolute',
        top: '20%',
        left: '50%',
        transform: 'translateX(-50%)',
        whiteSpace: 'nowrap',
        fontSize: 28,
        color: '#44ffaa',
        textShadow: '0 0 30px #44ffaa',
        fontWeight: 'bold',
        opacity: Math.min(1, frame / 20),
      }}
    >
      ESCAPE SUCCESS!
    </div>
  </div>
);

// タッチボタンコンポーネント
export const TouchButton: React.FC<{
  onTouchStart: (event: React.TouchEvent<HTMLButtonElement> | React.MouseEvent<HTMLButtonElement>) => void;
  onTouchEnd: (event: React.TouchEvent<HTMLButtonElement> | React.MouseEvent<HTMLButtonElement>) => void;
  style: React.CSSProperties;
  children: React.ReactNode;
}> = ({ onTouchStart, onTouchEnd, style, children }) => (
  <button
    onTouchStart={onTouchStart}
    onTouchEnd={onTouchEnd}
    onTouchCancel={onTouchEnd}
    onMouseDown={onTouchStart}
    onMouseUp={onTouchEnd}
    onMouseLeave={onTouchEnd}
    style={style}
  >
    {children}
  </button>
);

// モバイルコントロールコンポーネント
export const MobileControls: React.FC<{
  touchKeys: React.MutableRefObject<TouchKeys>;
  onTouch: (key: keyof TouchKeys, value: boolean) => (event: React.TouchEvent<HTMLButtonElement> | React.MouseEvent<HTMLButtonElement>) => void;
}> = ({ touchKeys, onTouch }) => {
  const base = (active: boolean, colors: { bg: string; border: string }): React.CSSProperties => ({
    width: 65,
    height: 65,
    borderRadius: 12,
    background: active ? '#00aaff' : `linear-gradient(180deg, ${colors.bg} 0%, #222 100%)`,
    border: `2px solid ${colors.border}`,
    color: '#fff',
    fontSize: 24,
    fontWeight: 'bold',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    touchAction: 'none',
    cursor: 'pointer',
  });
  return (
    <div
      style={{
        display: 'flex',
        justifyContent: 'space-between',
        width: '100%',
        maxWidth: 400,
        marginTop: 10,
        padding: '0 10px',
        boxSizing: 'border-box',
      }}
    >
      <div style={{ display: 'flex', gap: 8 }}>
        <TouchButton
          onTouchStart={onTouch('left', true)}
          onTouchEnd={onTouch('left', false)}
          style={base(touchKeys.current.left, { bg: '#334', border: '#556' })}
        >
          ◀
        </TouchButton>
        <TouchButton
          onTouchStart={onTouch('right', true)}
          onTouchEnd={onTouch('right', false)}
          style={base(touchKeys.current.right, { bg: '#334', border: '#556' })}
        >
          ▶
        </TouchButton>
      </div>
      <div style={{ display: 'flex', gap: 8 }}>
        <TouchButton
          onTouchStart={onTouch('jump', true)}
          onTouchEnd={onTouch('jump', false)}
          style={{ ...base(touchKeys.current.jump, { bg: '#363', border: '#4a4' }), borderRadius: '50%', fontSize: 12 }}
        >
          JUMP
        </TouchButton>
        <TouchButton
          onTouchStart={onTouch('accel', true)}
          onTouchEnd={onTouch('accel', false)}
          style={{ ...base(touchKeys.current.accel, { bg: '#643', border: '#a64' }), borderRadius: '50%', fontSize: 11 }}
        >
          ACCEL
        </TouchButton>
      </div>
    </div>
  );
};
