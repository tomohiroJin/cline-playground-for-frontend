// 全カードについて「説明文どおりの効果が出る」ことのテスト
//
// 説明文と確かめ方を組にして持つ。カードを足したり説明を変えたりすると、ここも直さない限り落ちる。
// 条件つきの効果が条件の外で働かないことの細かい確認は special-cards.test.ts にある。

import { collectPlayerInputs } from '../../application/collect-player-inputs';
import { applyCardEffectsToPlayer } from '../../application/orchestrator-state';
import { ALL_CARDS } from '../../domain/card/card-catalog';
import { computeAllCardEffects, isSlipstreaming } from '../../domain/card/card-effect';
import { selectCard } from '../../domain/card/deck';
import type { CardEffect } from '../../domain/card/types';
import { DRIFT, PLAYER } from '../../domain/player/constants';
import { updateHeat } from '../../domain/player/heat';
import { movePlayer, toMoveInput } from '../../domain/player/player';
import type { Player } from '../../domain/player/types';
import { handleCollision } from '../../domain/race/collision';
import { GAME } from '../../domain/race/constants';
import { createTestDeck, createTestPlayer } from '../helpers/test-factories';

const BASE_SPEED = 3;
/** 長い直線を持つコース（x 軸の正の向きへ走る） */
const track = [{ x: 0, y: 0 }, { x: 4000, y: 0 }, { x: 4000, y: 1000 }, { x: 0, y: 1000 }];

const findCard = (id: string) => {
  const card = ALL_CARDS.find(c => c.id === id);
  if (!card) throw new Error(`カード ${id} がありません`);
  return card;
};

/** 手札から選んで車に付けるまでを、ゲームと同じ関数で行う */
const pick = (id: string, overrides: Partial<Player> = {}, random: () => number = () => 0): Player => {
  const deck = selectCard(random, createTestDeck({ hand: [findCard(id)] }), id);
  return { ...applyCardEffectsToPlayer(createTestPlayer({ x: 500, y: 0 }), deck), ...overrides };
};
const plain = (overrides: Partial<Player> = {}): Player => createTestPlayer({ x: 500, y: 0, ...overrides });

interface Control { readonly handbrake?: boolean; readonly steering?: number }

const effectsOf = (p: Player, rival?: Player) => computeAllCardEffects(p.activeCards, {
  elapsedSec: p.cardElapsed,
  slipstreaming: rival !== undefined && isSlipstreaming(p, rival),
});

/** ゲームのループと同じ順で、カードの効果を計算して1フレーム進める */
const step = (p: Player, control: Control = {}, rival?: Player) => {
  const effects = effectsOf(p, rival);
  return movePlayer(p, BASE_SPEED * effects.speedMul, track, GAME.TRACK_WIDTH,
    toMoveInput(control.handbrake ?? false, control.steering ?? 0, effects));
};

const run = (p: Player, frames: number): Player => {
  let current = p;
  for (let i = 0; i < frames; i++) current = step(current).player;
  return current;
};

const CORNERING: Control = { handbrake: true, steering: 1 };

/** 直線を走る速さが、カード無しの何倍か */
const speedRatio = (p: Player, rival?: Player) => step(p, {}, rival).velocity / step(plain()).velocity;
/** 遅い時に1フレームで戻る速さが、カード無しの何倍か */
const accelRatio = (id: string) =>
  (step(pick(id, { speed: 0.5 })).player.speed - 0.5) / (step(plain({ speed: 0.5 })).player.speed - 0.5);
/** キーを押した時に曲がる角度が、カード無しの何倍か */
const turnRatio = (id: string) => {
  const turnRate = (p: Player) => collectPlayerInputs([p], { d: true }, { L: false, R: false, D: false }, 'solo', false, 0, track)[0].turnRate;
  return turnRate(pick(id)) / turnRate(plain());
};
/** ドリフトを終えた直後の加速の分が、カード無しの何倍か */
const driftBoostRatio = (id: string) => {
  const drift = { active: false, duration: 0, slipAngle: 0, boostRemaining: DRIFT.BOOST_DURATION, boostPower: 0.3 };
  const gain = (withBoost: Player, without: Player) => step(withBoost).velocity - step(without).velocity;
  // 最高速度の倍率は両方に掛かるので、割って除く
  return gain(pick(id, { drift }), pick(id)) / effectsOf(pick(id)).speedMul / gain(plain({ drift }), plain());
};
/** 壁へ向かって1フレーム進める */
const TO_WALL = { y: GAME.TRACK_WIDTH - 1, angle: Math.PI / 2 };
/** 壁に当たって落ちる速さが、カード無しの何倍か */
const wallLossRatio = (id: string) => {
  const loss = (p: Player) => {
    const result = step(p);
    expect(result.wallHit).toBe(true);
    return 1 - result.player.speed;
  };
  return loss(pick(id, TO_WALL)) / loss(plain(TO_WALL));
};

interface CardCheck { readonly description: string; readonly check: () => void }

const CARD_CHECKS: Record<string, CardCheck> = {
  SPD_01: {
    description: '最高速度 +15%（1ラップ）',
    check: () => {
      expect(speedRatio(pick('SPD_01'))).toBeCloseTo(1.15);
      expect(speedRatio(run(pick('SPD_01'), 600))).toBeCloseTo(1.15);
    },
  },
  SPD_02: {
    description: '加速力 +25%（1ラップ）',
    check: () => expect(accelRatio('SPD_02')).toBeCloseTo(1.25),
  },
  SPD_03: {
    description: '相手の後方で速度 +10%',
    check: () => {
      expect(speedRatio(pick('SPD_03'), plain({ x: 550 }))).toBeCloseTo(1.1);
      expect(speedRatio(pick('SPD_03'), plain({ x: 450 }))).toBeCloseTo(1);
    },
  },
  SPD_04: {
    description: 'ラップ開始直後3秒間、速度 +30%',
    check: () => {
      expect(speedRatio(pick('SPD_04'))).toBeCloseTo(1.3);
      expect(speedRatio(pick('SPD_04', { cardElapsed: 2.99 }))).toBeCloseTo(1.3);
      expect(speedRatio(pick('SPD_04', { cardElapsed: 3 }))).toBeCloseTo(1);
    },
  },
  SPD_05: {
    description: '最高速度 +10%、加速力 +10%、ドリフトブースト +20%',
    check: () => {
      expect(speedRatio(pick('SPD_05'))).toBeCloseTo(1.1);
      expect(accelRatio('SPD_05')).toBeCloseTo(1.1);
      expect(driftBoostRatio('SPD_05')).toBeCloseTo(1.2);
    },
  },
  HDL_01: {
    description: '旋回速度 +20%',
    check: () => expect(turnRatio('HDL_01')).toBeCloseTo(1.2),
  },
  HDL_02: {
    description: 'ドリフトブースト +50%、ドリフト最低速度条件 -20%',
    check: () => {
      expect(driftBoostRatio('HDL_02')).toBeCloseTo(1.5);
      const canDrift = (speed: number) => step(pick('HDL_02', { speed }), CORNERING).player.drift.active;
      expect(canDrift(DRIFT.MIN_SPEED * 0.81)).toBe(true);
      expect(canDrift(DRIFT.MIN_SPEED * 0.79)).toBe(false);
    },
  },
  HDL_03: {
    description: 'コーナリング中の減速 -30%',
    check: () => {
      const loss = (p: Player) => 1 - step(p, CORNERING).player.speed;
      expect(loss(pick('HDL_03')) / loss(plain())).toBeCloseTo(0.7);
    },
  },
  HDL_04: {
    description: '旋回速度 +15%、ドリフトブースト +30%、壁減速 -20%',
    check: () => {
      expect(turnRatio('HDL_04')).toBeCloseTo(1.15);
      expect(driftBoostRatio('HDL_04')).toBeCloseTo(1.3);
      expect(wallLossRatio('HDL_04')).toBeCloseTo(0.8);
    },
  },
  DEF_01: {
    description: '壁ヒット減速を50%軽減',
    check: () => expect(wallLossRatio('DEF_01')).toBeCloseTo(0.5),
  },
  DEF_02: {
    description: '次の1回の衝突（壁/車）を完全無効化',
    check: () => {
      const drift = { active: true, duration: 1, slipAngle: 0, boostRemaining: 0, boostPower: 0 };

      // 壁: 遅くならず、ドリフトも切れない。2回目は無効にならない
      const first = step(pick('DEF_02', { ...TO_WALL, drift, speed: 0.9 }), CORNERING);
      const unhit = step(plain({ drift, speed: 0.9 }), CORNERING);
      expect(first.wallHit).toBe(true);
      expect(first.player.speed).toBeCloseTo(unhit.player.speed);
      expect(first.player.drift.active).toBe(true);
      expect(first.player.shieldCount).toBe(0);
      const second = step({ ...first.player, ...TO_WALL, x: 500, wallStuck: 0 }, CORNERING);
      expect(second.wallHit).toBe(true);
      expect(second.player.speed).toBeLessThan(first.player.speed);
      expect(second.player.drift.active).toBe(false);

      // 車: 押されず、ドリフトも切れない
      const me = pick('DEF_02', { drift });
      const hit = handleCollision(me, plain({ x: 515 }), GAME.COLLISION_DIST);
      expect(hit?.player1).toMatchObject({ x: 500, y: 0, drift, shieldCount: 0 });
    },
  },
  DEF_03: {
    description: '壁ヒット後に小ブースト（0.15、0.3秒）',
    check: () => {
      const gainAfter = (frames: number) =>
        step(run(step(pick('DEF_03', TO_WALL)).player, frames)).velocity
        - step(run(step(plain(TO_WALL)).player, frames)).velocity;
      expect(gainAfter(0)).toBeCloseTo(BASE_SPEED * 0.15);
      expect(gainAfter(19)).toBeCloseTo(0);
      expect(speedRatio(pick('DEF_03'))).toBeCloseTo(1);
    },
  },
  SPC_01: {
    description: 'HEAT 蓄積速度 ×2',
    check: () => {
      const nearWall = GAME.TRACK_WIDTH - 5;
      const gain = (mul: number) =>
        updateHeat(plain().heat, nearWall, Infinity, 1 / 60, mul, GAME.TRACK_WIDTH, GAME.COLLISION_DIST).gauge
        // 自然に減る分は倍率に関係ないので、足し戻して蓄積だけを比べる
        - updateHeat({ ...plain().heat, gauge: 0.5 }, 0, Infinity, 1 / 60, mul, GAME.TRACK_WIDTH, GAME.COLLISION_DIST).gauge + 0.5;
      expect(gain(effectsOf(pick('SPC_01')).heatGainMul) / gain(1)).toBeCloseTo(2);
    },
  },
  SPC_03: {
    description: 'ランダムに2枚のカード効果を同時発動',
    check: () => {
      // 乱数 0 では、一覧の先頭2枚（最高速度 +15%・加速力 +25%）を引く
      expect(effectsOf(pick('SPC_03', {}, () => 0))).toMatchObject({ speedMul: 1.15, accelMul: 1.25 });
      // シールドを引けば、シールドとして働く
      const shield = ALL_CARDS.filter(c => c.id !== 'SPC_03').findIndex(c => c.id === 'DEF_02');
      expect(pick('SPC_03', {}, () => (shield + 0.5) / 13).shieldCount).toBe(1);
      // どの乱数でも、違う2枚を引き、自分自身は引かない
      for (let i = 0; i < 100; i++) {
        const { activeCards } = pick('SPC_03', {}, () => i / 100);
        expect(new Set(activeCards).size).toBe(2);
        expect(activeCards.every(e => e.specialType !== 'wildcard')).toBe(true);
      }
    },
  },
};

describe('全カードの説明と効果', () => {
  it('すべてのカードに、効果の確かめ方がある', () => {
    expect(Object.keys(CARD_CHECKS).sort()).toEqual(ALL_CARDS.map(c => c.id).sort());
  });

  it.each(ALL_CARDS.map(c => [c.id, c.name] as const))('%s %s は説明どおりに効く', (id) => {
    expect(findCard(id).description).toBe(CARD_CHECKS[id].description);
    CARD_CHECKS[id].check();
  });

  it('効果の無いカードは1枚も無い', () => {
    const none = JSON.stringify(computeAllCardEffects([]));
    const isIdle = (effect: CardEffect) =>
      effect.specialType !== 'wildcard'
      && !effect.shieldCount
      && JSON.stringify(computeAllCardEffects([effect], { elapsedSec: 0, slipstreaming: true })) === none;
    expect(ALL_CARDS.filter(c => isIdle(c.effect)).map(c => c.name)).toEqual([]);
  });

  it('カードが無ければ、曲がる角度は基準のまま', () => {
    const [input] = collectPlayerInputs([plain()], { d: true }, { L: false, R: false, D: false }, 'solo', false, 0, track);
    expect(input.turnRate).toBeCloseTo(PLAYER.TURN_RATE);
  });
});
