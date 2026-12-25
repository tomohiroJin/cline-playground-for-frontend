import { MockClockProvider } from '../../__tests__/mocks/mock-clock-provider';
import { PausableClock } from './pausable-clock';

describe('一時停止できる時計', () => {
  it('止めていないときは元の時計と同じ時刻を返す', () => {
    const source = new MockClockProvider(1000);
    const clock = new PausableClock(source);
    source.advance(500);
    expect(clock.now()).toBe(1500);
  });

  it('止めている間は進まず、再開すると続きから進む', () => {
    const source = new MockClockProvider(1000);
    const clock = new PausableClock(source);
    clock.pause();
    source.advance(5000);
    expect(clock.now()).toBe(1000);
    clock.resume();
    expect(clock.now()).toBe(1000);
    source.advance(200);
    expect(clock.now()).toBe(1200);
  });

  it('二重に止めたり、止めずに再開したりしても時刻がずれない', () => {
    const source = new MockClockProvider(1000);
    const clock = new PausableClock(source);
    clock.resume();
    clock.pause();
    source.advance(100);
    clock.pause();
    source.advance(100);
    clock.resume();
    clock.resume();
    source.advance(50);
    expect(clock.now()).toBe(1050);
  });
});
