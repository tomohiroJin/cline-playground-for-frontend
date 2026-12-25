/**
 * 灰燼の城壁 - 1 tick 前進（決定的・純粋関数）
 *
 * 乱数を取らないため、同じ状態と同じ操作列からは常に同じ結果になる。
 * 時間を進めるのは presentation の setInterval だけで、
 * ここにはタイマーも副作用も持ち込まない（設計書 §8.2）。
 *
 * 1 tick の処理順:
 *   操作 → マナ生成 → ドロー → 出現 → 移動 → 敵の攻撃 → 敵の回復 → 罠 → 射撃 → 業火 → 漏れ → 勝敗
 *
 *
 * `stepTick` 本体は上記の順で各段階を呼ぶだけの薄い関数にし、各段階の実装は
 * 段階ごとのファイルに置く: 操作=player-actions、マナ・ドロー=tick-supply、
 * 出現・移動・敵の攻撃=enemy-advance、敵の回復=enemy-heal、罠=trap-trigger、射撃=unit-shots。
 * ダメージの確定から勝敗までの短い段階だけをここに残す。
 */
import type { StageMap } from '../board/stage-map';
import type { BlockContext } from './blocking';
import { BASE_MANA_INTERVAL_TICKS, OVERFLOW_LIFE_COST } from './combat-state';
import type { ActiveEnemy, CombatState, TickEvent } from './combat-state';
import { applyDamage, hitOn, type DamageDraft } from './damage';
import type { EnemyAbilityOverrides } from './enemies';
import { applyEnemyAttacks, moveEnemies, spawnAt } from './enemy-advance';
import { applyEnemyHeals } from './enemy-heal';
import { enemyPosition, goalFor } from './enemy-position';
import { isEnemyFlying } from './enemy-status';
import { applyActions, type PendingBlast, type PlayerAction } from './player-actions';
import { runDraw, runReactors, decayEmbers } from './tick-supply';
import { applyTraps, type EnemyStatusDraft } from './trap-trigger';
import { applyUnitShots } from './unit-shots';

/** 全ウェーブの敵が出尽くし、盤面に生きた敵がいないか */
const isCleared = (state: CombatState, tick: number): boolean => {
  const lastSpawnTick = state.waves.reduce((max, wave) => {
    const waveMax = wave.entries.reduce(
      (m, e) => Math.max(m, wave.startTick + Math.max(0, e.count - 1) * e.spawnIntervalTicks),
      wave.startTick
    );
    return Math.max(max, waveMax);
  }, 0);
  // 境界は <=（< だと最後の敵が出る前に勝利判定が出てしまう）
  if (tick <= lastSpawnTick) return false;
  return state.enemies.every((e) => !e.alive);
};

/**
 * 業火・燠火の即時ダメージ（地上敵のみ）
 *
 * 罠・射撃の後に反映する（tick 順序どおり）。プレイヤー操作段階で予約した
 * blasts をここでまとめて下書きに反映する。罠・射撃と共有する下書きのため、
 * この関数もそれを直接書き換える。
 */
const applyBlasts = (
  blasts: readonly PendingBlast[],
  moved: readonly ActiveEnemy[],
  draft: DamageDraft,
  ctx: { map: StageMap; tick: number }
): void => {
  blasts.forEach((blast) => {
    moved.forEach((enemy) => {
      if (!enemy.alive || isEnemyFlying(enemy, ctx.tick)) return;
      const pos = enemyPosition(ctx.map, enemy);
      if (Math.hypot(pos.x - blast.pos.x, pos.y - blast.pos.y) > blast.radius) return;
      applyDamage(draft, hitOn(enemy, blast.damage, { kind: 'ember', index: blast.emberIndex }, draft.abilityOverrides));
    });
  });
};

/**
 * ダメージ・状態変更を反映し、撃破を確定する
 *
 * 罠・射撃・業火の3段階すべてが hpById / statusById に書き終わった後、
 * 最後にまとめて敵の hp・状態・生死を確定する。ここで初めて hp <= 0 の敵が
 * alive: false になる。状態（地上化・足止め）は statusById に値がある敵にのみ
 * 上書きし、ない場合は既存の状態を保つ。
 */
const resolveDamage = (
  moved: readonly ActiveEnemy[],
  draft: DamageDraft,
  statusById: ReadonlyMap<number, EnemyStatusDraft>
): ActiveEnemy[] =>
  moved.map((enemy) => {
    if (!enemy.alive) return enemy;
    const status = statusById.get(enemy.id);
    const withStatus =
      status === undefined
        ? enemy
        : { ...enemy, groundedUntilTick: status.groundedUntilTick ?? enemy.groundedUntilTick };
    const hp = draft.hpById.get(enemy.id) ?? withStatus.hp;
    if (hp > 0) return { ...withStatus, hp };
    const source = draft.sourceById.get(enemy.id);
    // 撃破源が無い hp<=0 は論理的に起こり得ない（削った者がいなければ 0 にならない）。
    // 万一起きた場合に defeat を握り潰すと集計が静かに壊れるため、契約違反として落とす。
    if (!source) {
      throw new Error(`撃破源が記録されていません: enemyId=${enemy.id}`);
    }
    draft.events.push({ kind: 'defeat', enemyId: enemy.id, source });
    return { ...withStatus, hp: 0, alive: false };
  });

/**
 * 漏れ（砦到達）の確定とライフ減算
 *
 * ダメージ確定の最後、勝敗判定の直前に行う。撃破と漏れは両立しない
 * （resolveDamage で alive: false になった敵はここでは弾かれる）。
 */
const resolveLeaks = (
  damaged: readonly ActiveEnemy[],
  map: StageMap,
  life: number,
  events: TickEvent[]
): { settled: ActiveEnemy[]; life: number } => {
  let nextLife = life;
  const settled = damaged.map((enemy) => {
    if (!enemy.alive || enemy.progress < goalFor(map, enemy)) return enemy;
    nextLife -= 1;
    events.push({ kind: 'leak', enemyId: enemy.id });
    return { ...enemy, alive: false, leaked: true };
  });
  return { settled, life: nextLife };
};

/**
 * `stepTick` の任意の設定（反復7 段階4・設計書 2026-12-06 §5.1 の2）
 *
 * 製品（presentation）は渡さない。較正の反実仮想（`C3`）だけが使う口である。
 * 敵の能力を差し替える方法として、製品の敵の表を書き換える関数（グローバルな状態）を
 * domain に置かず、引数で渡す: stepTick の純粋性（同じ入力→同じ出力）を保ち、
 * 差し替えたランと製品のランを同じプロセスで並べて回せるようにするため。
 */
export interface StepTickOptions {
  /** 敵の能力（装甲・回復）の差し替え。省略は製品の定義 */
  enemyAbilities?: EnemyAbilityOverrides;
}

export const stepTick = (
  state: CombatState,
  actions: readonly PlayerAction[],
  map: StageMap,
  options: StepTickOptions = {}
): CombatState => {
  if (state.outcome !== 'playing') return state;

  const tick = state.tick + 1;

  // --- プレイヤー操作 ---
  const afterActions = applyActions(state, actions, map, tick);
  const { events } = afterActions;

  // --- マナ生成 ---
  const { reactors, mana: manaAfterReactors } = runReactors(afterActions.reactors, afterActions.mana, events);
  // 城の基本収入（反復8）。魔力炉の産出とは別に、一定間隔でマナを1生む
  const baseIncome = tick > 0 && tick % BASE_MANA_INTERVAL_TICKS === 0;
  if (baseIncome) events.push({ kind: 'mana', amount: 1 });
  const mana = manaAfterReactors + (baseIncome ? 1 : 0);

  // --- 燠火のクールダウン消化 ---
  const embers = decayEmbers(afterActions.embers, afterActions.freshEmberIndices);

  // --- ドロー ---
  const { deck, ticksToDraw } = runDraw(afterActions.deck, state.ticksToDraw, events);

  // --- 出現 ---
  const nextId = state.enemies.reduce((max, e) => Math.max(max, e.id + 1), 0);
  const spawned = spawnAt(state, tick, nextId);

  // --- 移動（時泥の効果中は敵の足が遅くなる。プレイヤー操作の後に行うため、
  //     この tick に置いた守り手が即座にブロックへ効く） ---
  const moved = moveEnemies(
    state.enemies,
    spawned,
    { tick, slowUntilTick: afterActions.slowUntilTick, slowMultiplier: afterActions.slowMultiplier },
    map,
    afterActions.units
  );

  // --- 敵の攻撃（移動確定後・罠より前。移動後の座標でブロック関係が決まるため） ---
  const blockCtx: BlockContext = { units: afterActions.units, map, tick };
  const survivingUnits = applyEnemyAttacks(blockCtx, moved, events);

  // --- 罠 → 射撃 → 業火・燠火の順で hpById に下書きし、最後にまとめて反映する ---
  // 敵へのダメージはすべて applyDamage を通す（装甲と撃破源の帰属を1箇所で守る。反復7 段階2）
  const hpById = new Map<number, number>();
  moved.forEach((e) => hpById.set(e.id, e.hp));
  // 敵の回復は種まきの直後・罠より前（反復7 段階2・設計書 §4.2 (2)）。
  // 削られる前の HP に足すので、tick 内の蘇生経路が構造的に無い
  const abilityOverrides = options.enemyAbilities;
  applyEnemyHeals({ moved, hpById, map, tick, events, abilityOverrides });
  const draft: DamageDraft = { hpById, sourceById: new Map(), events, abilityOverrides };
  const statusById = new Map<number, EnemyStatusDraft>();
  const traps = applyTraps(afterActions.traps, moved, draft, { statusById, tick, map });
  const units = applyUnitShots({ state, units: survivingUnits, moved }, draft, { map, tick });
  applyBlasts(afterActions.blasts, moved, draft, { map, tick });

  // --- ダメージ・状態反映 → 漏れ ---
  const damaged = resolveDamage(moved, draft, statusById);
  const { settled, life } = resolveLeaks(damaged, map, state.life, events);

  // --- 溢れの対価（反復5・設計書 §5）---
  // ドローと徴発の両方が overflow イベントを積むため、ここで一括して数える。
  // 漏れ（resolveLeaks）と同じライフを引くが、イベントの種類で内訳を区別できる
  const overflowCount = events.filter((e) => e.kind === 'overflow').length;
  const lifeAfterOverflow = life - overflowCount * OVERFLOW_LIFE_COST;

  const next: CombatState = {
    ...state,
    tick,
    life: lifeAfterOverflow,
    mana,
    deck,
    reactors,
    units,
    traps,
    embers,
    ticksToDraw,
    enemies: settled,
    placeCooldown: afterActions.placeCooldown,
    slowUntilTick: afterActions.slowUntilTick,
    slowMultiplier: afterActions.slowMultiplier,
    events,
    outcome: 'playing',
    levyOptions: afterActions.levyOptions,
  };

  if (lifeAfterOverflow <= 0) return { ...next, life: 0, outcome: 'lost' };
  if (isCleared(next, tick)) return { ...next, outcome: 'won' };
  return next;
};
