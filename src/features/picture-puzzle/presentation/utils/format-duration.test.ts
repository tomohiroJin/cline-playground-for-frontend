import { formatDuration } from './format-duration';

describe('formatDuration', () => {
  it.each([
    [0, '0秒'],
    [15, '15秒'],
    [60, '1分'],
    [150, '2分30秒'],
    [4200, '1時間10分'],
    [19800, '5時間30分'],
  ])('%i 秒を「%s」と表す', (seconds, text) => {
    expect(formatDuration(seconds)).toBe(text);
  });
});
