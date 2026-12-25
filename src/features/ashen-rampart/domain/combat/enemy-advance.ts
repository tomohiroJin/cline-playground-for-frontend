/**
 * 敵の出現・移動・守り手への攻撃
 */
import type { StageMap } from '../board/stage-map';
import { isSlowCell } from '../board/stage-map';
import { attackersFor, isBlocked } from './blocking';
import type { BlockContext } from './blocking';
import type { ActiveEnemy, CombatState, PlacedUnit, TickEvent } from './combat-state';
import { getEnemySpec } from './enemies';
import { goalFor, laneFor } from './enemy-position';

/** 滞留セル上の移動量倍率 */
export const SLOW_TERRAIN_MULT = 0.6;

/** そのウェーブ定義から、この tick に出現すべき敵を作る */
export const spawnAt = (state: CombatState, tick: number, nextId: number): ActiveEnemy[] => {
  const spawned: ActiveEnemy[] = [];
  let id = nextId;
  state.waves.forEach((wave) => {
    wave.entries.forEach((entry) => {
      for (let c = 0; c < entry.count; c++) {
        // 出現判定は新 tick ではなく tick - 1 基準（呼び出し側で tick = state.tick + 1 を渡すため）
        if (wave.startTick + c * entry.spawnIntervalTicks !== tick - 1) continue;
        const spec = getEnemySpec(entry.enemyId);
        spawned.push({
          id: id++,
          enemyId: entry.enemyId,
          hp: spec.hp,
          maxHp: spec.hp,
          // 全ての敵は所属レーンの入口（0）から進軍する（フィードバック#4）
          progress: 0,
          spawnTick: tick,
          laneIndex: entry.laneIndex,
          alive: true,
          leaked: false,
          groundedUntilTick: 0,
        });
      }
    });
  });
  return spawned;
};

/** moveEnemies の時間・速度に関する文脈をまとめたもの（パラメータ3個超過を避けるため） */
interface MoveContext {
  tick: number;
  slowUntilTick: number;
  slowMultiplier: number;
}

/**
 * 敵の移動
 *
 * 出現直後の敵（spawnTick === tick）はまだ動かさない。時泥の効果中は
 * 全体の移動量が下がり、滞留セルではさらに移動量が落ちる（乗算）。
 * 罠・射撃の判定はこの後の座標を前提にするため、必ず先に確定させる。
 *
 * 経路上に守り手がいる地上の敵はここで止める（ブロック判定）。飛行は
 * ブロックを無視する。ただし地上化中は通常の地上敵として扱う（Task 6）。
 */
export const moveEnemies = (
  existing: readonly ActiveEnemy[],
  spawned: readonly ActiveEnemy[],
  ctx: MoveContext,
  map: StageMap,
  units: readonly PlacedUnit[]
): ActiveEnemy[] => {
  const slowMult = ctx.tick <= ctx.slowUntilTick ? ctx.slowMultiplier : 1;
  return [...existing, ...spawned].map((enemy) => {
    if (!enemy.alive) return enemy;
    if (enemy.spawnTick === ctx.tick) return enemy;
    if (isBlocked({ units, map, tick: ctx.tick }, enemy)) return enemy;
    const spec = getEnemySpec(enemy.enemyId);
    const lane = laneFor(map, enemy);
    const cell = lane[Math.min(Math.floor(enemy.progress), goalFor(map, enemy))];
    const terrain = cell && isSlowCell(map, cell) ? SLOW_TERRAIN_MULT : 1;
    return { ...enemy, progress: enemy.progress + spec.speed * terrain * slowMult };
  });
};

/**
 * 敵の攻撃と守り手の消滅
 *
 * 移動確定後に呼ぶ。**自分をブロックしている守り手か、射程内の最も近い守り手**を
 * attackIntervalTicks ごとに削り、0 になった守り手を取り除く（反復5・設計書 §4）。
 * 標的の決定は attackTargetIndexFor が持ち、この関数は「誰が誰を殴るか」を知らない。
 *
 * 攻撃タイミングは敵ごとの内部カウンタではなく
 * `tick % attackIntervalTicks === 0` で決める。敵に状態を増やさずに済み、
 * 同じ敵が同じ tick に二度殴ることもない。
 *
 * 契約: `unitIndex` は消滅前（この関数の入力である ctx.units）の配列の index。
 * unit-lost の後に返り値の配列が縮むため、同一 tick 内の shot イベントの
 * unitIndex とはずれる。描画側は unit-damaged / unit-lost が持つ pos で
 * 座標から解決する（Task 11）。
 */
export const applyEnemyAttacks = (
  ctx: BlockContext,
  moved: readonly ActiveEnemy[],
  events: TickEvent[]
): PlacedUnit[] => {
  const { units, tick } = ctx;
  const damaged = units.map((unit, unitIndex) => {
    const attackers = attackersFor(ctx, moved, unitIndex);
    const total = attackers.reduce((sum, enemy) => {
      const spec = getEnemySpec(enemy.enemyId);
      if (spec.attackIntervalTicks <= 0) return sum;
      if (tick % spec.attackIntervalTicks !== 0) return sum;
      events.push({
        kind: 'unit-damaged', unitIndex, pos: unit.pos, enemyId: enemy.id, amount: spec.attack,
      });
      return sum + spec.attack;
    }, 0);
    return total === 0 ? unit : { ...unit, hp: unit.hp - total };
  });
  damaged.forEach((unit, unitIndex) => {
    if (unit.hp > 0) return;
    events.push({ kind: 'unit-lost', unitIndex, cardId: unit.cardId, pos: unit.pos });
  });
  return damaged.filter((unit) => unit.hp > 0);
};
