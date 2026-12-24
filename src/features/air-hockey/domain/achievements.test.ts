import { EntityFactory } from './entities';
import { MatchStats } from './types';
import { ACHIEVEMENTS, checkAchievements, AchievementCheckContext } from './achievements';

describe('実績定義', () => {
  it('全実績が定義されている', () => {
    const ids = ACHIEVEMENTS.map(a => a.id);
    expect(ids).toContain('first_win');
    expect(ids).toContain('perfect');
    expect(ids).toContain('streak_3');
    expect(ids).toContain('streak_5');
    expect(ids).toContain('hard_win');
    expect(ids).toContain('all_fields');
    expect(ids).toContain('comeback');
    expect(ids).toContain('speed_demon');
    expect(ids).toContain('item_master');
  });

  it('各実績が id, name, description を持つ', () => {
    ACHIEVEMENTS.forEach(a => {
      expect(a.id).toBeTruthy();
      expect(a.name).toBeTruthy();
      expect(a.description).toBeTruthy();
    });
  });
});

describe('実績判定', () => {
  const baseContext: AchievementCheckContext = {
    winner: 'player',
    scores: { p: 3, c: 0 },
    difficulty: 'normal',
    fieldId: 'classic',
    stats: EntityFactory.createMatchStats(),
    winStreak: 0,
    maxScoreDiff: 0,
    fieldsWon: [],
    itemTypesUsed: [],
  };

  it('初勝利: プレイヤーが勝利した場合に解除', () => {
    const ctx: AchievementCheckContext = { ...baseContext, winner: 'player' };
    const unlocked = checkAchievements(ctx, []);
    expect(unlocked.map(a => a.id)).toContain('first_win');
  });

  it('初勝利: 既に解除済みの場合は重複しない', () => {
    const ctx: AchievementCheckContext = { ...baseContext, winner: 'player' };
    const unlocked = checkAchievements(ctx, ['first_win']);
    expect(unlocked.map(a => a.id)).not.toContain('first_win');
  });

  it('パーフェクト: 無失点勝利で解除', () => {
    const ctx: AchievementCheckContext = { ...baseContext, scores: { p: 3, c: 0 } };
    const unlocked = checkAchievements(ctx, []);
    expect(unlocked.map(a => a.id)).toContain('perfect');
  });

  it('パーフェクト: 失点がある場合は解除されない', () => {
    const ctx: AchievementCheckContext = { ...baseContext, scores: { p: 3, c: 1 } };
    const unlocked = checkAchievements(ctx, []);
    expect(unlocked.map(a => a.id)).not.toContain('perfect');
  });

  it('3連勝: winStreak が 3 以上で解除', () => {
    const ctx: AchievementCheckContext = { ...baseContext, winStreak: 3 };
    const unlocked = checkAchievements(ctx, []);
    expect(unlocked.map(a => a.id)).toContain('streak_3');
  });

  it('5連勝: winStreak が 5 以上で解除', () => {
    const ctx: AchievementCheckContext = { ...baseContext, winStreak: 5 };
    const unlocked = checkAchievements(ctx, []);
    expect(unlocked.map(a => a.id)).toContain('streak_5');
  });

  it('ハードモード制覇: Hard で勝利した場合に解除', () => {
    const ctx: AchievementCheckContext = { ...baseContext, difficulty: 'hard' };
    const unlocked = checkAchievements(ctx, []);
    expect(unlocked.map(a => a.id)).toContain('hard_win');
  });

  it('ハードモード制覇: Easy/Normal では解除されない', () => {
    const ctxEasy: AchievementCheckContext = { ...baseContext, difficulty: 'easy' };
    const ctxNormal: AchievementCheckContext = { ...baseContext, difficulty: 'normal' };
    expect(checkAchievements(ctxEasy, []).map(a => a.id)).not.toContain('hard_win');
    expect(checkAchievements(ctxNormal, []).map(a => a.id)).not.toContain('hard_win');
  });

  it('フィールドマスター: 全フィールドで勝利した場合に解除', () => {
    const allFields = ['classic', 'wide', 'pillars', 'zigzag', 'fortress', 'bastion'];
    const ctx: AchievementCheckContext = { ...baseContext, fieldsWon: allFields };
    const unlocked = checkAchievements(ctx, []);
    expect(unlocked.map(a => a.id)).toContain('all_fields');
  });

  it('大逆転: 3点差以上から逆転勝利で解除', () => {
    const ctx: AchievementCheckContext = { ...baseContext, maxScoreDiff: 3 };
    const unlocked = checkAchievements(ctx, []);
    expect(unlocked.map(a => a.id)).toContain('comeback');
  });

  it('大逆転: 2点差以下では解除されない', () => {
    const ctx: AchievementCheckContext = { ...baseContext, maxScoreDiff: 2 };
    const unlocked = checkAchievements(ctx, []);
    expect(unlocked.map(a => a.id)).not.toContain('comeback');
  });

  it('スピードデーモン: パック速度 15 以上で解除', () => {
    const stats: MatchStats = { ...EntityFactory.createMatchStats(), maxPuckSpeed: 15 };
    const ctx: AchievementCheckContext = { ...baseContext, stats };
    const unlocked = checkAchievements(ctx, []);
    expect(unlocked.map(a => a.id)).toContain('speed_demon');
  });

  it('アイテムコレクター: 全種類のアイテムを使用で解除', () => {
    const allItems = ['split', 'speed', 'invisible', 'shield', 'magnet', 'big'];
    const ctx: AchievementCheckContext = { ...baseContext, itemTypesUsed: allItems };
    const unlocked = checkAchievements(ctx, []);
    expect(unlocked.map(a => a.id)).toContain('item_master');
  });

  it('敗北時は勝利系の実績が解除されない', () => {
    const ctx: AchievementCheckContext = { ...baseContext, winner: 'cpu' };
    const unlocked = checkAchievements(ctx, []);
    const winAchievements = ['first_win', 'perfect', 'streak_3', 'hard_win', 'all_fields', 'comeback'];
    winAchievements.forEach(id => {
      expect(unlocked.map(a => a.id)).not.toContain(id);
    });
  });
});
