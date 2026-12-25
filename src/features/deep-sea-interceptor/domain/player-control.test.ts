import { isShooting, stickToDirection } from './player-control';

describe('stickToDirection', () => {
  it('斜めに倒すと、縦と横の両方へ動くこと', () => {
    const { dx, dy } = stickToDirection(50, -50, 100);
    expect(dx).toBeGreaterThan(0.5);
    expect(dy).toBeLessThan(-0.5);
  });

  it('どの向きに深く倒しても、速さが1を超えないこと', () => {
    for (const [x, y] of [[500, 0], [300, 300], [-80, 90], [0, -100]]) {
      const { dx, dy } = stickToDirection(x, y, 100);
      expect(Math.hypot(dx, dy)).toBeCloseTo(1);
    }
  });

  it('中心のわずかなずれでは動かないこと', () => {
    expect(stickToDirection(5, -8, 100)).toEqual({ dx: 0, dy: 0 });
  });

  it('浅く倒すとゆっくり動くこと', () => {
    const { dx } = stickToDirection(30, 0, 100);
    expect(dx).toBeGreaterThan(0);
    expect(dx).toBeLessThan(1);
  });
});

describe('isShooting', () => {
  it('Z キーか SHOT ボタンを押している間だけ true になること', () => {
    const idle = { dx: 0, dy: 0 };
    expect(isShooting({}, idle)).toBe(false);
    expect(isShooting({ z: true }, idle)).toBe(true);
    expect(isShooting({ z: false }, { ...idle, shoot: true })).toBe(true);
  });
});
