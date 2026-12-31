/**
 * 調査地点の石碑のドット絵
 */
import { SPRITE_SIZES } from '../config';
import { sculpt } from './sprite-sculptor';
import type { Part, Ramp } from './sprite-sculptor';

const STONE: Ramp = ['#161c24', '#2b3540', '#46545f', '#6b7c86', '#9fb0b6'];
const SIGNAL: Ramp = ['#0b3d3a', '#1a7a70', '#3fc4b2', '#7ce8d6', '#e4fffa'];

const at = (x: number, y: number) => ({ x, y });

const body: readonly Part[] = [
  { kind: 'plate', ramp: 'stone', tone: -0.12, points: [at(6, 27), at(26, 27), at(28, 31), at(4, 31)] },
  { kind: 'plate', ramp: 'stone', points: [at(8, 24), at(24, 24), at(26, 28), at(6, 28)] },
  { kind: 'plate', ramp: 'stone', tone: 0.05, points: [at(11, 6), at(16, 2), at(21, 6), at(23, 25), at(9, 25)] },
];

const glyph: readonly Part[] = [
  { kind: 'glow', ramp: 'signal', x: 16, y: 9, rx: 2.4, ry: 2.4 },
  { kind: 'glow', ramp: 'signal', x: 16, y: 15, rx: 1, ry: 3 },
  { kind: 'glow', ramp: 'signal', x: 13.5, y: 20, rx: 1.2, ry: 1 },
  { kind: 'glow', ramp: 'signal', x: 18.5, y: 20, rx: 1.2, ry: 1 },
];

const ramps = { stone: STONE, signal: SIGNAL };

/** まだ調べていない石碑（文字が光る） */
export const STELE_ACTIVE_SPRITE = sculpt({ size: SPRITE_SIZES.base, ramps, parts: [...body, ...glyph] });
/** 調べ終えた石碑（光が消える） */
export const STELE_DONE_SPRITE = sculpt({ size: SPRITE_SIZES.base, ramps, parts: body });
