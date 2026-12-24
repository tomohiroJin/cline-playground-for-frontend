import { lightenColor, darkenColor, getPuckColorBySpeed, getTrailLengthBySpeed } from './renderer-utils';

describe('lightenColor', () => {
  it('#3498db を 40 明るくすると RGB 各成分が 40 増加する', () => {
    const result = lightenColor('#3498db', 40);
    // #34=52, #98=152, #db=219
    // 52+40=92, 152+40=192, 219+40=255(clamped)
    expect(result).toBe('rgb(92, 192, 255)');
  });

  it('成分が 255 を超えないようにクランプされる', () => {
    const result = lightenColor('#ffffff', 10);
    expect(result).toBe('rgb(255, 255, 255)');
  });

  it('#000000 を 100 明るくすると rgb(100, 100, 100) になる', () => {
    const result = lightenColor('#000000', 100);
    expect(result).toBe('rgb(100, 100, 100)');
  });
});

describe('darkenColor', () => {
  it('#3498db を 40 暗くすると RGB 各成分が 40 減少する', () => {
    const result = darkenColor('#3498db', 40);
    // 52-40=12, 152-40=112, 219-40=179
    expect(result).toBe('rgb(12, 112, 179)');
  });

  it('成分が 0 未満にならないようにクランプされる', () => {
    const result = darkenColor('#000000', 10);
    expect(result).toBe('rgb(0, 0, 0)');
  });

  it('#e74c3c を 60 暗くすると正しい値になる', () => {
    const result = darkenColor('#e74c3c', 60);
    // #e7=231, #4c=76, #3c=60
    // 231-60=171, 76-60=16, 60-60=0
    expect(result).toBe('rgb(171, 16, 0)');
  });
});

describe('速さごとの見た目', () => {
  it.each([
    [8, '#ffffff', 8],
    [8.1, '#ffdd00', 12],
    [13, '#ffdd00', 12],
    [13.1, '#ff4444', 16],
  ])('速さ %s のパックの色は %s、軌跡の長さは %s', (speed, color, length) => {
    expect(getPuckColorBySpeed(speed)).toBe(color);
    expect(getTrailLengthBySpeed(speed)).toBe(length);
  });
});
