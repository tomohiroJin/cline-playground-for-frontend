// エフェクトコンポーネント群

import React, { useState, useEffect } from 'react';
import { EFFECT } from '../../domain/constants';
import type { CellDrop } from '../../domain/types';
import { Laser, Explosion, Blast, DropTrail, DropFlash } from '../FalldownShooterPage.styles';

export const LaserEffectComponent: React.FC<{ x: number; size: number; height: number }> = ({
  x,
  size,
  height,
}) => {
  const [visible, setVisible] = useState(true);
  useEffect(() => {
    // アンマウント時にタイマーを解放し、未マウントへの setState を防ぐ
    const timerId = setTimeout(() => setVisible(false), EFFECT.laser.duration);
    return () => clearTimeout(timerId);
  }, []);
  return visible ? <Laser $x={x} $size={size} $height={height} /> : null;
};

export const ExplosionEffectComponent: React.FC<{ x: number; y: number; size: number }> = ({
  x,
  y,
  size,
}) => {
  const [visible, setVisible] = useState(true);
  useEffect(() => {
    // アンマウント時にタイマーを解放し、未マウントへの setState を防ぐ
    const timerId = setTimeout(() => setVisible(false), EFFECT.explosion.duration);
    return () => clearTimeout(timerId);
  }, []);
  return visible ? <Explosion $x={x} $y={y} $size={size} /> : null;
};

/** 撃ち落としたマスの軌跡。撃った場所から落ちた先まで線を引き、落ちたマスを光らせる */
export const DropTrailComponent: React.FC<{ drop: CellDrop; size: number }> = ({ drop, size }) => {
  const dx = (drop.toX - drop.x) * size;
  const dy = (drop.toY - drop.y) * size;
  return (
    <>
      <DropTrail
        data-testid="drop-trail"
        $color={drop.color}
        style={{
          left: (drop.x + 0.5) * size,
          top: (drop.y + 0.5) * size,
          height: Math.hypot(dx, dy),
          transform: `rotate(${Math.atan2(-dx, dy)}rad)`,
        }}
      />
      <DropFlash style={{ left: drop.toX * size, top: drop.toY * size, width: size - 1, height: size - 1 }} />
    </>
  );
};

export const BlastEffectComponent: React.FC<{ visible: boolean }> = ({ visible }) =>
  visible ? <Blast /> : null;
