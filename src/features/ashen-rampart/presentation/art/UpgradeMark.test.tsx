/**
 * 強化した札の印（金の縁と星）のテスト
 */
import React from 'react';
import { render, screen } from '@testing-library/react';
import { UpgradeMark, UPGRADE_GOLD } from './UpgradeMark';
import { inheritedAttr, MIN_STROKE } from './art-test-helpers';
import { appliedValueOf } from '../applied-css';

describe('UpgradeMark', () => {
  it('viewBox 0 0 100 100 の svg で、読み上げから隠す', () => {
    render(<UpgradeMark />);
    const mark = screen.getByTestId('upgrade-mark');
    expect(mark.tagName.toLowerCase()).toBe('svg');
    expect(mark).toHaveAttribute('viewBox', '0 0 100 100');
    expect(mark).toHaveAttribute('aria-hidden', 'true');
  });

  it('金の角丸の縁取りは太さ 6 以上', () => {
    render(<UpgradeMark />);
    const frame = screen.getByTestId('upgrade-mark').querySelector('rect');
    expect(frame).not.toBeNull();
    expect(inheritedAttr(frame!, 'stroke')).toBe(UPGRADE_GOLD);
    expect(Number(inheritedAttr(frame!, 'stroke-width'))).toBeGreaterThanOrEqual(Math.max(6, MIN_STROKE));
    expect(Number(frame!.getAttribute('rx'))).toBeGreaterThan(0);
  });

  it('右上に星がある', () => {
    render(<UpgradeMark />);
    const star = screen.getByTestId('upgrade-mark').querySelector('polygon');
    expect(star).not.toBeNull();
    const xs = (star!.getAttribute('points') ?? '')
      .trim()
      .split(/\s+/)
      .map((p) => Number(p.split(',')[0]));
    const ys = (star!.getAttribute('points') ?? '')
      .trim()
      .split(/\s+/)
      .map((p) => Number(p.split(',')[1]));
    // 右上の4分の1に収まる
    expect(Math.min(...xs)).toBeGreaterThanOrEqual(50);
    expect(Math.max(...ys)).toBeLessThanOrEqual(50);
  });

  it('絵の上に重ね、クリックを受けない', () => {
    render(<UpgradeMark />);
    const mark = screen.getByTestId('upgrade-mark');
    expect(appliedValueOf(mark, 'position')).toBe('absolute');
    expect(appliedValueOf(mark, 'inset')).toBe('0');
    expect(appliedValueOf(mark, 'pointer-events')).toBe('none');
  });
});
