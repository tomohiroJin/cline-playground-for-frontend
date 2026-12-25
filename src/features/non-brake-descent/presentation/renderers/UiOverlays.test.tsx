import { fireEvent, render, screen } from '@testing-library/react';
import type { TouchKeys } from '../../domain/types';
import { MobileControls } from './UiOverlays';

describe('MobileControls', () => {
  it.each([
    ['指を離す', fireEvent.touchStart, fireEvent.touchEnd],
    ['タッチが中断される', fireEvent.touchStart, fireEvent.touchCancel],
    ['マウスを離す', fireEvent.mouseDown, fireEvent.mouseUp],
    ['押したままマウスが外へ出る', fireEvent.mouseDown, fireEvent.mouseLeave],
  ])('%sと、ボタンを離した扱いにすること', (_name, press, release) => {
    const touchKeys: { current: TouchKeys } = { current: { left: false, right: false, accel: false, jump: false } };
    render(
      <MobileControls
        touchKeys={touchKeys}
        onTouch={(key, value) => () => {
          touchKeys.current[key] = value;
        }}
      />
    );
    const accel = screen.getByText('ACCEL');
    press(accel);
    expect(touchKeys.current.accel).toBe(true);
    release(accel);
    expect(touchKeys.current.accel).toBe(false);
  });
});
