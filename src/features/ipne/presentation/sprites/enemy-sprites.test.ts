/**
 * 敵の絵のテスト
 */
import {
  PATROL_ATTACK_FRAME,
  CHARGE_RUSH_FRAME,
  RANGED_CAST_FRAME,
  SPECIMEN_MUTATE_FRAME,
  BOSS_DAMAGE_FRAME,
  MINI_BOSS_DAMAGE_FRAME,
  MEGA_BOSS_DAMAGE_FRAME,
  PATROL_DAMAGE_FRAME,
  CHARGE_DAMAGE_FRAME,
  RANGED_DAMAGE_FRAME,
  SPECIMEN_DAMAGE_FRAME,
  PATROL_SPRITE_SHEET,
  CHARGE_SPRITE_SHEET,
  RANGED_SPRITE_SHEET,
  SPECIMEN_SPRITE_SHEET,
  BOSS_SPRITE_SHEET,
  MINI_BOSS_SPRITE_SHEET,
  MEGA_BOSS_SPRITE_SHEET,
  PATROL_WINDUP_FRAME,
  CHARGE_WINDUP_FRAME,
  RANGED_WINDUP_FRAME,
  SPECIMEN_WINDUP_FRAME,
  BOSS_WINDUP_FRAME,
  MINI_BOSS_WINDUP_FRAME,
  MEGA_BOSS_WINDUP_FRAME,
  BOSS_ATTACK_FRAME,
  MINI_BOSS_ATTACK_FRAME,
  MEGA_BOSS_ATTACK_FRAME,
} from './enemy-sprites';
import type { SpriteDefinition } from './sprite-data';
import { getGlowSprite } from './sprite-sculptor';

const ENEMY_ART = [
  ['PATROL', PATROL_SPRITE_SHEET, PATROL_WINDUP_FRAME, PATROL_ATTACK_FRAME, PATROL_DAMAGE_FRAME],
  ['CHARGE', CHARGE_SPRITE_SHEET, CHARGE_WINDUP_FRAME, CHARGE_RUSH_FRAME, CHARGE_DAMAGE_FRAME],
  ['RANGED', RANGED_SPRITE_SHEET, RANGED_WINDUP_FRAME, RANGED_CAST_FRAME, RANGED_DAMAGE_FRAME],
  ['SPECIMEN', SPECIMEN_SPRITE_SHEET, SPECIMEN_WINDUP_FRAME, SPECIMEN_MUTATE_FRAME, SPECIMEN_DAMAGE_FRAME],
  ['BOSS', BOSS_SPRITE_SHEET, BOSS_WINDUP_FRAME, BOSS_ATTACK_FRAME, BOSS_DAMAGE_FRAME],
  ['MINI_BOSS', MINI_BOSS_SPRITE_SHEET, MINI_BOSS_WINDUP_FRAME, MINI_BOSS_ATTACK_FRAME, MINI_BOSS_DAMAGE_FRAME],
  ['MEGA_BOSS', MEGA_BOSS_SPRITE_SHEET, MEGA_BOSS_WINDUP_FRAME, MEGA_BOSS_ATTACK_FRAME, MEGA_BOSS_DAMAGE_FRAME],
] as const;

describe.each(ENEMY_ART)('%s の絵', (_name, sheet, windup, attack, damage) => {
  const [idle] = sheet.sprites;

  it('普段・溜め・攻撃・被弾は、同じ大きさと色で、互いに違う絵になる', () => {
    const frames = [idle, windup, attack, damage];
    for (const frame of frames) {
      expect([frame.width, frame.height]).toEqual([idle.width, idle.height]);
      expect(frame.palette).toEqual(idle.palette);
    }
    expect(new Set(frames.map(({ pixels }) => JSON.stringify(pixels))).size).toBe(frames.length);
  });

  it('溜めと攻撃では、普段より光る所が広がる（構えに気づけるように）', () => {
    const countGlow = (sprite: SpriteDefinition) =>
      getGlowSprite(sprite)?.pixels.flat().filter(color => color !== 0).length ?? 0;
    expect(countGlow(idle)).toBeGreaterThan(0);
    expect(countGlow(windup)).toBeGreaterThan(countGlow(idle));
    expect(countGlow(attack)).toBeGreaterThan(countGlow(idle));
  });
});

describe('状態フレームのパレット index 範囲', () => {
  // ピクセル編集で範囲外 index を指定すると描画時に診断用マゼンタへフォールバックする。
  // 既存の不変条件テストはベースフレームとの比較のみで index 自体は見ていないため、
  // 全状態フレームについて「0 <= v < palette.length」を直接検証して穴を塞ぐ。
  const stateFrames = [
    ['PATROL_ATTACK_FRAME', PATROL_ATTACK_FRAME],
    ['CHARGE_RUSH_FRAME', CHARGE_RUSH_FRAME],
    ['RANGED_CAST_FRAME', RANGED_CAST_FRAME],
    ['SPECIMEN_MUTATE_FRAME', SPECIMEN_MUTATE_FRAME],
    ['BOSS_ATTACK_FRAME', BOSS_ATTACK_FRAME],
    ['MINI_BOSS_ATTACK_FRAME', MINI_BOSS_ATTACK_FRAME],
    ['MEGA_BOSS_ATTACK_FRAME', MEGA_BOSS_ATTACK_FRAME],
    ['PATROL_DAMAGE_FRAME', PATROL_DAMAGE_FRAME],
    ['CHARGE_DAMAGE_FRAME', CHARGE_DAMAGE_FRAME],
    ['RANGED_DAMAGE_FRAME', RANGED_DAMAGE_FRAME],
    ['SPECIMEN_DAMAGE_FRAME', SPECIMEN_DAMAGE_FRAME],
    ['BOSS_DAMAGE_FRAME', BOSS_DAMAGE_FRAME],
    ['MINI_BOSS_DAMAGE_FRAME', MINI_BOSS_DAMAGE_FRAME],
    ['MEGA_BOSS_DAMAGE_FRAME', MEGA_BOSS_DAMAGE_FRAME],
    ['PATROL_WINDUP_FRAME', PATROL_WINDUP_FRAME],
    ['CHARGE_WINDUP_FRAME', CHARGE_WINDUP_FRAME],
    ['RANGED_WINDUP_FRAME', RANGED_WINDUP_FRAME],
    ['SPECIMEN_WINDUP_FRAME', SPECIMEN_WINDUP_FRAME],
    ['BOSS_WINDUP_FRAME', BOSS_WINDUP_FRAME],
    ['MINI_BOSS_WINDUP_FRAME', MINI_BOSS_WINDUP_FRAME],
    ['MEGA_BOSS_WINDUP_FRAME', MEGA_BOSS_WINDUP_FRAME],
  ] as const;

  it.each(stateFrames)('%s: 全ピクセル値がパレット範囲内（0 <= v < palette.length）', (_name, frame) => {
    const outOfRange: string[] = [];
    for (let y = 0; y < frame.height; y++) {
      for (let x = 0; x < frame.width; x++) {
        const v = frame.pixels[y][x];
        if (v < 0 || v >= frame.palette.length) {
          outOfRange.push(`(${x},${y})=${v}`);
        }
      }
    }
    expect(outOfRange).toEqual([]);
  });
});
