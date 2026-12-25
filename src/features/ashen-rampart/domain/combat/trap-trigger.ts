/**
 * 罠の発動（棘罠のダメージと、落網の地上化）
 */
import type { StageMap } from '../board/stage-map';
import { getCardDefinition } from '../cards/card-pool';
import type { ActiveEnemy, PlacedTrap } from './combat-state';
import { applyDamage, hitOn, type DamageDraft } from './damage';
import { enemyPosition } from './enemy-position';
import { isEnemyFlying } from './enemy-status';

/** 罠が発動する距離（セル）。表示側の STACK_DISTANCE とは無関係 */
export const TRAP_TRIGGER_DISTANCE = 0.5;

/** 敵の状態変更の下書き（地上化） */
export type EnemyStatusDraft = { groundedUntilTick?: number };

/**
 * 罠の発動
 *
 * 罠は2種類の対象判定を持つ:
 *   棘罠   … 地上にダメージ
 *   落網   … 飛行を地上化（ダメージなし）
 * 発動条件が逆のカードがあるため、対象判定は罠ごとに決める。
 *
 * 移動確定後の座標で判定する。ダメージは下書き（DamageDraft）に、状態変更は
 * statusById に反映するが、生死・状態の確定はまだしない（射撃・業火と合算してから
 * resolveDamage でまとめて行う）。いずれも罠・射撃・業火の3段階で共有する
 * 下書きなので、この関数はそれらを直接書き換える（1 tick 分の作業用 Map で
 * あり外部状態ではない）。
 */
export const applyTraps = (
  traps: readonly PlacedTrap[],
  moved: readonly ActiveEnemy[],
  draft: DamageDraft,
  ctx: { statusById: Map<number, EnemyStatusDraft>; tick: number; map: StageMap }
): PlacedTrap[] =>
  traps.map((trap, trapIndex) => {
    if (trap.usesLeft <= 0) return trap;
    const spec = getCardDefinition(trap.cardId).trap;
    if (!spec) return trap;
    let usesLeft = trap.usesLeft;
    const hitEnemyIds = [...trap.hitEnemyIds];
    moved.forEach((enemy) => {
      if (!enemy.alive || usesLeft <= 0) return;
      if (hitEnemyIds.includes(enemy.id)) return;
      const flying = isEnemyFlying(enemy, ctx.tick);
      // 落網は飛行のみ、それ以外の罠は地上のみに発動する
      const targetsFlying = spec.groundedTicks !== undefined;
      if (targetsFlying !== flying) return;
      const pos = enemyPosition(ctx.map, enemy);
      if (Math.hypot(pos.x - trap.pos.x, pos.y - trap.pos.y) > TRAP_TRIGGER_DISTANCE) return;
      // 落網（damage 0）は applyDamage が何もしない（raw <= 0 は無操作）
      applyDamage(draft, hitOn(enemy, spec.damage, { kind: 'trap', index: trapIndex }, draft.abilityOverrides));
      if (spec.groundedTicks !== undefined) {
        ctx.statusById.set(enemy.id, { groundedUntilTick: ctx.tick + spec.groundedTicks - 1 });
      }
      hitEnemyIds.push(enemy.id);
      usesLeft -= 1;
      draft.events.push({ kind: 'trap', trapIndex, targetId: enemy.id });
    });
    return { ...trap, usesLeft, hitEnemyIds };
  });
