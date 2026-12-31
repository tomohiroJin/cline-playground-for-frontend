/**
 * 敵のスプライト
 *
 * 迷宮の「反応体」。暗い石の殻の中で核が光る。種類は核の色と体つきで見分ける。
 *   巡回型＝紫の眼を持つ浮遊石、突進型＝赤い角の石獣、射撃型＝橙の火を持つ祈祷者、
 *   試料＝青い結晶の虫、ボス＝核を抱く石の巨人。
 */
import { EnemyType } from '../../domain/types/enemy';
import { SPRITE_SIZES } from '../config';
import type { SpriteDefinition } from './sprite-data';
import type { SpriteSheetDefinition } from './sprite-sheet';
import { mirror, sculpt } from './sprite-sculptor';
import type { Part, Ramp } from './sprite-sculptor';

/** 1枚の絵の姿勢 */
interface Pose {
  /** 上下のゆれ（px） */
  bob?: number;
  /** 攻撃の姿勢（-1＝溜め、0＝普段、1＝打ち込み） */
  strike?: number;
  /** 核の明るさ（1 が普段） */
  glow?: number;
  /** 傾き（被弾でのけぞる px） */
  lean?: number;
  /** 歩き・ゆらぎの位相（0〜1） */
  phase?: number;
}

type Sculptor = (pose: Required<Pose>) => SpriteDefinition;

const STONE_VIOLET: Ramp = ['#17131f', '#2b2440', '#453a66', '#6b5c96', '#a596cf'];
const STONE_RED: Ramp = ['#1c0f12', '#391b20', '#5f2a2c', '#8f4640', '#d08a72'];
const CLOTH_EMBER: Ramp = ['#1b110d', '#36211a', '#5a3526', '#875338', '#c08a5c'];
const SHELL_CYAN: Ramp = ['#0a1c2c', '#123c58', '#1d6588', '#3fa3c4', '#a6ecf7'];
const STONE_GREY: Ramp = ['#14141b', '#2a2b37', '#474a5b', '#737a8d', '#b4bccb'];
const STONE_ROSE: Ramp = ['#1b1016', '#371f2d', '#5b3448', '#8c566c', '#c999a6'];
const STONE_ABYSS: Ramp = ['#0d0a17', '#1f1936', '#372a5c', '#5c4590', '#9d85cf'];
const HORN: Ramp = ['#3a2a20', '#6a5138', '#9d8058', '#cdb486', '#f4e6c2'];

const GLOW_VIOLET: Ramp = ['#5b21b6', '#7c3aed', '#a855f7', '#d8b4fe', '#ffffff'];
const GLOW_RED: Ramp = ['#7f1d1d', '#dc2626', '#ff4d2e', '#ffb27a', '#fff6dc'];
const GLOW_ORANGE: Ramp = ['#9a3412', '#ea580c', '#ff8a1f', '#ffd166', '#fffbe0'];
const GLOW_CYAN: Ramp = ['#0e7490', '#06b6d4', '#4ff0ff', '#b8fbff', '#ffffff'];
const GLOW_ROSE: Ramp = ['#9d174d', '#db2777', '#ff5fa2', '#ffb3d1', '#ffffff'];

const at = (x: number, y: number) => ({ x, y });

/** 巡回型: 一つ眼の浮遊石。周りを欠片が回る */
const sculptPatrol: Sculptor = ({ bob, strike, glow, lean, phase }) => {
  const x = 16 + lean;
  const y = 15 + bob - Math.min(0, strike) * -1;
  const spread = 12 + strike * 1.8;
  const shards = [0, 1, 2, 3].map((index): Part => {
    const angle = (index / 4 + phase / 4) * Math.PI * 2 + 0.5;
    return {
      kind: 'ball', ramp: 'body', tone: Math.sin(angle) * 0.12,
      x: x + Math.cos(angle) * spread, y: y + 1 + Math.sin(angle) * spread * 0.62, rx: 2.3, ry: 3,
    };
  });
  const eye = 3.4 * glow;
  return sculpt({
    size: SPRITE_SIZES.base,
    ramps: { body: STONE_VIOLET, core: GLOW_VIOLET },
    parts: [
      ...shards.slice(2),
      { kind: 'ball', ramp: 'body', x, y, rx: 9.5, ry: 10 },
      { kind: 'plate', ramp: 'body', tone: 0.1, points: [at(x - 8, y - 5), at(x, y - 12), at(x + 8, y - 5), at(x + 5, y - 3), at(x - 5, y - 3)] },
      { kind: 'plate', ramp: 'body', tone: -0.1, points: [at(x - 7, y + 6), at(x + 7, y + 6), at(x, y + 13)] },
      { kind: 'ball', ramp: 'body', tone: -0.4, x, y: y + 1, rx: 6.4, ry: 4.6 },
      { kind: 'glow', ramp: 'core', x, y: y + 1, rx: eye + 1.4, ry: eye },
      { kind: 'ball', ramp: 'body', tone: -0.6, x, y: y + 1, rx: 1, ry: Math.max(1, eye * 0.75) },
      ...shards.slice(0, 2),
    ],
  });
};

/** 突進型: 赤い角の石獣 */
const sculptCharge: Sculptor = ({ bob, strike, glow, lean, phase }) => {
  const x = 16 + lean;
  const y = 17 + bob - strike;
  const step = Math.sin(phase * Math.PI * 2) * 1.5;
  const head = y + 3 + strike * 3;
  const half: Part[] = [
    { kind: 'limb', ramp: 'body', tone: -0.12, from: at(x - 7, y + 2), to: at(x - 9, 28 + step), r1: 3, r2: 2.2 },
    { kind: 'limb', ramp: 'body', from: at(x - 4, y + 5), to: at(x - 5, 29.5 - step), r1: 2.8, r2: 2.4 },
  ];
  const horn: Part[] = [
    { kind: 'limb', ramp: 'horn', from: at(x - 4, head - 4), to: at(x - 10, head - 8), r1: 2.2, r2: 1.6 },
    { kind: 'limb', ramp: 'horn', from: at(x - 10, head - 8), to: at(x - 11, head - 13 + strike * 2), r1: 1.6, r2: 0.7 },
  ];
  const face: Part[] = [
    { kind: 'glow', ramp: 'core', x: x - 3, y: head - 0.5, rx: 1.9 * glow, ry: 1.2 * glow },
  ];
  return sculpt({
    size: SPRITE_SIZES.base,
    ramps: { body: STONE_RED, horn: HORN, core: GLOW_RED },
    parts: [
      ...half, ...mirror(half, x),
      { kind: 'ball', ramp: 'body', x, y: y - 2, rx: 9.5, ry: 8 },
      { kind: 'plate', ramp: 'body', tone: 0.08, points: [at(x - 5, y - 8), at(x, y - 13), at(x + 5, y - 8), at(x, y - 5)] },
      ...horn, ...mirror(horn, x),
      { kind: 'ball', ramp: 'body', tone: 0.06, x, y: head, rx: 6.2, ry: 5.8 },
      { kind: 'ball', ramp: 'body', tone: -0.3, x, y: head + 3.6, rx: 3, ry: 1.8 },
      ...face, ...mirror(face, x),
    ],
  });
};

/** 射撃型: 頭巾の祈祷者。手の上に火の玉を浮かべる */
const sculptRanged: Sculptor = ({ bob, strike, glow, lean, phase }) => {
  const x = 15 + lean;
  const y = 14 + bob;
  const sway = Math.sin(phase * Math.PI * 2);
  const handY = y + 3 - Math.max(0, -strike) * 6 - Math.max(0, strike) * 2;
  const handX = x + 9 + Math.max(0, strike) * 1.5;
  const flame = 2.6 * glow;
  return sculpt({
    size: SPRITE_SIZES.base,
    ramps: { cloth: CLOTH_EMBER, core: GLOW_ORANGE },
    parts: [
      { kind: 'plate', ramp: 'cloth', points: [at(x - 5, y + 1), at(x + 5, y + 1), at(x + 9 + sway, 30), at(x + 4, 28.5), at(x, 31), at(x - 4, 28.5), at(x - 9 + sway, 30)] },
      { kind: 'ball', ramp: 'cloth', x, y: y + 5, rx: 6.5, ry: 6.5 },
      { kind: 'limb', ramp: 'cloth', tone: -0.1, from: at(x - 5, y + 3), to: at(x - 7, y + 10), r1: 2.8, r2: 3.2 },
      { kind: 'limb', ramp: 'cloth', from: at(x + 5, y + 3), to: at(handX - 1, handY + 3), r1: 2.8, r2: 2.6 },
      { kind: 'plate', ramp: 'cloth', tone: 0.06, points: [at(x - 7, y + 2), at(x - 5, y - 7), at(x + 1, y - 12), at(x + 5, y - 7), at(x + 7, y + 2), at(x, y + 5)] },
      { kind: 'ball', ramp: 'cloth', tone: 0.04, x, y: y - 3, rx: 6, ry: 6.4 },
      { kind: 'ball', ramp: 'cloth', tone: -0.7, x, y: y - 1.6, rx: 3.9, ry: 4.4 },
      { kind: 'glow', ramp: 'core', x: x - 1.8, y: y - 2, rx: 1, ry: 1.1 },
      { kind: 'glow', ramp: 'core', x: x + 1.8, y: y - 2, rx: 1, ry: 1.1 },
      { kind: 'glow', ramp: 'core', x: handX, y: handY - 2.5, rx: flame, ry: flame + 0.6 },
      { kind: 'glow', ramp: 'core', x: handX + sway * 0.6, y: handY - 5.5 - glow, rx: 1.1, ry: 1.8 },
    ],
  });
};

/** 試料: 背中に結晶を生やした虫。攻撃せずに逃げる */
const sculptSpecimen: Sculptor = ({ bob, strike, glow, lean, phase }) => {
  const x = 16 + lean;
  const y = 21 + bob;
  const step = Math.sin(phase * Math.PI * 2) * 1.4;
  const legs: Part[] = [-1, 0, 1].map((index): Part => ({
    kind: 'limb', ramp: 'body', tone: -0.1,
    from: at(x - 4, y + 1 + index), to: at(x - 10, y + 3 + index * 3 + (index === 0 ? -step : step)), r1: 1.3, r2: 0.8,
  }));
  const grow = 1 + Math.max(0, strike) * 0.2 + (glow - 1) * 0.3;
  const crystal = (dx: number, height: number, width: number, tone: number): Part => ({
    kind: 'plate', ramp: 'body', tone,
    points: [at(x + dx - width, y - 1), at(x + dx * 1.7 - width * 0.4, y - height * grow), at(x + dx * 1.7 + width * 0.5, y - height * grow + 1), at(x + dx + width, y - 1)],
  });
  return sculpt({
    size: SPRITE_SIZES.base,
    ramps: { body: SHELL_CYAN, core: GLOW_CYAN },
    parts: [
      ...legs, ...mirror(legs, x),
      crystal(-4, 10, 2.4, -0.05), crystal(4, 11, 2.4, -0.1), crystal(0, 16, 3, 0.1),
      { kind: 'glow', ramp: 'core', x, y: y - 6, rx: 1.3 * glow, ry: 3.4 * glow },
      { kind: 'ball', ramp: 'body', x, y: y + 1, rx: 7, ry: 5 },
      { kind: 'glow', ramp: 'core', x: x - 2.6, y: y + 2, rx: 1.1, ry: 1.2 },
      { kind: 'glow', ramp: 'core', x: x + 2.6, y: y + 2, rx: 1.1, ry: 1.2 },
    ],
  });
};

interface GolemStyle {
  size: number;
  body: Ramp;
  glow: Ramp;
  /** 体の幅（1 が標準） */
  bulk: number;
  horns: 'none' | 'short' | 'crown';
}

/** ボス: 胸に核を抱く石の巨人。溜めで両腕を振り上げ、打ち込みで振り下ろす */
const createGolemSculptor = ({ size, body, glow: glowRamp, bulk, horns }: GolemStyle): Sculptor =>
  ({ bob, strike, glow, lean, phase }) => {
    const u = size / 48;
    const x = size / 2 + lean;
    const y = 22 * u + bob;
    const px = (value: number) => value * u;
    const wide = (value: number) => value * u * bulk;
    const sway = Math.sin(phase * Math.PI * 2) * px(0.8);
    const lift = Math.max(0, -strike);
    const slam = Math.max(0, strike);
    const elbow = at(x - wide(17), y + px(2) - lift * px(7) + slam * px(2) + sway);
    const fist = at(x - wide(17) + slam * px(5) + lift * px(1), y + px(12) - lift * px(24) + slam * px(5) + sway);
    const side: Part[] = [
      { kind: 'limb', ramp: 'body', tone: -0.08, from: at(x - wide(6), y + px(9)), to: at(x - wide(7), px(43)), r1: px(5), r2: px(4.6) },
      { kind: 'plate', ramp: 'body', tone: -0.05, points: [at(x - wide(13), px(46.5)), at(x - wide(11), px(41)), at(x - wide(4), px(41)), at(x - wide(3), px(46.5))] },
    ];
    const arm: Part[] = [
      { kind: 'limb', ramp: 'body', from: at(x - wide(12), y - px(5)), to: elbow, r1: px(4.6), r2: px(3.8) },
      { kind: 'limb', ramp: 'body', tone: 0.04, from: elbow, to: fist, r1: px(3.8), r2: px(5) },
      { kind: 'ball', ramp: 'body', tone: 0.08, x: fist.x, y: fist.y, rx: px(5.4), ry: px(5) },
      { kind: 'glow', ramp: 'core', x: elbow.x, y: elbow.y, rx: px(1.3) * glow, ry: px(1.3) * glow },
      { kind: 'ball', ramp: 'body', tone: 0.1, x: x - wide(12.5), y: y - px(7), rx: px(6.6), ry: px(5.6) },
    ];
    const crack: Part[] = [
      { kind: 'limb', ramp: 'vein', from: at(x - px(3), y + px(1)), to: at(x - wide(8), y - px(3)), r1: px(0.6), r2: px(0.5) },
      { kind: 'limb', ramp: 'vein', from: at(x - px(2), y + px(5)), to: at(x - wide(6), y + px(9)), r1: px(0.6), r2: px(0.5) },
    ];
    const headY = y - px(12) + slam * px(2.5);
    const horn: Part[] = horns === 'none' ? [] : [
      { kind: 'limb', ramp: 'horn', from: at(x - px(4), headY - px(3)), to: at(x - px(9), headY - px(6)), r1: px(1.9), r2: px(1.5) },
      { kind: 'limb', ramp: 'horn', from: at(x - px(9), headY - px(6)), to: at(x - px(9.5), headY - px(horns === 'crown' ? 10 : 9)), r1: px(1.5), r2: px(0.6) },
    ];
    const crown: Part[] = horns !== 'crown' ? [] : [
      { kind: 'plate', ramp: 'horn', points: [at(x - px(3), headY - px(4)), at(x, headY - px(10)), at(x + px(3), headY - px(4))] },
    ];
    const eye: Part[] = [
      { kind: 'glow', ramp: 'core', x: x - px(2.7), y: headY + px(0.6), rx: px(1.7) * Math.min(1.3, glow), ry: px(1) * Math.min(1.3, glow) },
    ];
    return sculpt({
      size,
      ramps: { body, horn: HORN, core: glowRamp, vein: glowRamp },
      parts: [
        ...side, ...mirror(side, x),
        { kind: 'ball', ramp: 'body', tone: -0.12, x, y: y + px(9), rx: wide(9), ry: px(7) },
        { kind: 'ball', ramp: 'body', x, y: y + px(0.5), rx: wide(13), ry: px(11.5) },
        { kind: 'plate', ramp: 'body', tone: 0.05, points: [at(x - wide(10), y - px(8)), at(x - px(2), y - px(5)), at(x - px(5), y + px(1)), at(x - wide(10), y - px(1))] },
        { kind: 'plate', ramp: 'body', tone: -0.04, points: [at(x + wide(10), y - px(8)), at(x + px(2), y - px(5)), at(x + px(5), y + px(1)), at(x + wide(10), y - px(1))] },
        ...crack, ...mirror(crack, x),
        { kind: 'ball', ramp: 'body', tone: -0.5, x, y: y + px(3), rx: px(5.6), ry: px(5.6) },
        { kind: 'glow', ramp: 'core', x, y: y + px(3), rx: Math.min(px(5.2), px(4) * glow), ry: Math.min(px(5.2), px(4) * glow) },
        ...horn, ...mirror(horn, x), ...crown,
        { kind: 'ball', ramp: 'body', tone: 0.08, x, y: headY, rx: px(6), ry: px(5.6) },
        { kind: 'ball', ramp: 'body', tone: -0.45, x, y: headY + px(0.8), rx: px(4.8), ry: px(2) },
        ...eye, ...mirror(eye, x),
        ...arm, ...mirror(arm, x),
      ],
    });
  };

const sculptBoss = createGolemSculptor({ size: SPRITE_SIZES.boss, body: STONE_GREY, glow: GLOW_RED, bulk: 1, horns: 'short' });
const sculptMiniBoss = createGolemSculptor({ size: SPRITE_SIZES.miniBoss, body: STONE_ROSE, glow: GLOW_ROSE, bulk: 0.88, horns: 'none' });
const sculptMegaBoss = createGolemSculptor({ size: SPRITE_SIZES.megaBoss, body: STONE_ABYSS, glow: GLOW_VIOLET, bulk: 1.05, horns: 'crown' });

const REST: Required<Pose> = { bob: 0, strike: 0, glow: 1, lean: 0, phase: 0 };

interface EnemyArt {
  sheet: SpriteSheetDefinition;
  windup: SpriteDefinition;
  attack: SpriteDefinition;
  damage: SpriteDefinition;
}

const createArt = (sculptEnemy: Sculptor, frameDuration: number): EnemyArt => {
  const pose = (overrides: Pose) => sculptEnemy({ ...REST, ...overrides });
  return {
    sheet: {
      sprites: [
        pose({}),
        pose({ phase: 0.25, bob: -0.6, glow: 1.1 }),
        pose({ phase: 0.5, bob: -1, glow: 1.18 }),
        pose({ phase: 0.75, bob: -0.6, glow: 1.1 }),
      ],
      frameDuration,
    },
    windup: pose({ strike: -1, glow: 1.35 }),
    attack: pose({ strike: 1, glow: 1.5 }),
    damage: pose({ lean: 2, glow: 0.55, strike: -0.3 }),
  };
};

const PATROL = createArt(sculptPatrol, 250);
const CHARGE = createArt(sculptCharge, 200);
const RANGED = createArt(sculptRanged, 300);
const SPECIMEN = createArt(sculptSpecimen, 350);
const BOSS = createArt(sculptBoss, 250);
const MINI_BOSS = createArt(sculptMiniBoss, 200);
const MEGA_BOSS = createArt(sculptMegaBoss, 200);

export const PATROL_SPRITE_SHEET = PATROL.sheet;
export const PATROL_WINDUP_FRAME = PATROL.windup;
export const PATROL_ATTACK_FRAME = PATROL.attack;
export const PATROL_DAMAGE_FRAME = PATROL.damage;

export const CHARGE_SPRITE_SHEET = CHARGE.sheet;
export const CHARGE_WINDUP_FRAME = CHARGE.windup;
export const CHARGE_RUSH_FRAME = CHARGE.attack;
export const CHARGE_DAMAGE_FRAME = CHARGE.damage;

export const RANGED_SPRITE_SHEET = RANGED.sheet;
export const RANGED_WINDUP_FRAME = RANGED.windup;
export const RANGED_CAST_FRAME = RANGED.attack;
export const RANGED_DAMAGE_FRAME = RANGED.damage;

export const SPECIMEN_SPRITE_SHEET = SPECIMEN.sheet;
export const SPECIMEN_WINDUP_FRAME = SPECIMEN.windup;
export const SPECIMEN_MUTATE_FRAME = SPECIMEN.attack;
export const SPECIMEN_DAMAGE_FRAME = SPECIMEN.damage;

export const BOSS_SPRITE_SHEET = BOSS.sheet;
export const BOSS_WINDUP_FRAME = BOSS.windup;
export const BOSS_ATTACK_FRAME = BOSS.attack;
export const BOSS_DAMAGE_FRAME = BOSS.damage;

export const MINI_BOSS_SPRITE_SHEET = MINI_BOSS.sheet;
export const MINI_BOSS_WINDUP_FRAME = MINI_BOSS.windup;
export const MINI_BOSS_ATTACK_FRAME = MINI_BOSS.attack;
export const MINI_BOSS_DAMAGE_FRAME = MINI_BOSS.damage;

export const MEGA_BOSS_SPRITE_SHEET = MEGA_BOSS.sheet;
export const MEGA_BOSS_WINDUP_FRAME = MEGA_BOSS.windup;
export const MEGA_BOSS_ATTACK_FRAME = MEGA_BOSS.attack;
export const MEGA_BOSS_DAMAGE_FRAME = MEGA_BOSS.damage;

const SHEETS: Readonly<Record<string, SpriteSheetDefinition>> = {
  [EnemyType.PATROL]: PATROL_SPRITE_SHEET,
  [EnemyType.CHARGE]: CHARGE_SPRITE_SHEET,
  [EnemyType.RANGED]: RANGED_SPRITE_SHEET,
  [EnemyType.SPECIMEN]: SPECIMEN_SPRITE_SHEET,
  [EnemyType.BOSS]: BOSS_SPRITE_SHEET,
  [EnemyType.MINI_BOSS]: MINI_BOSS_SPRITE_SHEET,
  [EnemyType.MEGA_BOSS]: MEGA_BOSS_SPRITE_SHEET,
};

/** 敵の種類に合うスプライトシート */
export function getEnemySpriteSheet(enemyType: string): SpriteSheetDefinition {
  const sheet = SHEETS[enemyType];
  if (!sheet) throw new Error(`不明な敵タイプ: ${enemyType}`);
  return sheet;
}
