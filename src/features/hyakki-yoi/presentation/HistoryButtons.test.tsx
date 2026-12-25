import React from 'react';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import HistoryButtons from './HistoryButtons';

type Options = {
  readonly canUndo?: boolean;
  readonly canRedo?: boolean;
  readonly onUndo?: () => void;
  readonly onRedo?: () => void;
};

const renderButtons = ({ canUndo = true, canRedo = true, onUndo = () => undefined, onRedo = () => undefined }: Options = {}) =>
  render(<HistoryButtons canUndo={canUndo} canRedo={canRedo} onUndo={onUndo} onRedo={onRedo} />);

describe('HistoryButtons（元に戻す／やり直し）', () => {
  it('「元に戻す」を押すと知らせる', async () => {
    const onUndo = jest.fn();
    renderButtons({ onUndo });

    await userEvent.click(screen.getByRole('button', { name: '元に戻す' }));

    expect(onUndo).toHaveBeenCalledTimes(1);
  });

  it('「やり直し」を押すと知らせる', async () => {
    const onRedo = jest.fn();
    renderButtons({ onRedo });

    await userEvent.click(screen.getByRole('button', { name: 'やり直し' }));

    expect(onRedo).toHaveBeenCalledTimes(1);
  });

  it('戻せる履歴が無いときは「元に戻す」を押せない', () => {
    renderButtons({ canUndo: false });

    expect(screen.getByRole('button', { name: '元に戻す' })).toBeDisabled();
  });

  it('やり直せる履歴が無いときは「やり直し」を押せない', () => {
    renderButtons({ canRedo: false });

    expect(screen.getByRole('button', { name: 'やり直し' })).toBeDisabled();
  });
});
