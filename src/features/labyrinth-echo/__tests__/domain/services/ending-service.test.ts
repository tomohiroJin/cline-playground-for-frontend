/**
 * EndingService（エンディング判定サービス）のテスト
 */
import { determineEnding } from '../../../domain/services/ending-service';
import { createTestPlayer, createTestDifficulty } from '../../helpers/factories';
import type { Player } from '../../../domain/models/player';

describe('EndingService', () => {
  describe('determineEnding', () => {
    describe('難易度固有エンディング', () => {
      it('修羅で高ステータス生還時にabyss_perfectを返す', () => {
        // Arrange
        const player = createTestPlayer({ hp: 50, maxHp: 55, mn: 30, maxMn: 35, inf: 40, statuses: [] });
        const diff = createTestDifficulty({ id: 'abyss' });

        // Act
        const ending = determineEnding(player, [], diff);

        // Assert
        expect(ending.id).toBe('abyss_perfect');
      });

      it('修羅で通常生還時にabyss_clearを返す', () => {
        // Arrange
        const player = createTestPlayer({ hp: 20, maxHp: 55, mn: 10, maxMn: 35, inf: 5, statuses: [] });
        const diff = createTestDifficulty({ id: 'abyss' });

        // Act
        const ending = determineEnding(player, [], diff);

        // Assert
        expect(ending.id).toBe('abyss_clear');
      });

      it('求道者クリア時にhard_clearを返す', () => {
        // Arrange
        const player = createTestPlayer({ hp: 20, maxHp: 55, mn: 10, maxMn: 35, inf: 5, statuses: [] });
        const diff = createTestDifficulty({ id: 'hard' });

        // Act
        const ending = determineEnding(player, [], diff);

        // Assert
        expect(ending.id).toBe('hard_clear');
      });
    });

    describe('汎用エンディング', () => {
      it('HP/MN高く情報値高い場合にperfectを返す', () => {
        // Arrange
        const player = createTestPlayer({ hp: 50, maxHp: 55, mn: 30, maxMn: 35, inf: 40, statuses: [] });
        const diff = createTestDifficulty({ id: 'normal' });

        // Act
        const ending = determineEnding(player, [], diff);

        // Assert
        expect(ending.id).toBe('perfect');
      });

      it('情報値が高い場合にscholarを返す', () => {
        // Arrange
        const player = createTestPlayer({ hp: 20, maxHp: 55, mn: 10, maxMn: 35, inf: 45, statuses: [] });
        const diff = createTestDifficulty({ id: 'normal' });

        // Act
        const ending = determineEnding(player, [], diff);

        // Assert
        expect(ending.id).toBe('scholar');
      });

      it('HP25%以下の場合にbatteredを返す', () => {
        // Arrange
        const player = createTestPlayer({ hp: 10, maxHp: 55, mn: 30, maxMn: 35, inf: 5, statuses: [] });
        const diff = createTestDifficulty({ id: 'normal' });

        // Act
        const ending = determineEnding(player, [], diff);

        // Assert
        expect(ending.id).toBe('battered');
      });

      it('条件にマッチしない場合はstandardを返す', () => {
        // Arrange
        const player = createTestPlayer({ hp: 30, maxHp: 55, mn: 20, maxMn: 35, inf: 5, statuses: [] });
        const diff = createTestDifficulty({ id: 'normal' });

        // Act
        const ending = determineEnding(player, [], diff);

        // Assert
        expect(ending.id).toBe('standard');
      });
    });

    describe('優先度', () => {
      it('難易度エンディングが汎用エンディングより優先される', () => {
        // Arrange — 修羅 + perfect条件を同時に満たす
        const player = createTestPlayer({ hp: 50, maxHp: 55, mn: 30, maxMn: 35, inf: 40, statuses: [] });
        const diff = createTestDifficulty({ id: 'abyss' });

        // Act
        const ending = determineEnding(player, [], diff);

        // Assert
        expect(ending.id).toBe('abyss_perfect');
      });
    });
  });
});

// ヘルパー
const makePlayer = (overrides: Partial<Player> = {}): Player => ({
  hp: 50,
  maxHp: 100,
  mn: 30,
  maxMn: 60,
  inf: 10,
  statuses: [],
  ...overrides,
});

describe('EndingService 補完', () => {
  describe('determineEnding', () => {
    it('MN低下時にmadnessを返す', () => {
      // Arrange
      const player = makePlayer({ hp: 80, maxHp: 100, mn: 10, maxMn: 60, inf: 5, statuses: [] });

      // Act
      const ending = determineEnding(player, [], createTestDifficulty({ id: 'normal' }));

      // Assert
      expect(ending.id).toBe('madness');
    });

    it('呪い状態でcursedを返す', () => {
      // Arrange
      const player = makePlayer({ hp: 40, maxHp: 100, mn: 30, maxMn: 60, inf: 5, statuses: ['呪い'] });

      // Act
      const ending = determineEnding(player, [], createTestDifficulty({ id: 'normal' }));

      // Assert
      expect(ending.id).toBe('cursed');
    });

    it('出血+恐怖状態でcursedを返す', () => {
      // Arrange
      const player = makePlayer({ hp: 40, maxHp: 100, mn: 30, maxMn: 60, inf: 5, statuses: ['出血', '恐怖'] });

      // Act
      const ending = determineEnding(player, [], createTestDifficulty({ id: 'normal' }));

      // Assert
      expect(ending.id).toBe('cursed');
    });

    it('ironエンディング: HP50%超+ステータス異常ありの場合', () => {
      // Arrange
      const player = makePlayer({ hp: 60, maxHp: 100, mn: 30, maxMn: 60, inf: 5, statuses: ['負傷'] });

      // Act
      const ending = determineEnding(player, [], createTestDifficulty({ id: 'normal' }));

      // Assert
      expect(ending.id).toBe('iron');
    });

    it('veteranエンディング: ログ13件以上', () => {
      // Arrange
      const player = makePlayer({ hp: 40, maxHp: 100, mn: 30, maxMn: 60, inf: 5, statuses: [] });
      const log = Array.from({ length: 15 }, (_, i) => ({
        fl: 1,
        step: i,
        ch: `選択肢${i}`,
        hp: -5,
        mn: -3,
        inf: 2,
      }));

      // Act
      const ending = determineEnding(player, log, createTestDifficulty({ id: 'normal' }));

      // Assert
      expect(ending.id).toBe('veteran');
    });
  });
});
