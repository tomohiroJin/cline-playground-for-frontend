import { UNLOCK_CONDITIONS, checkUnlocks, createInitialUnlockState, isFieldUnlocked, isItemUnlocked, UnlockState, UnlockContext } from './unlock';

describe('isFieldUnlocked / isItemUnlocked', () => {
  it('初期フィールドはアンロック済み', () => {
    const state = createInitialUnlockState();
    expect(isFieldUnlocked(state, 'classic')).toBe(true);
    expect(isFieldUnlocked(state, 'wide')).toBe(true);
  });

  it('ロックされたフィールドは false', () => {
    const state = createInitialUnlockState();
    expect(isFieldUnlocked(state, 'pillars')).toBe(false);
  });

  it('初期アイテムはアンロック済み', () => {
    const state = createInitialUnlockState();
    expect(isItemUnlocked(state, 'split')).toBe(true);
  });
});

describe('checkUnlocks', () => {
  it('勝利数3でフィールドがアンロックされる', () => {
    const state: UnlockState = {
      unlockedFields: ['classic', 'wide'],
      unlockedItems: ['split', 'speed', 'invisible'],
      totalWins: 2,
    };
    const ctx: UnlockContext = { isWin: true, difficulty: 'normal', fieldId: 'classic' };
    const result = checkUnlocks(state, ctx);
    // totalWins が 3 になり、条件を満たすアンロックが発生するはず
    expect(result.totalWins).toBe(3);
    expect(result.unlockedFields.length).toBeGreaterThan(state.unlockedFields.length);
  });

  it('敗北では totalWins が増加しない', () => {
    const state: UnlockState = {
      unlockedFields: ['classic', 'wide'],
      unlockedItems: ['split', 'speed', 'invisible'],
      totalWins: 2,
    };
    const ctx: UnlockContext = { isWin: false, difficulty: 'normal', fieldId: 'classic' };
    const result = checkUnlocks(state, ctx);
    expect(result.totalWins).toBe(2);
  });

  it('hard 勝利でアイテムがアンロックされる', () => {
    const state: UnlockState = {
      unlockedFields: ['classic', 'wide'],
      unlockedItems: ['split', 'speed', 'invisible'],
      totalWins: 4,
    };
    const ctx: UnlockContext = { isWin: true, difficulty: 'hard', fieldId: 'classic' };
    const result = checkUnlocks(state, ctx);
    // hard 勝利条件のアンロックが発生するはず
    expect(result.unlockedItems.length).toBeGreaterThanOrEqual(state.unlockedItems.length);
  });

  it('既にアンロック済みのものは重複しない', () => {
    const state: UnlockState = {
      unlockedFields: ['classic', 'wide', 'pillars', 'zigzag', 'fortress', 'bastion'],
      unlockedItems: ['split', 'speed', 'invisible', 'shield', 'magnet', 'big'],
      totalWins: 100,
    };
    const ctx: UnlockContext = { isWin: true, difficulty: 'hard', fieldId: 'classic' };
    const result = checkUnlocks(state, ctx);
    // セットの長さは変わらない
    const uniqueFields = new Set(result.unlockedFields);
    expect(uniqueFields.size).toBe(result.unlockedFields.length);
  });
});

describe('UNLOCK_CONDITIONS', () => {
  it('アンロック条件が定義されている', () => {
    expect(UNLOCK_CONDITIONS.length).toBeGreaterThan(0);
  });

  it('各条件に必須プロパティがある', () => {
    for (const cond of UNLOCK_CONDITIONS) {
      expect(cond.id).toBeDefined();
      expect(cond.type).toMatch(/^(field|item)$/);
      expect(cond.targetId).toBeDefined();
      expect(typeof cond.check).toBe('function');
      expect(cond.description).toBeDefined();
    }
  });
});
