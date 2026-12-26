import { PausableTimers } from './pausable-timers';

describe('PausableTimers', () => {
  let timers: PausableTimers;
  let fired: string[];
  const add = (name: string, ms: number) => timers.add(() => fired.push(name), ms);

  beforeEach(() => {
    jest.useFakeTimers();
    timers = new PausableTimers();
    fired = [];
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it('止めている間は進まず、再開すると残り時間で発火する', () => {
    add('a', 100);
    add('b', 200);
    jest.advanceTimersByTime(60);

    timers.pause();
    jest.advanceTimersByTime(10_000);
    expect(fired).toEqual([]);

    timers.resume();
    jest.advanceTimersByTime(39);
    expect(fired).toEqual([]);
    jest.advanceTimersByTime(1);
    expect(fired).toEqual(['a']);
    jest.advanceTimersByTime(100);
    expect(fired).toEqual(['a', 'b']);
  });

  it('何度止めても、残り時間の合計は変わらない', () => {
    add('a', 100);
    for (let i = 0; i < 3; i++) {
      jest.advanceTimersByTime(30);
      timers.pause();
      timers.pause();
      jest.advanceTimersByTime(500);
      timers.resume();
      timers.resume();
    }
    jest.advanceTimersByTime(9);
    expect(fired).toEqual([]);
    jest.advanceTimersByTime(1);
    expect(fired).toEqual(['a']);
  });

  it('止めている間に足したものは、再開してから数え始める', () => {
    timers.pause();
    add('a', 50);
    jest.advanceTimersByTime(100);
    expect(fired).toEqual([]);
    timers.resume();
    jest.advanceTimersByTime(50);
    expect(fired).toEqual(['a']);
  });

  it('取り消すと発火せず、次に足したものはすぐ数え始める', () => {
    add('a', 50);
    timers.pause();
    timers.clear();
    add('b', 50);
    jest.advanceTimersByTime(50);
    expect(fired).toEqual(['b']);
  });
});
