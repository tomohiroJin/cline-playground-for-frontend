// キーボード入力アダプターのテスト

import { createKeyboardAdapter } from './keyboard-adapter';

const steer = (mode: string, player: number, keys: Record<string, boolean>) => {
  const { left, right } = createKeyboardAdapter({ current: keys }, { current: { L: false, R: false, D: false } }, mode)
    .getPlayerInput(player);
  return { left, right };
};

describe('createKeyboardAdapter', () => {
  it('ソロでは ← / → でも曲がれる', () => {
    expect(steer('solo', 0, { ArrowLeft: true })).toEqual({ left: true, right: false });
    expect(steer('solo', 0, { ArrowRight: true })).toEqual({ left: false, right: true });
    expect(steer('solo', 0, { a: true })).toEqual({ left: true, right: false });
  });

  it('2人対戦の ← / → は P2 だけに効く', () => {
    expect(steer('2p', 0, { ArrowLeft: true })).toEqual({ left: false, right: false });
    expect(steer('2p', 1, { ArrowLeft: true })).toEqual({ left: true, right: false });
  });

  it('タッチのボタンで、曲がりながらドリフトできる', () => {
    const adapter = createKeyboardAdapter({ current: {} }, { current: { L: true, R: false, D: true } }, 'solo');
    expect(adapter.getPlayerInput(0)).toEqual({ left: true, right: false, handbrake: true });
  });
});
