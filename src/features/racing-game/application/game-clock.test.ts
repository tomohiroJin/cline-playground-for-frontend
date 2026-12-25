// ゲーム内時計のテスト

import { createGameClock } from './game-clock';

describe('createGameClock', () => {
  it('止めなければ実時刻と同じだけ進む', () => {
    const clock = createGameClock();
    expect(clock.now(1000)).toBe(1000);
    expect(clock.now(2500)).toBe(2500);
  });

  it('止めている間は時刻が進まない', () => {
    const clock = createGameClock();
    clock.setPaused(true, 1000);
    expect(clock.now(1000)).toBe(1000);
    expect(clock.now(9000)).toBe(1000);
  });

  it('再開すると、止めた時刻の続きから進む', () => {
    const clock = createGameClock();
    clock.setPaused(true, 1000);
    clock.setPaused(false, 9000);
    expect(clock.now(9000)).toBe(1000);
    expect(clock.now(9500)).toBe(1500);
  });

  it('止める・再開するを毎フレーム呼んでも、二重に数えない', () => {
    const clock = createGameClock();
    clock.setPaused(true, 1000);
    clock.setPaused(true, 3000);
    clock.setPaused(false, 5000);
    clock.setPaused(false, 6000);
    clock.setPaused(true, 7000);
    clock.setPaused(false, 8000);
    expect(clock.now(8000)).toBe(3000);
  });

  it('skip した分だけ時刻が進まない', () => {
    const clock = createGameClock();
    clock.skip(4000);
    expect(clock.now(5000)).toBe(1000);
  });

  it('止めている間の skip は、止めていた分と二重に引かない', () => {
    const clock = createGameClock();
    clock.setPaused(true, 1000);
    clock.skip(4000);
    clock.setPaused(false, 6000);
    expect(clock.now(6000)).toBe(1000);
  });
});
