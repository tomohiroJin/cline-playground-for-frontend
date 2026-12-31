/** 壁の松明1本ずつの明るさ。影がそばに来ると消え、鍵が響くと順に落ち、最後の鍵の後は扉への道だけに灯る。描画に触れない純粋モジュール */
import { approach } from './scene-fx';

/** 影がこの距離（セル）まで来ると消え、これより離れると普段の明るさになる */
const SNUFF_RANGE = 2.2;
const CALM_RANGE = 4.6;
const SNUFF_SPEED = 6;
const RELIGHT_SPEED = 1.1;
/** 灯りが落ちる波と、戻る波の、1セルあたりの遅れ（ms） */
const FALL_DELAY = 45;
const RETURN_DELAY = 110;
/** 落ちたままの長さ（ms） */
const DARK_DURATION = 2600;
/** 扉への道からこの距離（セル）までの松明が、道しるべとして灯る */
const GUIDE_RANGE = 1.8;

interface Blackout {
  readonly x: number;
  readonly y: number;
  elapsed: number;
}

const calmness = (distance: number): number =>
  Math.min(1, Math.max(0, (distance - SNUFF_RANGE) / (CALM_RANGE - SNUFF_RANGE)));

const isDark = (b: Blackout | null, torch: { readonly x: number; readonly z: number }): boolean => {
  if (!b) return false;
  const distance = Math.hypot(torch.x - b.x, torch.z - b.y);
  return b.elapsed > distance * FALL_DELAY && b.elapsed < DARK_DURATION + distance * RETURN_DELAY;
};

export interface TorchGlow {
  /** i 番目の松明の明るさ。0〜1 */
  readonly level: (i: number) => number;
  /** shadows は、動いている影の位置 */
  readonly update: (shadows: readonly { readonly x: number; readonly y: number }[], dtMs: number) => void;
  /** origin から広がるように、すべての松明を落とす */
  readonly blackout: (origin: { readonly x: number; readonly y: number }) => void;
  /** この道に沿う松明だけを灯す */
  readonly guideAlong: (route: readonly { readonly x: number; readonly y: number }[]) => void;
}

export const createTorchGlow = (torches: readonly { readonly x: number; readonly z: number }[]): TorchGlow => {
  const levels = torches.map(() => 1);
  let blackout: Blackout | null = null;
  let guides: readonly boolean[] | null = null;

  return {
    level: i => levels[i] ?? 1,
    update: (shadows, dtMs) => {
      if (blackout) blackout.elapsed += dtMs;
      torches.forEach((torch, i) => {
        const nearest = Math.min(Infinity, ...shadows.map(s => Math.hypot(s.x - torch.x, s.y - torch.z)));
        const target = isDark(blackout, torch) || guides?.[i] === false ? 0 : calmness(nearest);
        levels[i] = approach(levels[i], target, target < levels[i] ? SNUFF_SPEED : RELIGHT_SPEED, dtMs);
      });
    },
    blackout: ({ x, y }) => { blackout = { x, y, elapsed: 0 }; },
    guideAlong: route => {
      guides = torches.map(t => route.some(r => Math.hypot(r.x - t.x, r.y - t.z) <= GUIDE_RANGE));
    },
  };
};
