import { formatTime } from './format-time';

describe('formatTime', () => {
  test('0秒を正しくフォーマットする', () => {
    expect(formatTime(0)).toBe('0:00');
  });

  test('90秒を1:30にフォーマットする', () => {
    expect(formatTime(90)).toBe('1:30');
  });

  test('秒が2桁にパディングされる', () => {
    expect(formatTime(65)).toBe('1:05');
  });
});
