import React from 'react';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import ModeSwitch from './ModeSwitch';

describe('ModeSwitch（塗／×の切り替え）', () => {
  it('選んでいる印を押された状態として伝える', () => {
    render(<ModeSwitch mode="filled" onChange={() => undefined} />);

    expect(screen.getByRole('button', { name: '塗' })).toHaveAttribute('aria-pressed', 'true');
  });

  it('選んでいない印は押されていない状態として伝える', () => {
    render(<ModeSwitch mode="filled" onChange={() => undefined} />);

    expect(screen.getByRole('button', { name: '×' })).toHaveAttribute('aria-pressed', 'false');
  });

  it('×を選ぶと、×に切り替えることを知らせる', async () => {
    const onChange = jest.fn();
    render(<ModeSwitch mode="filled" onChange={onChange} />);

    await userEvent.click(screen.getByRole('button', { name: '×' }));

    expect(onChange).toHaveBeenCalledWith('crossed');
  });

  it('塗を選ぶと、塗りに切り替えることを知らせる', async () => {
    const onChange = jest.fn();
    render(<ModeSwitch mode="crossed" onChange={onChange} />);

    await userEvent.click(screen.getByRole('button', { name: '塗' }));

    expect(onChange).toHaveBeenCalledWith('filled');
  });
});
