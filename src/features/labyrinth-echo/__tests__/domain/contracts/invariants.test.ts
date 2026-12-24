import { invariant } from '../../../domain/contracts/invariants';

describe('invariant', () => {
  it('条件がtruthyの場合は例外を投げない', () => {
    // Act & Assert
    expect(() => invariant(true, 'test')).not.toThrow();
    expect(() => invariant(1, 'test')).not.toThrow();
    expect(() => invariant('value', 'test')).not.toThrow();
  });

  it('条件がfalsyかつdetailなしの場合のエラーメッセージ', () => {
    // Arrange
    jest.spyOn(console, 'error').mockImplementation(() => {});

    // Act & Assert
    expect(() => invariant(false, 'testCtx')).toThrow('[迷宮の残響] Invariant violation in testCtx');

    jest.restoreAllMocks();
  });

  it('条件がfalsyかつdetail付きの場合のエラーメッセージ', () => {
    // Arrange
    jest.spyOn(console, 'error').mockImplementation(() => {});

    // Act & Assert
    expect(() => invariant(false, 'ctx', '詳細情報')).toThrow('Invariant violation in ctx: 詳細情報');

    jest.restoreAllMocks();
  });
});
