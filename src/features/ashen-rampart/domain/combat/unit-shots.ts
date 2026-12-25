/**
 * 守り手の射撃（標的選びと、単体・範囲・貫通の3つの当たり方）
 */
import type { CellPos, StageMap } from '../board/stage-map';
import type { CardDefinition } from '../cards/card-definition';
import { getCardDefinition } from '../cards/card-pool';
import type { ActiveEnemy, CombatState, DefeatSource, PlacedUnit } from './combat-state';
import { applyDamage, canTowerHit, hitOn, type DamageDraft } from './damage';
import { enemyPosition } from './enemy-position';
import { distanceToSegment } from './geometry';
import { damageBreakdown, effectiveDamage, effectiveRange } from './unit-stats';

/**
 * 守り手の射撃（クールダウンを消化し、射程内の先頭の敵を狙う）
 *
 * 罠の判定の後に行う（hpById に罠のダメージが反映済みの状態で対象の生死を見る）。
 * オーラ計算に今 tick 配置した守り手（篝火含む）も含めるため、units（unitsDraft）を
 * 反映した stateForDamage を effectiveDamage に渡す。素の state を渡すと
 * 今 tick に置いた守り手のダメージが0になるため、ここは順序も引数も変えてはいけない。
 */
export const applyUnitShots = (
  scene: { state: CombatState; units: readonly PlacedUnit[]; moved: readonly ActiveEnemy[] },
  draft: DamageDraft,
  ctx: { map: StageMap; tick: number }
): PlacedUnit[] => {
  const { state, units, moved } = scene;
  const { map, tick } = ctx;
  const stateForDamage: CombatState = { ...state, units: [...units] };
  return units.map((unit, unitIndex) => {
    const spec = getCardDefinition(unit.cardId).tower;
    if (!spec || spec.aura) return unit;
    if (unit.cooldownLeft > 0) return { ...unit, cooldownLeft: unit.cooldownLeft - 1 };
    const range = effectiveRange(stateForDamage, unitIndex, map);
    const target = selectUnitTarget(unit, spec, range, moved, map, draft.hpById, tick);
    if (!target) return unit;
    const { total: damage, auraBonus } = damageBreakdown(stateForDamage, unitIndex, map, target);
    const targetPos = enemyPosition(map, target);
    const distance = Math.hypot(targetPos.x - unit.pos.x, targetPos.y - unit.pos.y);
    draft.events.push({
      kind: 'shot',
      unitIndex,
      targetId: target.id,
      auraDamageBonus: auraBonus,
      // 素の射程を超えている＝鍛冶場のオーラで初めて届いた射撃
      beyondBaseRange: distance > spec.range,
    });
    const source: DefeatSource = { kind: 'unit', index: unitIndex };
    // 貫通・範囲・単体は互いに排他な3つの当たり方（設計書 §7 の3軸）。
    // 貫通は標的自身も直線上の1点として applyPiercingDamage が拾うため、
    // ここで別途 applyDamage しない（二重にダメージが乗ってしまう）。
    if (spec.piercing) {
      applyPiercingDamage(
        { from: unit.pos, toward: targetPos, range, damage, hitsFlying: spec.hitsFlying, source },
        moved,
        draft,
        ctx
      );
    } else {
      applyDamage(draft, hitOn(target, damage, source, draft.abilityOverrides));
      if (spec.splashRadius > 0) {
        applySplashDamage({ target, spec, unitIndex, stateForDamage }, moved, draft, ctx);
      }
    }
    // 発射周期をちょうど cooldownTicks tick にするため -1 する
    // （次tick以降の `cooldownLeft > 0` decrement 判定と合わせて、
    // ちょうど cooldownTicks tick後に再発射できる）。
    // Math.max で下限0にガード: 現行カードに cooldownTicks:0 の通常の守り手は存在しない
    // （aura守り手の beacon のみ0だが、aura守り手は関数冒頭で早期returnし本行に到達しない）が、
    // 将来のカード追加で0や不正値が来ても負のcooldownLeftを作らないための契約保証。
    return { ...unit, cooldownLeft: Math.max(0, spec.cooldownTicks - 1) };
  });
};

/** 射程内・命中対象種別を満たす敵のうち、砦に一番近い（progress 降順）ものを狙う */
const selectUnitTarget = (
  unit: PlacedUnit,
  spec: NonNullable<CardDefinition['tower']>,
  range: number,
  moved: readonly ActiveEnemy[],
  map: StageMap,
  hpById: ReadonlyMap<number, number>,
  tick: number
): ActiveEnemy | undefined =>
  [...moved]
    .filter((e) => e.alive && (hpById.get(e.id) ?? 0) > 0)
    .filter((e) => canTowerHit(spec, e, tick))
    .filter((e) => {
      const pos = enemyPosition(map, e);
      return Math.hypot(pos.x - unit.pos.x, pos.y - unit.pos.y) <= range;
    })
    .sort((a, b) => b.progress - a.progress)[0];

/**
 * 着弾点から splashRadius 以内の他の敵にも巻き込みダメージを与える
 *
 * ダメージは敵によらず一定だが、中心の敵のダメージ値を流用せず
 * 巻き込む敵ごとに effectiveDamage を呼び直す（damageBreakdown がダメージ算出の
 * 唯一の責務を持つという契約を、この呼び出し側でも崩さないため）。
 */
const applySplashDamage = (
  splash: {
    target: ActiveEnemy;
    spec: NonNullable<CardDefinition['tower']>;
    unitIndex: number;
    stateForDamage: CombatState;
  },
  moved: readonly ActiveEnemy[],
  draft: DamageDraft,
  ctx: { map: StageMap; tick: number }
): void => {
  const center = enemyPosition(ctx.map, splash.target);
  moved.forEach((other) => {
    if (other.id === splash.target.id || !other.alive) return;
    if (!canTowerHit(splash.spec, other, ctx.tick)) return;
    const pos = enemyPosition(ctx.map, other);
    if (Math.hypot(pos.x - center.x, pos.y - center.y) > splash.spec.splashRadius) return;
    const damage = effectiveDamage(splash.stateForDamage, splash.unitIndex, ctx.map, other);
    applyDamage(draft, hitOn(other, damage, { kind: 'unit', index: splash.unitIndex }, draft.abilityOverrides));
  });
};

/** 貫通の当たり幅（セル）。この距離まで直線に近い敵に当たる */
export const PIERCING_WIDTH = 0.5;

/** 貫通の1射（標的の方向へ射程いっぱいに伸ばした線分） */
interface PiercingShot {
  from: CellPos;
  toward: { x: number; y: number };
  range: number;
  damage: number;
  hitsFlying: boolean;
  source: DefeatSource;
}

/**
 * 貫通ダメージ
 *
 * 守り手から標的へ引いた直線上にいる敵すべてに、同じダメージを与える。
 * 標的より奥の敵にも当たるよう、線分は標的の先まで射程いっぱいに伸ばす。
 * **飛行の判定は範囲攻撃と同じ canTowerHit で行う**（反復7 段階2・PR #201 minor #6）。
 * 現行の徹甲弩は hitsFlying: true なので結果は変わらないが、対空をノックアウトした
 * 変種（knockout-cards.ts）が直線上の鴉に当たっていた。
 */
const applyPiercingDamage = (
  shot: PiercingShot,
  moved: readonly ActiveEnemy[],
  draft: DamageDraft,
  ctx: { map: StageMap; tick: number }
): void => {
  const dx = shot.toward.x - shot.from.x;
  const dy = shot.toward.y - shot.from.y;
  const length = Math.hypot(dx, dy) || 1;
  const end = {
    x: shot.from.x + (dx / length) * shot.range,
    y: shot.from.y + (dy / length) * shot.range,
  };
  moved.forEach((enemy) => {
    if (!enemy.alive) return;
    if ((draft.hpById.get(enemy.id) ?? enemy.hp) <= 0) return;
    if (!canTowerHit(shot, enemy, ctx.tick)) return;
    const pos = enemyPosition(ctx.map, enemy);
    if (distanceToSegment(pos, shot.from, end) > PIERCING_WIDTH) return;
    applyDamage(draft, hitOn(enemy, shot.damage, shot.source, draft.abilityOverrides));
  });
};
