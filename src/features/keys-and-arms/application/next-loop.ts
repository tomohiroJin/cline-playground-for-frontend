/**
 * KEYS & ARMS — 次の周へ進む
 */
import { loopTip } from './stage-tips';
import type { StageLogicContext } from './stage-logic-context';

/**
 * 周を1つ進め、洞窟へ切り替える
 * @param suffix 切替画面の「LOOP n」に続ける文字
 */
export function startNextLoop({ game, hud, nav }: Pick<StageLogicContext, 'game' | 'hud' | 'nav'>, suffix = ''): void {
  game.loop++;
  game.noDmg = true;
  if (game.hp < game.maxHp) game.hp++;
  hud.record({ bestLoop: game.loop });
  hud.transTo(`LOOP ${game.loop}${suffix}`, nav.cave, 'HARDER!', loopTip(game.loop));
}
