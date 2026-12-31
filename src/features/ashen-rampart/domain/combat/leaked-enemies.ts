/**
 * 灰燼の城壁 - 砦に通した敵の内訳（結果画面の振り返り。Issue #460）
 *
 * 倒した敵の数（defeated-count.ts）と同じ理由で、イベントを足し込まずに状態から数える。
 */
import type { CombatState } from './combat-state';

export interface LeakedGroup {
  laneIndex: number;
  enemyId: string;
  count: number;
}

/** 道の順。同じ道の中は、先に現れた種類から */
export const leakedEnemiesOf = (state: Pick<CombatState, 'enemies'>): LeakedGroup[] =>
  state.enemies
    .filter((enemy) => enemy.leaked)
    .reduce<LeakedGroup[]>((groups, { laneIndex, enemyId }) => {
      const isSame = (group: LeakedGroup): boolean =>
        group.laneIndex === laneIndex && group.enemyId === enemyId;
      return groups.some(isSame)
        ? groups.map((group) => (isSame(group) ? { ...group, count: group.count + 1 } : group))
        : [...groups, { laneIndex, enemyId, count: 1 }];
    }, [])
    .sort((a, b) => a.laneIndex - b.laneIndex);
