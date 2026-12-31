import { CONFIG } from '../config';
import { EFFECT_TYPE } from '../constants';
import { EffectTypeValue, InputState, Player, Ramp } from '../types';
import { mathUtils } from '../math-utils';

/** 有限数であることを検証する（DbC） */
const assertFinite = (value: number, label: string): void => {
  if (!Number.isFinite(value)) {
    throw new Error(`物理演算エラー: ${label}が有限数ではありません: ${value}`);
  }
};

/** 物理演算ドメインサービス */
export const physics = {
  /** 坂を下る向きと逆の矢印だけを押して、踏ん張っているか */
  isBracing: (input: InputState, dir: Ramp['dir']): boolean =>
    dir === 1 ? input.left && !input.right : input.right && !input.left,
  /** プレイヤーの移動を適用する。踏ん張っても、坂を下る速さは下限を割らない */
  applyMovement: (player: Player, input: InputState, speed: number, dir: Ramp['dir']): Player => {
    assertFinite(speed, 'speed');
    assertFinite(player.x, 'player.x');
    let vx =
      player.vx + (input.left ? -CONFIG.physics.moveAccel : 0) + (input.right ? CONFIG.physics.moveAccel : 0);
    vx *= CONFIG.physics.friction;
    if (physics.isBracing(input, dir)) vx = dir * Math.max(vx * dir, CONFIG.physics.minBraceProgress - speed * 1.2);
    return {
      ...player,
      x: mathUtils.clamp(player.x + dir * speed * 1.2 + vx, CONFIG.player.moveMargin, CONFIG.screen.width - CONFIG.player.moveMargin),
      vx,
    };
  },
  /**
   * ジャンプ処理を適用する。
   * 新しく押したジャンプは少しの間覚えておき、地上に着いた次のフレームで跳ぶ。押しっぱなしは、着地後に間を置いて跳ぶ
   */
  applyJump: (
    player: Player,
    input: InputState,
    effType: EffectTypeValue | undefined,
    effTimer: number
  ): { player: Player; didJump: boolean } => {
    let { y, vy, jumping, jumpCD, onGround } = player;
    let didJump = false;
    let jumpBuffer = input.jumpPressed ? CONFIG.jump.bufferFrames : Math.max(0, player.jumpBuffer - 1);
    const pressed = jumpBuffer > 0 && !jumping;
    const forceJ =
      effType === EFFECT_TYPE.FORCE_JUMP &&
      effTimer % CONFIG.effect.forceJumpInterval === 0 &&
      onGround &&
      jumpCD <= 0;
    if (pressed || forceJ || (input.jump && onGround && jumpCD <= 0)) {
      jumping = true;
      vy = forceJ && !pressed ? CONFIG.jump.forcedPower : CONFIG.jump.power;
      onGround = false;
      jumpCD = CONFIG.jump.cooldown;
      jumpBuffer = 0;
      didJump = true;
    }
    if (jumping) {
      vy += CONFIG.physics.gravity;
      y += vy;
      if (y >= 0) {
        y = 0;
        vy = 0;
        jumping = false;
        onGround = true;
        jumpCD = CONFIG.jump.landingCooldown;
      }
    }
    if (jumpCD > 0) jumpCD--;
    if (jumpCD <= 0 && !jumping) onGround = true;
    return { player: { ...player, y, vy, jumping, jumpCD, jumpBuffer, onGround }, didJump };
  },
  /** ランプ遷移の判定と処理を行う */
  checkTransition: (
    player: Player,
    ramps: Ramp[],
    width: number
  ): { transitioned: boolean; player: Player; isGoal?: boolean } => {
    const ramp = ramps[player.ramp];
    if (!ramp || player.jumping) return { transitioned: false, player };
    const atEnd =
      (ramp.dir === 1 && player.x >= width - CONFIG.ramp.transitionMargin) || (ramp.dir === -1 && player.x <= CONFIG.ramp.transitionMargin);
    if (!atEnd) return { transitioned: false, player };
    const next = player.ramp + 1;
    if (next >= ramps.length) return { transitioned: false, player, isGoal: true };
    return {
      transitioned: true,
      player: { ...player, ramp: next, x: ramps[next].dir === 1 ? CONFIG.ramp.startOffset : width - CONFIG.ramp.startOffset, y: 0 },
    };
  },
} as const;
