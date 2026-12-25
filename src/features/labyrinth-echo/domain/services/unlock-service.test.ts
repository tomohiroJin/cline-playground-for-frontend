/**
 * UnlockService（アンロック計算サービス）のテスト
 */
import { canPurchase, computeFx, createNewPlayer, earnedUnlocks, isGateOpen } from './unlock-service';
import { createTestFx, createDomainTestDifficulty } from '../../__tests__/helpers/factories';
import { FX_DEFAULTS } from '../models/unlock';
import { createMetaState } from '../models/meta-state';
import { UNLOCKS } from '../constants/unlock-defs';

describe('UnlockService', () => {
  describe('computeFx', () => {
    describe('正常系', () => {
      it('アンロックなしの場合はデフォルト値を返す', () => {
        // Arrange & Act
        const fx = computeFx([]);

        // Assert
        expect(fx).toEqual(FX_DEFAULTS);
      });

      it('加算効果が正しく集約される', () => {
        // Arrange — u2: hpBonus: 5
        // Act
        const fx = computeFx(['u2']);

        // Assert
        expect(fx.hpBonus).toBe(5);
      });

      it('乗算効果が正しく集約される', () => {
        // Arrange — u4: infoMult: 1.1, u14: infoMult: 1.15
        // Act
        const fx = computeFx(['u4', 'u14']);

        // Assert
        expect(fx.infoMult).toBeCloseTo(1.1 * 1.15);
      });

      it('ブール効果が正しく集約される', () => {
        // Arrange — u6: dangerSense: true
        // Act
        const fx = computeFx(['u6']);

        // Assert
        expect(fx.dangerSense).toBe(true);
      });

      it('複合効果が正しく集約される', () => {
        // Arrange — u26: hpBonus: 12, mentalBonus: 10
        // Act
        const fx = computeFx(['u26']);

        // Assert
        expect(fx.hpBonus).toBe(12);
        expect(fx.mentalBonus).toBe(10);
      });
    });

    describe('境界値', () => {
      it('存在しないIDは無視される', () => {
        // Arrange & Act
        const fx = computeFx(['nonexistent']);

        // Assert
        expect(fx).toEqual(FX_DEFAULTS);
      });
    });
  });

  describe('createNewPlayer', () => {
    describe('正常系', () => {
      it('基本難易度（normal）でプレイヤーが生成される', () => {
        // Arrange
        const diff = createDomainTestDifficulty();
        const fx = createTestFx();

        // Act
        const player = createNewPlayer(diff, fx);

        // Assert
        expect(player.hp).toBe(52); // BASE_HP(52) + hpBonus(0) + hpMod(0)
        expect(player.maxHp).toBe(52);
        expect(player.mn).toBe(33); // BASE_MN(33) + mentalBonus(0) + mnMod(0)
        expect(player.maxMn).toBe(33);
        expect(player.inf).toBe(5); // BASE_INF(5) + infoBonus(0)
        expect(player.statuses).toEqual([]);
      });

      it('FX効果が反映される', () => {
        // Arrange
        const diff = createDomainTestDifficulty();
        const fx = createTestFx({ hpBonus: 10, mentalBonus: 5, infoBonus: 3 });

        // Act
        const player = createNewPlayer(diff, fx);

        // Assert
        expect(player.hp).toBe(62); // 52 + 10
        expect(player.mn).toBe(38); // 33 + 5
        expect(player.inf).toBe(8); // 5 + 3
      });

      it('難易度修正が反映される', () => {
        // Arrange
        const diff = createDomainTestDifficulty({ modifiers: { hpMod: -15, mnMod: -12 } });
        const fx = createTestFx();

        // Act
        const player = createNewPlayer(diff, fx);

        // Assert
        expect(player.hp).toBe(37); // 52 - 15
        expect(player.mn).toBe(21); // 33 - 12
      });
    });

    describe('境界値（下限クランプ）', () => {
      // 再現: abyss(mnMod -20) ＋ 残響圧6(mnMod -6) ＋ lg_elna(mentalBonus -12)
      // → mn = 33 - 38 = -5 となり、クランプなしでは createPlayer が throw する（Issue #141）

      it('精神力が負になる組み合わせでも throw せず生成できる', () => {
        // Arrange: BASE_MN(33) を下回る合計修正（mnMod -26 + mentalBonus -12 = -38）
        const diff = createDomainTestDifficulty({ modifiers: { hpMod: 0, mnMod: -26 } });
        const fx = createTestFx({ mentalBonus: -12 });

        // Act & Assert
        expect(() => createNewPlayer(diff, fx)).not.toThrow();
      });

      it('精神力が負になる場合は mn/maxMn を最小1にクランプする', () => {
        // Arrange
        const diff = createDomainTestDifficulty({ modifiers: { hpMod: 0, mnMod: -26 } });
        const fx = createTestFx({ mentalBonus: -12 });

        // Act
        const player = createNewPlayer(diff, fx);

        // Assert
        expect(player.mn).toBe(1);
        expect(player.maxMn).toBe(1);
      });

      it('HPが負になる場合は hp/maxHp を最小1にクランプする', () => {
        // Arrange: BASE_HP(52) を下回る合計修正（hpMod -60）
        const diff = createDomainTestDifficulty({ modifiers: { hpMod: -60, mnMod: 0 } });
        const fx = createTestFx();

        // Act
        const player = createNewPlayer(diff, fx);

        // Assert
        expect(player.hp).toBe(1);
        expect(player.maxHp).toBe(1);
      });
    });
  });
});

describe('isGateOpen', () => {
  it('指定の難易度か、それより難しい難易度をクリアしていれば開く', () => {
    expect(isGateOpen(undefined, [])).toBe(true);
    expect(isGateOpen('normal', ['easy'])).toBe(false);
    expect(isGateOpen('normal', ['normal'])).toBe(true);
    expect(isGateOpen('normal', ['hard'])).toBe(true);
    expect(isGateOpen('abyss', ['easy', 'normal', 'hard'])).toBe(false);
  });
});

describe('遊び方を変える知見の関門', () => {
  it('探索者のクリアだけで、数値加算ではない特別の知見を1つ購入できる', () => {
    const meta = createMetaState({ kp: 200, clearedDifficulties: ['easy'] });
    const opened = UNLOCKS.filter(u => u.category === 'special' && canPurchase(u, meta));
    expect(opened.map(u => u.id)).toEqual(['u23']);
    expect(opened[0].effects).toEqual({ chainBoost: true });
  });
});

describe('earnedUnlocks', () => {
  it('条件を満たした未所持のものだけを返す', () => {
    expect(earnedUnlocks(createMetaState())).toEqual([]);
    expect(earnedUnlocks(createMetaState({ clearedDifficulties: ['easy', 'normal'], unlocked: ['u31'] }))).toEqual(['u32']);
  });
});
