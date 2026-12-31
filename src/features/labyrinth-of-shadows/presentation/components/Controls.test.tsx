import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import { Controls } from './Controls';

describe('Controls 加速ボタン', () => {
  test('押下で仮想キー e が立ち、離すと解除される', () => {
    const keysRef = { current: {} as Record<string, boolean> };
    render(
      <Controls keysRef={keysRef} hiding={false} canHide={false} energy={100} stamina={100}
        sprinting={false} speedCharges={1} boostActive={false} stones={3} onThrowStone={jest.fn()} />
    );
    const btn = screen.getByText(/加速/).closest('button')!;
    fireEvent.pointerDown(btn);
    expect(keysRef.current['e']).toBe(true);
    fireEvent.pointerUp(btn);
    expect(keysRef.current['e']).toBe(false);
  });

  test('加速中はボタンが「加速中!」表示になる', () => {
    const keysRef = { current: {} as Record<string, boolean> };
    render(
      <Controls keysRef={keysRef} hiding={false} canHide={false} energy={100} stamina={100}
        sprinting={false} speedCharges={0} boostActive={true} stones={3} onThrowStone={jest.fn()} />
    );
    expect(screen.getByText(/加速中/)).toBeInTheDocument();
  });
});

describe('Controls 小石ボタン', () => {
  const renderControls = (stones: number, hiding = false) => {
    const onThrowStone = jest.fn();
    render(
      <Controls keysRef={{ current: {} }} hiding={hiding} canHide={false} energy={100} stamina={100}
        sprinting={false} speedCharges={0} boostActive={false} stones={stones} onThrowStone={onThrowStone} />
    );
    return onThrowStone;
  };

  test('1回押すと1個だけ投げる', () => {
    const onThrowStone = renderControls(3);
    const btn = screen.getByRole('button', { name: /小石/ });
    fireEvent.pointerDown(btn);
    fireEvent.pointerUp(btn);
    expect(onThrowStone).toHaveBeenCalledTimes(1);
  });

  test('残りの数を表示する', () => {
    renderControls(2);
    expect(screen.getByRole('button', { name: /小石 x2/ })).toBeInTheDocument();
  });
});

describe('Controls 移動ボタン', () => {
  test('押したままボタンごと消えても、動き続けない', () => {
    const keysRef = { current: {} as Record<string, boolean> };
    const { unmount } = render(
      <Controls keysRef={keysRef} hiding={false} canHide={false} energy={100} stamina={100}
        sprinting={false} speedCharges={0} boostActive={false} stones={3} onThrowStone={jest.fn()} />
    );
    fireEvent.pointerDown(screen.getByRole('button', { name: '前へ進む' }));
    unmount();
    expect(keysRef.current).toEqual({ w: false });
  });

  test.each([
    ['左へ横移動', 'a'],
    ['右へ横移動', 'd'],
    ['前へ進む', 'w'],
    ['後ろへ下がる', 's'],
    ['左を向く', 'turnleft'],
    ['右を向く', 'turnright'],
  ])('「%s」は押している間だけ %s が立ち、指が外れても解除される', (name, key) => {
    const keysRef = { current: {} as Record<string, boolean> };
    render(
      <Controls keysRef={keysRef} hiding={false} canHide={false} energy={100} stamina={100}
        sprinting={false} speedCharges={0} boostActive={false} stones={3} onThrowStone={jest.fn()} />
    );
    const btn = screen.getByRole('button', { name });
    fireEvent.pointerDown(btn);
    expect(keysRef.current).toEqual({ [key]: true });
    fireEvent.pointerLeave(btn);
    expect(keysRef.current).toEqual({ [key]: false });
  });
});
