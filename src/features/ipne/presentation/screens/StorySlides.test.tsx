import React from 'react';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { StorySlides } from './StorySlides';
import { StoryScene } from '../../domain/types/stage';

const STORY: StoryScene = {
  id: 'test',
  slides: [
    { title: '一枚目', lines: ['い', 'ろ', 'は'], imageKey: 'crew' },
    { title: '二枚目', lines: ['に'], imageKey: 'carve', fromRecords: true },
  ],
  note: '読み残しがある',
};

describe('StorySlides', () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  const setup = () => {
    const onFinish = jest.fn();
    render(<StorySlides story={STORY} onFinish={onFinish} />);
    return onFinish;
  };
  const next = () => fireEvent.click(screen.getByRole('button', { name: '次へ' }));

  test('本文を1行ずつ出し、途中で押すと全文を出すこと', () => {
    setup();
    expect(screen.getByText('い')).toHaveAttribute('data-shown', 'true');
    expect(screen.getByText('は')).toHaveAttribute('data-shown', 'false');
    next();
    expect(screen.getByText('は')).toHaveAttribute('data-shown', 'true');
    expect(screen.getByRole('heading', { name: '一枚目' })).toBeInTheDocument();
  });

  test('待っているだけでは次の場面へ進まないこと', () => {
    const onFinish = setup();
    act(() => { jest.advanceTimersByTime(60000); });
    expect(screen.getByRole('heading', { name: '一枚目' })).toBeInTheDocument();
    expect(onFinish).not.toHaveBeenCalled();
  });

  test('最後の場面まで読むと終わり、知らせは最後の場面だけに出すこと', () => {
    const onFinish = setup();
    expect(screen.queryByText('読み残しがある')).not.toBeInTheDocument();
    next();
    next();
    expect(screen.getByRole('heading', { name: '二枚目' })).toBeInTheDocument();
    expect(screen.getByText('三人の記録')).toBeInTheDocument();
    expect(screen.getByText('読み残しがある')).toBeInTheDocument();
    next();
    expect(onFinish).toHaveBeenCalledTimes(1);
  });

  test('Enter とスペースでも進み、押しっぱなしでは進まないこと', () => {
    setup();
    fireEvent.keyDown(window, { key: 'Enter', repeat: true });
    expect(screen.getByText('は')).toHaveAttribute('data-shown', 'false');
    fireEvent.keyDown(window, { key: 'Enter' });
    expect(screen.getByText('は')).toHaveAttribute('data-shown', 'true');
    fireEvent.keyDown(window, { key: ' ' });
    expect(screen.getByRole('heading', { name: '二枚目' })).toBeInTheDocument();
  });

  test('スキップで物語を飛ばせること', () => {
    const onFinish = setup();
    fireEvent.click(screen.getByRole('button', { name: 'スキップ' }));
    expect(onFinish).toHaveBeenCalledTimes(1);
  });
});
