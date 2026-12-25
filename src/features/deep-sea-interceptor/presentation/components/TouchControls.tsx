// ============================================================================
// Deep Sea Interceptor - タッチコントロール
// ============================================================================

import React, { memo, useRef, useState } from 'react';
import { stickToDirection } from '../../domain/player-control';

interface TouchControlsProps {
  /** 操作部の位置と高さ（舞台の座標） */
  top: number;
  height: number;
  onMove: (dx: number, dy: number) => void;
  onShoot: (isDown: boolean) => void;
  onCharge: (isDown: boolean) => void;
  charging: boolean;
}

const MAX_STICK_SIZE = 300;

/** 指が要素の外へ出ても、離すまで同じ要素で受け取り続ける */
const capturePointer = (e: React.PointerEvent<HTMLElement>) => {
  e.currentTarget.setPointerCapture?.(e.pointerId);
};

/** 倒した向きへ動く仮想スティック */
function Stick({ size, onMove }: { size: number; onMove: TouchControlsProps['onMove'] }) {
  const pointerId = useRef<number | null>(null);
  const [tilt, setTilt] = useState({ dx: 0, dy: 0 });
  const knobSize = size * 0.4;

  const update = (dx: number, dy: number) => {
    setTilt({ dx, dy });
    onMove(dx, dy);
  };
  const follow = (e: React.PointerEvent<HTMLElement>) => {
    if (pointerId.current !== e.pointerId) return;
    // 舞台は拡大縮小しているので、画面に出ている大きさで計算する
    const rect = e.currentTarget.getBoundingClientRect();
    const { dx, dy } = stickToDirection(
      e.clientX - (rect.left + rect.width / 2),
      e.clientY - (rect.top + rect.height / 2),
      rect.width / 2
    );
    update(dx, dy);
  };
  const release = (e: React.PointerEvent<HTMLElement>) => {
    if (pointerId.current !== e.pointerId) return;
    pointerId.current = null;
    update(0, 0);
  };

  return (
    <div
      role="group"
      aria-label="移動スティック"
      onPointerDown={e => {
        if (pointerId.current !== null) return;
        pointerId.current = e.pointerId;
        capturePointer(e);
        follow(e);
      }}
      onPointerMove={follow}
      onPointerUp={release}
      onPointerCancel={release}
      style={{
        position: 'relative',
        width: size,
        height: size,
        borderRadius: '50%',
        background: 'rgba(100,150,200,0.12)',
        border: '3px solid rgba(100,150,200,0.35)',
        boxSizing: 'border-box',
        pointerEvents: 'auto',
        touchAction: 'none',
      }}
    >
      <div
        style={{
          position: 'absolute',
          left: '50%',
          top: '50%',
          width: knobSize,
          height: knobSize,
          borderRadius: '50%',
          background: 'rgba(100,170,220,0.6)',
          transform: `translate(-50%, -50%) translate(${tilt.dx * size * 0.3}px, ${tilt.dy * size * 0.3}px)`,
          pointerEvents: 'none',
        }}
      />
    </div>
  );
}

interface HoldButtonProps {
  label: string;
  size: number;
  isActive?: boolean;
  onHold: (isDown: boolean) => void;
}

/** 押している間だけ効くボタン */
function HoldButton({ label, size, isActive = false, onHold }: HoldButtonProps) {
  return (
    <button
      type="button"
      onPointerDown={e => {
        capturePointer(e);
        onHold(true);
      }}
      onPointerUp={() => onHold(false)}
      onPointerCancel={() => onHold(false)}
      onContextMenu={e => e.preventDefault()}
      style={{
        width: size,
        height: size,
        borderRadius: '50%',
        background: isActive ? 'rgba(255,200,100,0.8)' : 'rgba(100,200,255,0.6)',
        border: `3px solid ${isActive ? '#fa6' : '#6cf'}`,
        color: '#fff',
        fontSize: size * 0.165,
        fontWeight: 'bold',
        padding: 0,
        pointerEvents: 'auto',
        touchAction: 'none',
      }}
    >
      {label}
    </button>
  );
}

/** モバイル用タッチコントロールUI */
const TouchControls = memo(function TouchControls({
  top,
  height,
  onMove,
  onShoot,
  onCharge,
  charging,
}: TouchControlsProps) {
  const stickSize = Math.min(MAX_STICK_SIZE, height - 40);
  const buttonSize = stickSize * 0.55;
  return (
    <div
      style={{
        position: 'absolute',
        top,
        left: 0,
        right: 0,
        height,
        boxSizing: 'border-box',
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center',
        padding: '0 18px',
        pointerEvents: 'none',
      }}
    >
      <Stick size={stickSize} onMove={onMove} />
      <div style={{ display: 'flex', gap: 24, alignItems: 'center' }}>
        <HoldButton label="SHOT" size={buttonSize} onHold={onShoot} />
        <HoldButton label="CHARGE" size={buttonSize} isActive={charging} onHold={onCharge} />
      </div>
    </div>
  );
});

export default TouchControls;
