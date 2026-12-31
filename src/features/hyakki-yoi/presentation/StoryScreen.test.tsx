import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import { INTRO_SCENES } from '../domain/stories';
import type { Scene } from '../domain/stories';
import StoryScreen from './StoryScreen';

const [FIRST, SECOND, THIRD] = INTRO_SCENES as readonly [Scene, Scene, Scene];

const renderStory = (props: Partial<React.ComponentProps<typeof StoryScreen>> = {}) => {
  const onClose = jest.fn();
  render(<StoryScreen label="導入" scenes={INTRO_SCENES} closeLabel="絵巻をひらく" onClose={onClose} {...props} />);
  return onClose;
};
const press = (name: string) => fireEvent.click(screen.getByRole('button', { name }));

describe('StoryScreen（物語の画面）', () => {
  it('はじめの場面の、絵と文を出す', () => {
    renderStory();

    expect([screen.getByRole('img', { name: FIRST.alt }).tagName, screen.getByText(FIRST.text).tagName]).toEqual(['IMG', 'P']);
  });

  it('「つづき」で1場面ずつ送り、最後の場面のボタンで閉じる', () => {
    const onClose = renderStory();
    press('つづき');
    const second = screen.queryByText(SECOND.text) !== null;
    press('つづき');
    const third = screen.queryByText(THIRD.text) !== null;
    const closedEarly = onClose.mock.calls.length;

    press('絵巻をひらく');

    expect([second, third, closedEarly, onClose.mock.calls.length]).toEqual([true, true, 0, 1]);
  });

  it('「とばす」で、まとめて飛ばせる。最後の場面では「とばす」を出さない', () => {
    const onClose = renderStory();
    press('とばす');
    press('つづき');
    press('つづき');

    expect([onClose.mock.calls.length, screen.queryByRole('button', { name: 'とばす' })]).toEqual([1, null]);
  });

  it('場面を送っても、キーボードのフォーカスは送るボタンに残る', () => {
    renderStory();
    const next = screen.getByRole('button', { name: 'つづき' });
    next.focus();

    fireEvent.click(next);
    fireEvent.click(next);

    expect(screen.getByRole('button', { name: '絵巻をひらく' })).toHaveFocus();
  });

  it('画面が出たら、フォーカスを物語に移す', () => {
    renderStory();

    expect(screen.getByRole('region', { name: '導入' })).toHaveFocus();
  });

  it('幕間には見出しを出す', () => {
    renderStory({ title: '余白の手' });

    expect(screen.getByRole('heading', { level: 2, name: '余白の手' })).toBeInTheDocument();
  });

  it('縦書きにでき、文の横に、場面に合わせたものを添えられる', () => {
    renderStory({ vertical: true, renderBeside: (index) => <span>添え{index}</span> });
    press('つづき');

    expect([screen.getByText('添え1').tagName, getComputedStyle(screen.getByText(SECOND.text)).writingMode]).toEqual(['SPAN', 'vertical-rl']);
  });
});
