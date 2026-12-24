/**
 * 効果音と BGM の定義
 */

/** BGM タイプ */
export type BgmType = 'title' | 'grassland' | 'glacier' | 'volcano';

/** BGM パターン定義 */
export interface BgmPattern {
  readonly notes: readonly number[];
  readonly tempo: number;
  readonly wave: OscillatorType;
  readonly gain: number;
}

/** SFX 定義 */
export interface SfxDef {
  readonly f: readonly number[];
  readonly fd: number;
  readonly g: number;
  readonly gd: number;
  readonly w: OscillatorType;
}

/** BGM パターン定義（バイオーム別ペンタトニックスケール） */
export const BGM_PATTERNS: Readonly<Record<BgmType, BgmPattern>> = Object.freeze({
  title: Object.freeze({
    notes: Object.freeze([262, 294, 330, 392, 440, 392, 330, 294]),
    tempo: 400,
    wave: 'triangle' as const,
    gain: 0.04,
  }),
  grassland: Object.freeze({
    notes: Object.freeze([330, 392, 440, 523, 440, 392, 330, 294]),
    tempo: 350,
    wave: 'sine' as const,
    gain: 0.04,
  }),
  glacier: Object.freeze({
    notes: Object.freeze([262, 330, 392, 330, 262, 220, 262, 330]),
    tempo: 500,
    wave: 'triangle' as const,
    gain: 0.03,
  }),
  volcano: Object.freeze({
    notes: Object.freeze([196, 262, 294, 392, 294, 262, 196, 165]),
    tempo: 300,
    wave: 'sawtooth' as const,
    gain: 0.03,
  }),
});

/** 音量設定 localStorage キー */
export const VOLUME_KEY = 'primal-path-volume';

/** SFX 定義 */
export const SFX_DEFS: Readonly<Record<string, SfxDef>> = Object.freeze({
  hit: Object.freeze({ f: Object.freeze([180, 80]), fd: 0.1, g: 0.12, gd: 0.12, w: 'square' as const }),
  crit: Object.freeze({ f: Object.freeze([400, 100]), fd: 0.15, g: 0.12, gd: 0.18, w: 'sawtooth' as const }),
  kill: Object.freeze({ f: Object.freeze([300, 600, 200]), fd: 0.25, g: 0.12, gd: 0.3, w: 'square' as const }),
  heal: Object.freeze({ f: Object.freeze([400, 800]), fd: 0.15, g: 0.12, gd: 0.2, w: 'sine' as const }),
  evo: Object.freeze({ f: Object.freeze([300, 900]), fd: 0.2, g: 0.12, gd: 0.3, w: 'sine' as const }),
  death: Object.freeze({ f: Object.freeze([200, 40]), fd: 0.4, g: 0.12, gd: 0.5, w: 'sawtooth' as const }),
  click: Object.freeze({ f: Object.freeze([600]), fd: 0.05, g: 0.06, gd: 0.05, w: 'sine' as const }),
  boss: Object.freeze({ f: Object.freeze([80, 200, 60]), fd: 0.35, g: 0.12, gd: 0.4, w: 'sawtooth' as const }),
  win: Object.freeze({ f: Object.freeze([400, 600, 500, 800]), fd: 0.3, g: 0.12, gd: 0.4, w: 'sine' as const }),
  skFire: Object.freeze({ f: Object.freeze([200, 400, 100]), fd: 0.2, g: 0.12, gd: 0.25, w: 'sawtooth' as const }),
  skHeal: Object.freeze({ f: Object.freeze([300, 600, 800]), fd: 0.2, g: 0.1, gd: 0.3, w: 'sine' as const }),
  skRage: Object.freeze({ f: Object.freeze([100, 300, 80]), fd: 0.25, g: 0.12, gd: 0.3, w: 'square' as const }),
  skShield: Object.freeze({ f: Object.freeze([500, 700, 400]), fd: 0.2, g: 0.08, gd: 0.25, w: 'sine' as const }),
  synergy: Object.freeze({ f: Object.freeze([440, 554, 659]), fd: 0.2, g: 0.1, gd: 0.25, w: 'sine' as const }),
  event: Object.freeze({ f: Object.freeze([330, 440]), fd: 0.15, g: 0.08, gd: 0.2, w: 'triangle' as const }),
  achv: Object.freeze({ f: Object.freeze([523, 659, 784, 1047]), fd: 0.1, g: 0.06, gd: 0.35, w: 'sine' as const }),
  plDmg: Object.freeze({ f: Object.freeze([120, 60]), fd: 0.1, g: 0.1, gd: 0.15, w: 'sawtooth' as const }),
  allyJoin: Object.freeze({ f: Object.freeze([440, 660, 880]), fd: 0.15, g: 0.08, gd: 0.25, w: 'sine' as const }),
  civUp: Object.freeze({ f: Object.freeze([523, 659, 784]), fd: 0.12, g: 0.08, gd: 0.2, w: 'triangle' as const }),
  envDmg: Object.freeze({ f: Object.freeze([150, 80, 50]), fd: 0.15, g: 0.08, gd: 0.2, w: 'square' as const }),
});
