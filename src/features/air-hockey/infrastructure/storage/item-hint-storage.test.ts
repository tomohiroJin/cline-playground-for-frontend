/**
 * 物の受け取り方の案内を見せたかの保存のテスト
 */
import { isItemHintSeen, markItemHintSeen } from './item-hint-storage';

describe('物の受け取り方の案内を見せたかの保存', () => {
  beforeEach(() => localStorage.clear());
  afterEach(() => jest.restoreAllMocks());

  it('見せるまでは false、見せたあとは true になる', () => {
    expect(isItemHintSeen()).toBe(false);
    markItemHintSeen();
    expect(isItemHintSeen()).toBe(true);
  });

  it('保存できない環境でも、試合を止めない', () => {
    jest.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new Error('QuotaExceeded'); });
    jest.spyOn(Storage.prototype, 'getItem').mockImplementation(() => { throw new Error('SecurityError'); });
    expect(() => markItemHintSeen()).not.toThrow();
    expect(isItemHintSeen()).toBe(true);
  });
});
