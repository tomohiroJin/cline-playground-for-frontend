/** いま光っている物を、点光源の割り当て先として並べる */
import type { Entity, GameState } from '../../domain/types';
import { CONTENT } from '../../domain/content';
import type { DecorPlan } from './decor-layout';
import type { LightSource } from './light-pool';
import { ENEMY_LOOK } from './enemy-look';

const TORCH = { color: '#ff8b3a', intensity: 5.5, distance: 6.5, priority: 1.1, y: 2.05 };
const HIDE_LAMP = { color: '#4f93ff', intensity: 2.4, distance: 4, priority: 1, y: 1.9 };
/** 影に疑われた隠れ場所の色と、またたきの強さ（0.45〜1.25） */
export const SUSPECTED_COLOR = '#ff4a38';
export const suspectedPulse = (timeMs: number): number => 0.85 + Math.sin(timeMs / 170) * 0.4;
const HALL_MOON = { color: '#8fb4e8', intensity: 26, distance: 11, priority: 3, y: 6 };
const ITEM = { intensity: 1.5, distance: 2.8, priority: 0.9, y: 0.95 };
/** 床に置いた道具の灯り */
const PLACED = {
  candle: { color: '#4f93ff', intensity: 3.4, distance: 4.5, priority: 2, y: 0.7 },
  ward: { color: '#ff5a3c', intensity: 1.2, distance: 2.4, priority: 1, y: 0.5 },
  bell: { color: '#e8c06a', intensity: 0.9, distance: 2.2, priority: 0.9, y: 0.6 },
} as const;
/** テレポート型の跳ぶ先の歪み */
const WARP = { color: ENEMY_LOOK.teleporter.eye, intensity: 4, distance: 5, priority: 2, y: 0.9 };
const EXIT_OPEN = { color: '#a9c8ff', intensity: 7, distance: 7, priority: 1.8, y: 1.5 };

/** 壁の松明。消えかけの分は弱め、消えた分は外して、点光源をほかの物へ譲る */
export const createTorchSources = (plan: DecorPlan, level: (i: number) => number = () => 1): LightSource[] =>
  plan.torches.map((t, i) => ({ ...TORCH, id: `torch${i}`, x: t.x + t.nx * 0.35, z: t.z + t.nz * 0.35, intensity: TORCH.intensity * level(i) }))
    .filter(s => s.intensity > 0.1);

/** 動かず、消えることもない灯り */
export const createStaticSources = (g: Pick<GameState, 'hideSpots' | 'hall'>): LightSource[] => [
  ...g.hideSpots.map((s, i) => ({ ...HIDE_LAMP, id: `hide${i}`, x: s.x, z: s.y })),
  ...(g.hall ? [{ ...HALL_MOON, id: 'hall', x: g.hall.x + g.hall.size / 2 + 1.2, z: g.hall.y + g.hall.size / 2 + 1.2 }] : []),
];

/** 影に疑われた隠れ場所の灯りを、赤くまたたかせる */
export const markSuspected = (sources: readonly LightSource[], spot: Entity | undefined, timeMs: number): LightSource[] =>
  sources.map(s => (spot && s.id.startsWith('hide') && s.x === spot.x && s.z === spot.y
    ? { ...s, color: SUSPECTED_COLOR, intensity: s.intensity * suspectedPulse(timeMs) }
    : s));

/** 動いたり消えたりする灯り */
export const createLiveSources = (g: GameState): LightSource[] => [
  ...g.items.flatMap((item, i) =>
    item.got ? [] : [{ ...ITEM, id: `item${i}`, x: item.x + 0.5, z: item.y + 0.5, color: CONTENT.items[item.type].color }]),
  ...g.enemies.flatMap((e, i) =>
    e.active ? [{ id: `enemy${i}`, x: e.x, y: 1.7, z: e.y, color: ENEMY_LOOK[e.type].eye, intensity: 1.6, distance: 3.2, priority: 1.6 }] : []),
  ...g.enemies.flatMap((e, i) => (e.active && e.warp ? [{ ...WARP, id: `warp${i}`, x: e.warp.x, z: e.warp.y }] : [])),
  ...g.placed.map((p, i) => ({ ...PLACED[p.type], id: `placed${i}`, x: p.x, z: p.y })),
  ...(g.keys >= g.reqKeys ? [{ ...EXIT_OPEN, id: 'exit', x: g.exit.x, z: g.exit.y }] : []),
];
