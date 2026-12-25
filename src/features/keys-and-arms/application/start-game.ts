/**
 * KEYS & ARMS — ゲーム開始
 */
import { STAGE_TIPS } from './stage-tips';
import type { StageLogicContext } from './stage-logic-context';

/** ゲームを最初から始める関数を生成する */
export function createStartGame({ game, hud, nav }: Pick<StageLogicContext, 'game' | 'hud' | 'nav'>): () => void {
  const { transTo } = hud;

  return function startGame() {
    const cheat = game.cheatBuf.endsWith('jin'); game.cheatBuf = '';
    game.loop = 1; game.score = 0; game.dispScore = 0; game.hp = cheat ? 20 : 3; game.maxHp = cheat ? 20 : 3; game.noDmg = true; game.hurtFlash = 0; game.bgmBeat = 0; transTo('CAVE', nav.cave, 'FIND 3 KEYS', STAGE_TIPS.cave);
  };
}
