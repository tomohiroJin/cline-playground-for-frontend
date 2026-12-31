import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import MitateNotice from './MitateNotice';

describe('MitateNotice（盤のすぐ上の知らせ）', () => {
  it('開くまでは残りのマス数を出し、押せるものは出さない', () => {
    render(<MitateNotice remaining={15} closed={false} onGo={jest.fn()} />);

    expect([screen.getByText(/見立てまで/).textContent, screen.queryByRole('button')]).toEqual(['見立てまであと15マス', null]);
  });

  it('開くと「見立てが開いた」を出し、押すと知らせる', () => {
    const onGo = jest.fn();
    render(<MitateNotice remaining={0} closed={false} onGo={onGo} />);

    fireEvent.click(screen.getByRole('button', { name: '見立てが開いた' }));

    expect(onGo).toHaveBeenCalledTimes(1);
  });

  it('当てたあとは、何も出さない', () => {
    const { container } = render(<MitateNotice remaining={0} closed onGo={jest.fn()} />);

    expect(container.textContent).toBe('');
  });
});
