/**
 * KEYS & ARMS — 決まった方針で遊ぶボット
 *
 * 数値を変えたときに、変更の前と後を同じ条件で比べるための道具。
 * 人にとっての難しさを表すものではない。
 */
import { createSeededRandom } from '../../../../tests/seeded-random';
import { ARM_COUNTER_STAGE, ARM_MAX_STAGE } from '../../domain/constants';
import { difficulty } from '../../domain/difficulty';
import type { GameState } from '../../domain/types/game-state';
import type { BossState } from '../../domain/types/stage';
import { createTestEngine } from './test-engine';

/** 今押すキー（待つときは undefined） */
type Policy = (game: GameState, press: number) => string | undefined;

/** 城の輪（0 が安全地帯、1〜6 が台座）の一周の長さ */
const RING = 7;
/** 1回の測定で進める長さの上限（5分） */
const MAX_TICKS = 9000;

/** from から to へ右回りに進む歩数 */
const stepsRight = (from: number, to: number) => (to - from + RING) % RING;
/** 近いほうの向きで数えた歩数 */
const distance = (from: number, to: number) => Math.min(stepsRight(from, to), stepsRight(to, from));
/** 近い順に並べて先頭を選ぶ */
const nearest = (from: number, targets: number[]) => [...targets].sort((a, b) => distance(from, a) - distance(from, b))[0];

/** to へ1歩近づくキー。行き先に腕が届いていたら待つ */
function walk(bos: BossState, to: number): string | undefined {
  const right = stepsRight(bos.pos, to) <= stepsRight(to, bos.pos);
  const next = (bos.pos + (right ? 1 : RING - 1)) % RING;
  if (next > 0 && bos.armStage[next - 1] >= ARM_MAX_STAGE) return undefined;
  return right ? 'arrowright' : 'arrowleft';
}

const positionsWhere = (bos: BossState, test: (index: number) => boolean) =>
  bos.peds.map((_, i) => i).filter(test).map(i => i + 1);

/** 宝石を近い台座から置くだけ。盾も反撃も使わない */
export const rushCastle: Policy = ({ bos }) => {
  if (!bos.hasGem) return walk(bos, 0);
  if (bos.pos > 0 && bos.peds[bos.pos - 1] === 0) return 'z';
  return walk(bos, nearest(bos.pos, positionsWhere(bos, i => bos.peds[i] === 0)));
};

/** 腕がその台座に伸びてきていて、反撃が届くか */
const isReaching = (bos: BossState, i: number) =>
  !bos.armResting[i] && bos.armDir[i] === 1 && bos.armStage[i] >= ARM_COUNTER_STAGE;

/** 置いた宝石に腕が迫ったら、戻って反撃するか盾を張る。それ以外は置くだけと同じ */
export const defendCastle: Policy = (game, press) => {
  const { bos } = game;
  const here = bos.pos - 1;
  if (here >= 0 && isReaching(bos, here)) {
    if (bos.counterCD <= 0) return 'arrowdown';
    if (bos.peds[here] === 1 && bos.shields > 0) return 'arrowup';
  }
  const threatened = positionsWhere(bos, i => bos.peds[i] === 1 && isReaching(bos, i));
  if (threatened.length > 0 && !threatened.includes(bos.pos)) return walk(bos, nearest(bos.pos, threatened));
  return rushCastle(game, press);
};

/** 敵を見ずに ↑→↓ を順に打ち続ける */
export const mashPrairie: Policy = (_game, press) => ['arrowup', 'arrowright', 'arrowdown'][press % 3];

/** 手前まで来た敵のいる列だけを打つ */
export const aimPrairie: Policy = ({ grs }) => {
  const enemy = grs.ens.find(e => !e.dead && e.step === 0);
  return enemy && ['arrowup', 'arrowright', 'arrowdown'][enemy.lane];
};

export interface BotResult {
  won: boolean;
  /** 始まりから決着までのティック数 */
  ticks: number;
  /** 傷ついた回数 */
  hurts: number;
  /** 宝石を盗まれた回数（城だけ） */
  steals: number;
  /** 反撃と盾の回数（城だけ） */
  defends: number;
}

interface BotRun {
  stage: 'prairie' | 'boss';
  loop: number;
  policy: Policy;
  /** キーを押す間隔（ティック。6 で1秒5回、12 で1秒2.5回） */
  interval: number;
  seed: number;
}

/** 体力3で1ステージを始め、決着まで遊ばせる */
export function runBot({ stage, loop, policy, interval, seed }: BotRun): BotResult {
  const random = createSeededRandom(seed);
  const spy = jest.spyOn(Math, 'random').mockImplementation(() => random());
  try {
    const engine = createTestEngine();
    const { game } = engine;
    game.loop = loop;
    game.earnedShields = Math.min(4, Math.floor(difficulty.grassGoal(loop) / 5));
    engine.nav[stage]();
    const result: BotResult = { won: false, ticks: 0, hurts: 0, steals: 0, defends: 0 };
    let press = 0;
    for (; result.ticks < MAX_TICKS && game.state !== 'over'; result.ticks++) {
      const current = stage === 'boss' ? game.bos : game.grs;
      if (current.won) { result.won = true; break; }
      const { hp } = game;
      const peds = [...game.bos.peds];
      const key = (result.ticks + seed) % interval === 0 ? policy(game, press++) : undefined;
      if (key) engine.pressKeyAndTick(key);
      else engine.gameTick();
      if (game.hp < hp) result.hurts++;
      if (stage === 'boss') {
        result.steals += peds.filter((p, i) => p === 1 && game.bos.peds[i] === 0).length;
        if (key === 'arrowdown' || key === 'arrowup') result.defends++;
      }
    }
    return result;
  } finally {
    spy.mockRestore();
  }
}

/** 種を変えて繰り返す */
export const runBots = (count: number, run: Omit<BotRun, 'seed'>): BotResult[] =>
  Array.from({ length: count }, (_, i) => runBot({ ...run, seed: 1000 + i * 37 }));
