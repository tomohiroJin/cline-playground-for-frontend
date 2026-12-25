/**
 * 1フレーム分の描画（重ねる順番）
 */
import { getMalletScale } from '../../domain/comeback';
import { isEffectActive } from '../../domain/items';
import { getAllMallets } from '../../domain/pair-match-logic';
import type { EffectTarget, GameState, Puck } from '../../domain/types';
import { renderer } from '../renderer/renderer';
import type { GameLoopContext } from './context';

type Ctx = CanvasRenderingContext2D;

/** 画面を消して、フィールドを描く */
export const drawBackground = (ctx: Ctx, { config, consts }: GameLoopContext, game: GameState, now: number): void => {
  renderer.clear(ctx, consts, now);
  renderer.drawField(ctx, config.field, consts, game.obstacleStates, now);
};

/** 全部のマレットを、奥から手前の順に描く（scaleOf を省くと、元の大きさで描く） */
export const drawMallets = (
  ctx: Ctx,
  { consts, playerColor, cpuColor }: GameLoopContext,
  game: GameState,
  scaleOf?: (side: EffectTarget) => number
): void => {
  const { cpu, enemy, ally, player, effects } = game;
  renderer.drawMallet(ctx, cpu, cpuColor, false, consts, scaleOf?.('cpu'));
  if (enemy) renderer.drawMallet(ctx, enemy, cpuColor, false, consts, scaleOf?.('enemy'));
  if (ally) renderer.drawMallet(ctx, ally, playerColor, (effects.ally?.invisible ?? 0) > 0, consts, scaleOf?.('ally'));
  renderer.drawMallet(ctx, player, playerColor, effects.player.invisible > 0, consts, scaleOf?.('player'));
};

/** アイテムとパックを描く */
export const drawItemsAndPucks = (
  ctx: Ctx, { consts }: GameLoopContext, game: GameState, pucks: readonly Puck[], now: number
): void => {
  for (const item of game.items) renderer.drawItem(ctx, item, now, consts);
  for (const puck of pucks) renderer.drawPuck(ctx, puck, consts);
};

/** 効果と点差に応じた大きさで、マレットを描く */
export const drawScaledMallets = (ctx: Ctx, loop: GameLoopContext, game: GameState, now: number): void => {
  const scores = loop.refs.scoreRef.current;
  drawMallets(ctx, loop, game, side => getMalletScale(game.effects, side, scores, now, loop.consts));
};

/** 試合中の画面を描く */
export const drawPlaying = (
  ctx: Ctx, loop: GameLoopContext, game: GameState, pucks: readonly Puck[], now: number
): void => {
  const { config, consts, hitStop, refs, showHelp } = loop;
  const { effects } = game;
  drawBackground(ctx, loop, game, now);
  renderer.drawEffectZones(ctx, effects, now, consts);
  drawItemsAndPucks(ctx, loop, game, pucks, now);
  drawScaledMallets(ctx, loop, game, now);
  renderer.drawParticles(ctx, game.particles);
  renderer.drawHUD(ctx, effects, now, consts);
  renderer.drawFlash(ctx, game.flash, now, consts);
  renderer.drawFeverEffect(ctx, game.fever.active, now, consts);
  renderer.drawCombo(ctx, game.combo, now, consts);

  if (effects.player.shield || effects.ally?.shield) renderer.drawShield(ctx, true, config.field.goalSize, consts);
  if (effects.cpu.shield || effects.enemy?.shield) renderer.drawShield(ctx, false, config.field.goalSize, consts);
  for (const { mallet, side } of getAllMallets(game)) {
    if (isEffectActive(effects[side]?.magnet ?? null, now)) renderer.drawMagnetEffect(ctx, mallet, now);
  }
  renderer.drawShockwave(ctx, hitStop);

  // 接続の知らせは最前面（ヘルプの下）
  renderer.drawToast(ctx, refs.gamepadToastRef?.current, now);
  if (showHelp) renderer.drawHelp(ctx, consts, config.field);
};
