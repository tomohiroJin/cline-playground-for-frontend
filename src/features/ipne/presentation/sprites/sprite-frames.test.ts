/**
 * 敵・攻撃エフェクトのスプライトのフレーム数と大きさのテスト
 */

import {
  PATROL_SPRITE_SHEET,
  CHARGE_SPRITE_SHEET,
  RANGED_SPRITE_SHEET,
  SPECIMEN_SPRITE_SHEET,
  BOSS_SPRITE_SHEET,
  MINI_BOSS_SPRITE_SHEET,
  MEGA_BOSS_SPRITE_SHEET,
} from './enemy-sprites';
import { ATTACK_SLASH_SPRITE_SHEET } from './effect-sprites';
import { SpriteDefinition } from './sprite-data';

// ============================================================================
// 敵スプライトフレーム数強化
// ============================================================================

describe('敵スプライトフレーム数強化', () => {
  describe('巡回型', () => {
    it('4フレームであること', () => {
      expect(PATROL_SPRITE_SHEET.sprites).toHaveLength(4);
    });

    it('frameDurationが250msであること', () => {
      expect(PATROL_SPRITE_SHEET.frameDuration).toBe(250);
    });

    it('全フレームが32x32であること', () => {
      PATROL_SPRITE_SHEET.sprites.forEach((sprite) => {
        expect(sprite.width).toBe(32);
        expect(sprite.height).toBe(32);
        expect(sprite.pixels).toHaveLength(32);
        sprite.pixels.forEach((row) => {
          expect(row).toHaveLength(32);
        });
      });
    });
  });

  describe('チャージ（ビースト）', () => {
    it('4フレームであること', () => {
      expect(CHARGE_SPRITE_SHEET.sprites).toHaveLength(4);
    });

    it('frameDurationが200msであること', () => {
      expect(CHARGE_SPRITE_SHEET.frameDuration).toBe(200);
    });

    it('全フレームが32x32であること', () => {
      CHARGE_SPRITE_SHEET.sprites.forEach((sprite) => {
        expect(sprite.width).toBe(32);
        expect(sprite.height).toBe(32);
        expect(sprite.pixels).toHaveLength(32);
        sprite.pixels.forEach((row) => {
          expect(row).toHaveLength(32);
        });
      });
    });
  });

  describe('レンジ（メイジ）', () => {
    it('4フレームであること', () => {
      expect(RANGED_SPRITE_SHEET.sprites).toHaveLength(4);
    });

    it('frameDurationが300msであること', () => {
      expect(RANGED_SPRITE_SHEET.frameDuration).toBe(300);
    });

    it('全フレームが32x32であること', () => {
      RANGED_SPRITE_SHEET.sprites.forEach((sprite) => {
        expect(sprite.width).toBe(32);
        expect(sprite.height).toBe(32);
        expect(sprite.pixels).toHaveLength(32);
        sprite.pixels.forEach((row) => {
          expect(row).toHaveLength(32);
        });
      });
    });
  });

  describe('スペシメン', () => {
    it('4フレームであること', () => {
      expect(SPECIMEN_SPRITE_SHEET.sprites).toHaveLength(4);
    });

    it('frameDurationが350msであること', () => {
      expect(SPECIMEN_SPRITE_SHEET.frameDuration).toBe(350);
    });

    it('全フレームが32x32であること', () => {
      SPECIMEN_SPRITE_SHEET.sprites.forEach((sprite) => {
        expect(sprite.width).toBe(32);
        expect(sprite.height).toBe(32);
        expect(sprite.pixels).toHaveLength(32);
        sprite.pixels.forEach((row) => {
          expect(row).toHaveLength(32);
        });
      });
    });
  });

  describe('ボス', () => {
    it('4フレームを維持すること', () => {
      expect(BOSS_SPRITE_SHEET.sprites).toHaveLength(4);
    });

    it('frameDurationが250msを維持すること', () => {
      expect(BOSS_SPRITE_SHEET.frameDuration).toBe(250);
    });

    it('全フレームが48x48であること', () => {
      BOSS_SPRITE_SHEET.sprites.forEach((sprite) => {
        expect(sprite.width).toBe(48);
        expect(sprite.height).toBe(48);
      });
    });
  });

  describe('ミニボス', () => {
    it('4フレームであること', () => {
      expect(MINI_BOSS_SPRITE_SHEET.sprites).toHaveLength(4);
    });

    it('frameDurationが200msであること', () => {
      expect(MINI_BOSS_SPRITE_SHEET.frameDuration).toBe(200);
    });

    it('全フレームが40x40であること', () => {
      MINI_BOSS_SPRITE_SHEET.sprites.forEach((sprite) => {
        expect(sprite.width).toBe(40);
        expect(sprite.height).toBe(40);
        expect(sprite.pixels).toHaveLength(40);
        sprite.pixels.forEach((row) => {
          expect(row).toHaveLength(40);
        });
      });
    });
  });

  describe('メガボス', () => {
    it('4フレームであること', () => {
      expect(MEGA_BOSS_SPRITE_SHEET.sprites).toHaveLength(4);
    });

    it('frameDurationが200msであること', () => {
      expect(MEGA_BOSS_SPRITE_SHEET.frameDuration).toBe(200);
    });

    it('全フレームが56x56であること', () => {
      MEGA_BOSS_SPRITE_SHEET.sprites.forEach((sprite) => {
        expect(sprite.width).toBe(56);
        expect(sprite.height).toBe(56);
        expect(sprite.pixels).toHaveLength(56);
        sprite.pixels.forEach((row) => {
          expect(row).toHaveLength(56);
        });
      });
    });
  });

  describe('全敵タイプ共通', () => {
    it('全スプライトのパレットインデックスが有効範囲内であること', () => {
      const sheets = [
        PATROL_SPRITE_SHEET,
        CHARGE_SPRITE_SHEET,
        RANGED_SPRITE_SHEET,
        SPECIMEN_SPRITE_SHEET,
        BOSS_SPRITE_SHEET,
        MINI_BOSS_SPRITE_SHEET,
        MEGA_BOSS_SPRITE_SHEET,
      ];

      sheets.forEach((sheet) => {
        sheet.sprites.forEach((sprite) => {
          const maxIndex = sprite.palette.length - 1;
          sprite.pixels.forEach((row, _y) => {
            row.forEach((pixel, _x) => {
              expect(pixel).toBeGreaterThanOrEqual(0);
              expect(pixel).toBeLessThanOrEqual(maxIndex);
            });
          });
        });
      });
    });
  });
});

// ============================================================================
// エフェクトスプライト品質向上
// ============================================================================

/** スプライトのパレットインデックス有効性を検証するヘルパー */
function validateSpriteIntegrity(sprite: SpriteDefinition, label: string) {
  const maxIndex = sprite.palette.length - 1;
  expect(sprite.pixels).toHaveLength(sprite.height);
  sprite.pixels.forEach((row, y) => {
    expect(row).toHaveLength(sprite.width);
    row.forEach((pixel, x) => {
      if (pixel < 0 || pixel > maxIndex) {
        fail(`${label}: 無効なパレットインデックス ${pixel} at (${x}, ${y}), max=${maxIndex}`);
      }
    });
  });
}

describe('エフェクトスプライト品質向上', () => {
  describe('エフェクトスプライト', () => {
    it('攻撃斬撃エフェクトが3フレーム32x32であること', () => {
      expect(ATTACK_SLASH_SPRITE_SHEET.sprites).toHaveLength(3);
      ATTACK_SLASH_SPRITE_SHEET.sprites.forEach((sprite) => {
        expect(sprite.width).toBe(32);
        expect(sprite.height).toBe(32);
        validateSpriteIntegrity(sprite, '攻撃斬撃エフェクト');
      });
    });
  });
});
