import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import MitateNotice from './MitateNotice';

const renderNotice = (props: Partial<React.ComponentProps<typeof MitateNotice>> = {}) =>
  render(<MitateNotice remaining={0} outcome={undefined} card="鬼" onGo={jest.fn()} {...props} />);

describe('MitateNotice（盤のすぐ上の知らせ）', () => {
  it('開くまでは残りのマス数を出し、押せるものは出さない', () => {
    renderNotice({ remaining: 15 });

    expect([screen.getByText(/見立てまで/).textContent, screen.queryByRole('button')]).toEqual(['見立てまであと15マス', null]);
  });

  it('開くと「見立てが開いた」を出し、押すと知らせる', () => {
    const onGo = jest.fn();
    renderNotice({ onGo });

    fireEvent.click(screen.getByRole('button', { name: '見立てが開いた' }));

    expect(onGo).toHaveBeenCalledTimes(1);
  });

  it.each([
    ['hit', '鬼'],
    ['miss', ''],
  ] as const)('見立てたあと（%s）は、知らせに替えて結果の印を出す', (outcome, text) => {
    const { container } = renderNotice({ outcome });

    expect([container.querySelector(`[data-mark-of="${outcome}"]`) !== null, container.textContent, screen.queryByRole('button')]).toEqual([
      true,
      text,
      null,
    ]);
  });
});
