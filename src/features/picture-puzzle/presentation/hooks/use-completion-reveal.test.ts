import { act, fireEvent, renderHook } from '@testing-library/react';
import { REVEAL_DURATION_MS, useCompletionReveal } from './use-completion-reveal';

const render = (completed: boolean) =>
  renderHook(({ done }) => useCompletionReveal(done), { initialProps: { done: completed } });

/** 遊んでいる盤面を完成させる */
const renderCompleted = () => {
  const view = render(false);
  view.rerender({ done: true });
  return view;
};

describe('useCompletionReveal', () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  it('完成から2秒たっても、まだ絵だけを見せている', () => {
    const { result } = renderCompleted();
    act(() => jest.advanceTimersByTime(2000));
    expect(result.current.resultVisible).toBe(false);
  });

  it('絵を見せる時間が過ぎると、結果を出す', () => {
    const { result } = renderCompleted();
    act(() => jest.advanceTimersByTime(REVEAL_DURATION_MS));
    expect(result.current.resultVisible).toBe(true);
  });

  it('showResult で、待たずに結果を出せる', () => {
    const { result } = renderCompleted();
    act(() => result.current.showResult());
    expect(result.current.resultVisible).toBe(true);
  });

  it.each(['Enter', ' ', 'Escape'])('「%s」キーで、待たずに結果を出せる', key => {
    const { result } = renderCompleted();
    fireEvent.keyDown(window, { key });
    expect(result.current.resultVisible).toBe(true);
  });

  it('完成前のキー操作では、結果を先に出さない', () => {
    const view = render(false);
    fireEvent.keyDown(window, { key: 'Enter' });
    view.rerender({ done: true });
    expect(view.result.current.resultVisible).toBe(false);
  });

  it('次の回の完成でも、また絵から見せる', () => {
    const { result, rerender } = renderCompleted();
    act(() => result.current.showResult());
    rerender({ done: false });
    expect(result.current.resultVisible).toBe(false);
    rerender({ done: true });
    expect(result.current.resultVisible).toBe(false);
  });

  it('完成済みの盤面へ戻ってきたときは、結果から始める', () => {
    expect(render(true).result.current.resultVisible).toBe(true);
  });
});
