// エフェクトコンポーネント群

import React, { useState, useEffect } from 'react';
import { EFFECT } from '../constants';
import { Laser, Explosion, Blast } from '../presentation/FalldownShooterPage.styles';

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

export const BlastEffectComponent: React.FC<{ visible: boolean }> = ({ visible }) =>
  visible ? <Blast /> : null;
