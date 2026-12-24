/**
 * KEYS & ARMS — ゲーム開始
 */
import type { StageLogicContext } from '../types/stage-logic-context';

/** ゲームを最初から始める関数を生成する */
export function createStartGame({ G, hud, nav }: Pick<StageLogicContext, 'G' | 'hud' | 'nav'>): () => void {
  const { transTo } = hud;

  return function startGame() {
    const cheat = G.cheatBuf.endsWith('jin'); G.cheatBuf = '';
    G.loop = 1; G.score = 0; G.dispScore = 0; G.hp = cheat ? 20 : 3; G.maxHp = cheat ? 20 : 3; G.noDmg = true; G.hurtFlash = 0; G.bgmBeat = 0; transTo('CAVE', nav.cave, 'FIND 3 KEYS');
  };
}
