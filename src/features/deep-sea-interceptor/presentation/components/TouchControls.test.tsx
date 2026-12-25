import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import TouchControls from './TouchControls';

const setup = () => {
  const handlers = { onMove: jest.fn(), onShoot: jest.fn(), onCharge: jest.fn() };
  render(<TouchControls top={760} height={240} charging={false} {...handlers} />);
  const stick = screen.getByRole('group', { name: '移動スティック' });
  jest.spyOn(stick, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, 0, 200, 200));
  return { ...handlers, stick };
};

/** jsdom に PointerEvent が無いので、同じ値を持つマウスのイベントで代える */
const firePointer = (element: HTMLElement, type: string, pointerId: number, clientX = 0, clientY = 0) => {
  const event = new MouseEvent(type, { bubbles: true, clientX, clientY });
  fireEvent(element, Object.assign(event, { pointerId }));
};

describe('TouchControls', () => {
  it('スティックを斜めに倒すと斜めに動き、離すと止まること', () => {
    const { onMove, stick } = setup();

    firePointer(stick, 'pointerdown', 1, 170, 30);
    const [dx, dy] = onMove.mock.lastCall;
    expect(dx).toBeCloseTo(Math.SQRT1_2);
    expect(dy).toBeCloseTo(-Math.SQRT1_2);

    firePointer(stick, 'pointerup', 1);
    expect(onMove).toHaveBeenLastCalledWith(0, 0);
  });

  it('SHOT は押している間だけ続き、別の指でスティックを離しても止まらないこと', () => {
    const { onShoot, stick } = setup();
    const shot = screen.getByRole('button', { name: 'SHOT' });

    firePointer(shot, 'pointerdown', 1);
    firePointer(stick, 'pointerdown', 2, 100, 0);
    firePointer(stick, 'pointerup', 2);
    expect(onShoot.mock.calls).toEqual([[true]]);

    firePointer(shot, 'pointercancel', 1);
    expect(onShoot).toHaveBeenLastCalledWith(false);
  });

  it('CHARGE は押すと始まり、離すと終わること', () => {
    const { onCharge } = setup();
    const charge = screen.getByRole('button', { name: 'CHARGE' });
    firePointer(charge, 'pointerdown', 1);
    firePointer(charge, 'pointerup', 1);
    expect(onCharge.mock.calls).toEqual([[true], [false]]);
  });
});
