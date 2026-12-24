/**
 * challenge-service のテスト
 */
import { applyChallenge } from './challenge-service';
import { makeRun } from '../../__tests__/test-helpers';
import type { ChallengeDef } from '../types/challenge';
import { CHALLENGES } from '../constants/achievement';

describe('domain/challenge/challenge-service', () => {
  describe('applyChallenge', () => {
    it('HP倍率チャレンジを適用する', () => {
      const run = makeRun({ hp: 80, mhp: 80 });
      const challenge: ChallengeDef = {
        id: 'test_hp',
        name: 'HP半減',
        description: 'HP半減チャレンジ',
        modifiers: [{ type: 'hp_multiplier', value: 0.5 }],
        icon: '💔',
      };
      const result = applyChallenge(run, challenge);
      expect(result.mhp).toBe(40);
      expect(result.hp).toBeLessThanOrEqual(40);
      expect(result.challengeId).toBe('test_hp');
    });

    it('回復禁止チャレンジを適用する', () => {
      const run = makeRun();
      const challenge: ChallengeDef = {
        id: 'test_no_heal',
        name: '回復禁止',
        description: '回復禁止チャレンジ',
        modifiers: [{ type: 'no_healing' }],
        icon: '🚫',
      };
      const result = applyChallenge(run, challenge);
      expect(result.noHealing).toBe(true);
    });

    it('エンドレスチャレンジを適用する', () => {
      const run = makeRun();
      const challenge: ChallengeDef = {
        id: 'test_endless',
        name: 'エンドレス',
        description: 'エンドレスチャレンジ',
        modifiers: [{ type: 'endless' }],
        icon: '♾️',
      };
      const result = applyChallenge(run, challenge);
      expect(result.isEndless).toBe(true);
      expect(result.endlessWave).toBe(0);
    });
  });
});

describe('applyChallenge', () => {
  it('脆き肉体: HPが半減し敵ATK+25%される', () => {
    const run = makeRun({ hp: 80, mhp: 80 });
    const challenge = CHALLENGES.find(c => c.id === 'fragile')!;
    const next = applyChallenge(run, challenge);
    expect(next.mhp).toBe(40);
    expect(next.hp).toBe(40);
  });

  it('原始回帰: 進化制限が設定される', () => {
    const run = makeRun();
    const challenge = CHALLENGES.find(c => c.id === 'minimalist')!;
    const next = applyChallenge(run, challenge);
    expect(next.maxEvo).toBe(5);
  });

  it('生存競争: 制限時間が設定される', () => {
    const run = makeRun();
    const challenge = CHALLENGES.find(c => c.id === 'time_trial')!;
    const next = applyChallenge(run, challenge);
    expect(next.timeLimit).toBe(600);
  });

  it('チャレンジ適用はイミュータブルである', () => {
    const run = makeRun();
    const challenge = CHALLENGES.find(c => c.id === 'fragile')!;
    const next = applyChallenge(run, challenge);
    expect(next).not.toBe(run);
    expect(run.mhp).toBe(80); // 元の値は変わらない
  });
});
