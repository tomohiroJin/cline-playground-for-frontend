import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import ZoomButton from './ZoomButton';

describe('ZoomButton（盤の拡大）', () => {
  // 幅の狭い画面でだけ見せる（CSS のメディアクエリ）。jsdom では隠れた扱いになるので、役割ではなく文字で探す
  const getButton = () => screen.getByText('拡大');

  it('拡大しているかを押した状態で示し、押すと切り替えを知らせる', () => {
    const onToggle = jest.fn();
    render(<ZoomButton zoomed onToggle={onToggle} />);

    fireEvent.click(getButton());

    expect([getButton().getAttribute('aria-pressed'), onToggle.mock.calls.length]).toEqual(['true', 1]);
  });
});
