/**
 * DbC アサーション関数のテスト
 */
import {
  require as requireContract,
  ensure,
  invariant,
  assertCondition,
  assertNumberInRange,
  assertIntegerInRange,
} from './assertions';

describe('DbC アサーション関数', () => {
  describe('require（事前条件）', () => {
    it('条件が真の場合はエラーを投げない', () => {
      expect(() => requireContract(true, 'テスト')).not.toThrow();
    });

    it('条件が偽の場合は PreconditionError を投げる', () => {
      expect(() => requireContract(false, 'HPは0より大きい必要があります'))
        .toThrow('事前条件違反: HPは0より大きい必要があります');
    });
  });

  describe('ensure（事後条件）', () => {
    it('条件が真の場合はエラーを投げない', () => {
      expect(() => ensure(true, 'テスト')).not.toThrow();
    });

    it('条件が偽の場合は PostconditionError を投げる', () => {
      expect(() => ensure(false, 'HPが0未満になりました'))
        .toThrow('事後条件違反: HPが0未満になりました');
    });
  });

  describe('invariant（不変条件）', () => {
    it('条件が真の場合はエラーを投げない', () => {
      expect(() => invariant(true, 'テスト')).not.toThrow();
    });

    it('条件が偽の場合は InvariantError を投げる', () => {
      expect(() => invariant(false, '敵HPは0未満にはならない'))
        .toThrow('不変条件違反: 敵HPは0未満にはならない');
    });
  });
});

describe('範囲と汎用のアサーション', () => {
  describe('assertCondition', () => {
    it('条件が真の場合は例外を投げない', () => {
      expect(() => assertCondition(true, 'ok')).not.toThrow();
    });

    it('条件が偽の場合は例外を投げる', () => {
      expect(() => assertCondition(false, 'failed')).toThrow('failed');
    });
  });

  describe('assertNumberInRange', () => {
    it('範囲内の値を許可する', () => {
      expect(() => assertNumberInRange(0.5, 0, 1, 'ratio')).not.toThrow();
    });

    it('範囲外の値を拒否する', () => {
      expect(() => assertNumberInRange(1.5, 0, 1, 'ratio')).toThrow();
    });
  });

  describe('assertIntegerInRange', () => {
    it('範囲内の整数を許可する', () => {
      expect(() => assertIntegerInRange(3, 0, 5, 'count')).not.toThrow();
    });

    it('小数を拒否する', () => {
      expect(() => assertIntegerInRange(1.2, 0, 5, 'count')).toThrow();
    });
  });
});
