/**
 * 1フレーム分の描画（重ねる順番）
 */
import { getMalletScale } from '../../domain/comeback';
import { getItemCues } from '../../domain/item-guide';
import { isEffectActive } from '../../domain/items';
import { getAllMallets } from '../../domain/pair-match-logic';
import type { EffectState, GameState, Puck } from '../../domain/types';
import { renderer } from '../renderer/renderer';
import type { GameLoopContext } from './context';

type Ctx = CanvasRenderingContext2D;

/** 画面を消して、フィールドを描く */
export const drawBackground = (ctx: Ctx, { config, consts, goalSizeOf }: GameLoopContext, game: GameState, now: number): void => {
  renderer.clear(ctx, consts, now);
  renderer.drawField(ctx, config.field, consts, game.obstacleStates, now, goalSizeOf);
};

/** 全部のマレットを、奥から手前の順に描く（scaleOf を省くと、元の大きさで描く） */
export const drawMallets = (
  ctx: Ctx,
  { consts, playerColor, cpuColor }: GameLoopContext,
  game: GameState,
  scaleOf?: (effect: EffectState | undefined, isPlayerTeam: boolean) => number | undefined
): void => {
  const { cpu, enemy, ally, player, effects } = game;
  renderer.drawMallet(ctx, cpu, cpuColor, effects.cpu.invisible > 0, consts, scaleOf?.(effects.cpu, false));
  if (enemy) renderer.drawMallet(ctx, enemy, cpuColor, (effects.enemy?.invisible ?? 0) > 0, consts, scaleOf?.(effects.enemy, false));
  if (ally) renderer.drawMallet(ctx, ally, playerColor, (effects.ally?.invisible ?? 0) > 0, consts, scaleOf?.(effects.ally, true));
  renderer.drawMallet(ctx, player, playerColor, effects.player.invisible > 0, consts, scaleOf?.(effects.player, true));
};

/** アイテムとパックを描く */
export const drawItemsAndPucks = (
  ctx: Ctx, { consts }: GameLoopContext, game: GameState, pucks: readonly Puck[], now: number
): void => {
  for (const item of game.items) renderer.drawItem(ctx, item, now, consts);
  for (const puck of pucks) renderer.drawPuck(ctx, puck, consts);
};

/** FEVER 中は、画面全体の演出と紛れないよう、合図の光を弱める */
const FEVER_CUE_STRENGTH = 0.55;

/** 物を「通す／止める」の合図（得点の演出と紛れるので、ゴールの演出中は描かない） */
export const drawItemGuide = (
  ctx: Ctx, { config, consts, is2PMode, itemHintFrames }: GameLoopContext, game: GameState, now: number
): void => {
  const style = { strength: game.fever.active ? FEVER_CUE_STRENGTH : 1, isSteady: config.reducedMotion ?? false };
  for (const cue of getItemCues(game.items, consts, is2PMode)) {
    // 物の判定は、点差で狭くならない元の幅で行う
    renderer.drawItemCue(ctx, cue, config.field.goalSize, now, style, consts);
    if (cue.side === 'player' && itemHintFrames > 0) renderer.drawItemHint(ctx, cue.item, consts);
  }
};

/** 効果と点差に応じた大きさで、マレットを描く */
export const drawScaledMallets = (ctx: Ctx, loop: GameLoopContext, game: GameState, now: number): void => {
  const scores = loop.refs.scoreRef.current;
  drawMallets(ctx, loop, game, (effect, isPlayerTeam) =>
    effect && getMalletScale(effect, isPlayerTeam, scores, now, loop.consts)
  );
};

/** 試合中の画面を描く */
export const drawPlaying = (
  ctx: Ctx, loop: GameLoopContext, game: GameState, pucks: readonly Puck[], now: number
): void => {
  const { config, consts, goalSizeOf, hitStop, refs, showHelp } = loop;
  const { effects } = game;
  drawBackground(ctx, loop, game, now);
  renderer.drawEffectZones(ctx, effects, now, consts);
  drawItemGuide(ctx, loop, game, now);
  drawItemsAndPucks(ctx, loop, game, pucks, now);
  drawScaledMallets(ctx, loop, game, now);
  renderer.drawParticles(ctx, game.particles);
  renderer.drawHUD(ctx, effects, now, consts);
  renderer.drawFlash(ctx, game.flash, now, consts);
  renderer.drawFeverEffect(ctx, game.fever.active, now, consts);
  renderer.drawCombo(ctx, game.combo, now, consts);

  if (effects.player.shield || effects.ally?.shield) renderer.drawShield(ctx, true, goalSizeOf('player'), consts);
  if (effects.cpu.shield || effects.enemy?.shield) renderer.drawShield(ctx, false, goalSizeOf('cpu'), consts);
  for (const { mallet, side } of getAllMallets(game)) {
    if (isEffectActive(effects[side]?.magnet ?? null, now)) renderer.drawMagnetEffect(ctx, mallet, now);
  }
  renderer.drawShockwave(ctx, hitStop);

  // 接続の知らせは最前面（ヘルプの下）
  renderer.drawToast(ctx, refs.gamepadToastRef?.current, now);
  if (showHelp) renderer.drawHelp(ctx, consts, config.field);
};
