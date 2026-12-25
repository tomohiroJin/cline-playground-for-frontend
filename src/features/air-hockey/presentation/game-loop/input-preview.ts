/**
 * 試合を進めない画面更新で、入力の位置にマレットだけを先に描く
 *
 * 試合は1秒60回しか進めないので、更新の多い画面（120Hz など）でそのまま待つと、
 * マウスや指に付いていくマレットが遅れて見える。試合の状態と入力は変えない。
 */
import type { GameState, Mallet } from '../../domain/types';
import type { GameLoopContext } from './context';
import { drawPlaying } from './draw';

/** 2人目がタッチで動かすマレット */
const findPartner = ({ config, is2PMode, is2v2Mode }: GameLoopContext, game: GameState): Mallet | undefined => {
  if (is2PMode) return game.cpu;
  return is2v2Mode && config.allyControlType === 'human' ? game.ally : undefined;
};

export const drawInputPreview = (ctx: CanvasRenderingContext2D, loop: GameLoopContext, game: GameState): void => {
  const { hitStop, refs } = loop;
  // 進行を止めて見せる場面では、マレットも動かない
  if (refs.phaseRef.current !== 'playing' || hitStop.active || game.goalEffect) return;

  const touch = refs.multiTouchRef?.current;
  const partner = findPartner(loop, game);
  const playerTarget = touch?.player1Position ?? refs.playerTargetRef?.current;
  const partnerTarget = partner && touch?.player2Position;
  if (!playerTarget && !partnerTarget) return;

  const { player } = game;
  const { x: playerX, y: playerY } = player;
  const partnerX = partner?.x ?? 0;
  const partnerY = partner?.y ?? 0;
  if (playerTarget) {
    player.x = playerTarget.x;
    player.y = playerTarget.y;
  }
  if (partner && partnerTarget) {
    partner.x = partnerTarget.x;
    partner.y = partnerTarget.y;
  }

  drawPlaying(ctx, loop, game, game.pucks, Date.now());

  player.x = playerX;
  player.y = playerY;
  if (partner) {
    partner.x = partnerX;
    partner.y = partnerY;
  }
};
