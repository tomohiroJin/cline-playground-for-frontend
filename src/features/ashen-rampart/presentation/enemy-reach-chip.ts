/**
 * 置いた札が「敵の射程内」か（画面の寸法の設計書 §3.5.1 の A の一部）
 *
 * 射程攻撃を受けるのは守り手（units）だけ（enemy-advance.ts・blocking.ts）。魔力炉・罠・燠火は HP を持たないので付けない。
 * reachCells は経路外だけ（enemy-reach.ts）なので、経路の上の守り手には付かない（盤面の射程の知らせと範囲を揃えた割り切り）。
 * reachCells は台本全体から求めた集合なので、射程持ちが倒れた後も出続ける（「このステージで届く場所」の意味）。
 */
import type { CellPos } from '../domain/board/stage-map';
import { getCardDefinition } from '../domain/cards/card-pool';
import { placementKindOf } from '../domain/cards/card-definition';
import type { PlateModel } from './board-plates';

export const isPlateInEnemyReach = (plate: PlateModel, reachCells: readonly CellPos[]): boolean =>
  placementKindOf(getCardDefinition(plate.cardId)) === 'unit' &&
  reachCells.some((cell) => cell.x === plate.pos.x && cell.y === plate.pos.y);
