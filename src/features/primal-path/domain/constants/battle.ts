/**
 * 戦闘関連の定数
 */
import type { EnemyTemplate, EnemyTrait } from '../types/units';
import type { SpeedOption, BiomeId } from '../types/common';

/** 通常敵テンプレート */
export const ENM: Readonly<Record<BiomeId, readonly EnemyTemplate[]>> = Object.freeze({
  grassland: Object.freeze([
    Object.freeze({ n: '野ウサギ', hp: 14, atk: 3, def: 0, bone: 1, trait: 'evasive' }),
    Object.freeze({ n: 'イノシシ', hp: 28, atk: 5, def: 1, bone: 1 }),
    Object.freeze({ n: 'オオカミ', hp: 35, atk: 7, def: 1, bone: 2, trait: 'flurry' }),
    Object.freeze({ n: '巨大ヘビ', hp: 40, atk: 6, def: 2, bone: 2 }),
  ]),
  glacier: Object.freeze([
    Object.freeze({ n: '氷ネズミ', hp: 22, atk: 5, def: 1, bone: 1, trait: 'evasive' }),
    Object.freeze({ n: '雪狼', hp: 38, atk: 8, def: 2, bone: 2, trait: 'flurry' }),
    Object.freeze({ n: '氷の巨鳥', hp: 48, atk: 10, def: 2, bone: 2 }),
    Object.freeze({ n: 'フロストベア', hp: 58, atk: 12, def: 3, bone: 3, trait: 'shell' }),
  ]),
  volcano: Object.freeze([
    Object.freeze({ n: '溶岩トカゲ', hp: 26, atk: 6, def: 2, bone: 1, trait: 'fireproof' }),
    Object.freeze({ n: '火炎蛇', hp: 42, atk: 9, def: 1, bone: 2, trait: 'flurry' }),
    Object.freeze({ n: '噴火カメ', hp: 55, atk: 8, def: 5, bone: 2, trait: 'shell' }),
    Object.freeze({ n: '灼熱ワイバーン', hp: 52, atk: 13, def: 2, bone: 3, trait: 'fireproof' }),
  ]),
});

/** 敵の個性の表示と説明 */
export const TRAITS: Readonly<Record<EnemyTrait, { ic: string; nm: string; desc: string }>> = Object.freeze({
  shell: Object.freeze({ ic: '🐢', nm: '堅殻', desc: '直接攻撃は6割しか通らない。火傷はそのまま通る' }),
  fireproof: Object.freeze({ ic: '🧯', nm: '耐火', desc: '火傷が効かない' }),
  flurry: Object.freeze({ ic: '⚔️', nm: '連撃', desc: '2回攻撃。DEFが2回効くので、守りを固めると軽い' }),
  evasive: Object.freeze({ ic: '💨', nm: '俊敏', desc: '最初の一撃をかわす。仲間と火傷は当たる' }),
});

/** 堅殻の敵に通る直接攻撃の割合 */
export const SHELL_DMG_RATIO = 0.6;
/** 連撃の1回あたりの攻撃力（ATK 比） */
export const FLURRY_ATK_RATIO = 0.65;
/** 精鋭の倍率 */
export const ELITE_MUL = Object.freeze({ hp: 1.5, atk: 1.2, bone: 2 });

/** ボステンプレート */
export const BOSS: Readonly<Record<string, EnemyTemplate>> = Object.freeze({
  grassland: Object.freeze({ n: 'サーベルタイガー', hp: 120, atk: 14, def: 3, bone: 5 }),
  glacier: Object.freeze({ n: 'マンモス', hp: 160, atk: 16, def: 6, bone: 6 }),
  volcano: Object.freeze({ n: '火竜', hp: 140, atk: 20, def: 3, bone: 6 }),
  ft: Object.freeze({ n: '氷の神獣', hp: 320, atk: 30, def: 7, bone: 10 }),
  fl: Object.freeze({ n: '大地の守護者', hp: 400, atk: 24, def: 10, bone: 10 }),
  fr: Object.freeze({ n: '血の魔神', hp: 280, atk: 40, def: 4, bone: 12 }),
  fb: Object.freeze({ n: '調和の審判者', hp: 360, atk: 28, def: 9, bone: 11 }),
  fa: Object.freeze({ n: '天空の裁定者', hp: 350, atk: 35, def: 8, bone: 11 }),
  fx: Object.freeze({ n: '混沌の始祖龍', hp: 450, atk: 28, def: 12, bone: 12 }),
});

/** ボス連戦スケール倍率 */
export const BOSS_CHAIN_SCALE: readonly number[] = Object.freeze([1.0, 1.15, 1.3, 1.45, 1.6]);

/**
 * ボスの1ターン被ダメージ上限（最大HP比）。
 * 一撃で倒せないようにし、ボス戦を複数ターンのクライマックスにする（雑魚には掛からない）。
 */
export const BOSS_HIT_CAP = 0.4;

/**
 * ボスの装甲量（最大HP比）。装甲を削り切る(ブレイク)まで本体HPを削れない。
 * per-turn 上限と合わせ、ボス戦を「装甲を剥ぐ長期戦＝危険な複数ターン」にする。
 */
export const BOSS_ARMOR_RATIO = 1.0;

/**
 * ボス撃破/連戦継続時のHP回復率（最大HP比）。アトリションのため低めに抑える。
 * 削られたHPが回復せず消耗が蓄積する設計。
 */
export const BOSS_CLEAR_HEAL_RATIO = 0.08;

/** 最終ボス出現順テーブル（初回ボスキーに基づく連戦順） */
export const FINAL_BOSS_ORDER: Readonly<Record<string, readonly string[]>> = Object.freeze({
  ft: Object.freeze(['ft', 'fl', 'fr', 'fa', 'fx']),
  fl: Object.freeze(['fl', 'fr', 'ft', 'fa', 'fx']),
  fr: Object.freeze(['fr', 'ft', 'fl', 'fa', 'fx']),
  fb: Object.freeze(['fb', 'ft', 'fl', 'fr', 'fx']),
});

/** 速度オプション */
export const SPEED_OPTS: readonly SpeedOption[] = Object.freeze([
  Object.freeze(['×0.5', 1500] as const),
  Object.freeze(['×1', 750] as const),
  Object.freeze(['×2', 400] as const),
  Object.freeze(['×4', 200] as const),
  Object.freeze(['×8', 100] as const),
]);

/** Waves per biome */
export const WAVES_PER_BIOME = 4;
