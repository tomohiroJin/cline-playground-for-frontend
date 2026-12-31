/**
 * 攻撃の結果を反映するユースケース
 *
 * 通常の攻撃と職業技の両方が使う。気力・コンボ・ドロップ・撃破数・レベルアップをまとめて進める。
 */
import { GAME_BALANCE } from '../../domain/config/game-balance';
import { processEnemyDeath } from '../../domain/entities/enemy';
import { healOnKill, incrementKillCount } from '../../domain/entities/player';
import { IdGenerator } from '../../domain/ports/id-generator';
import { RandomProvider } from '../../domain/ports/random-provider';
import { ComboState, getComboMultiplier, registerKill } from '../../domain/services/combo-service';
import { shouldLevelUp } from '../../domain/services/progression-service';
import { addSkillGauge } from '../../domain/services/skill-service';
import { Enemy, EnemyType } from '../../domain/types/enemy';
import { Item } from '../../domain/types/items';
import { Player } from '../../domain/types/player';

export interface AttackOutcomeInput {
  /** 攻撃した後のプレイヤー */
  player: Player;
  /** 攻撃の前と後の敵 */
  before: readonly Enemy[];
  after: readonly Enemy[];
  items: Item[];
  combo: ComboState;
  pendingLevelPoints: number;
  maxLevel: number;
  now: number;
  random: RandomProvider;
  idGenerator: IdGenerator;
  /** 気力がたまる攻撃か（技ではたまらない） */
  fillsGauge: boolean;
}

export interface AttackOutcome {
  player: Player;
  enemies: Enemy[];
  items: Item[];
  combo: ComboState;
  pendingLevelPoints: number;
  /** 当てた敵と、与えたダメージ */
  hits: { enemy: Enemy; damage: number }[];
  /** 倒した敵と、その時点のコンボの演出倍率 */
  killed: { enemy: Enemy; comboMultiplier: number }[];
  /** 新しく届いたレベル */
  levelUps: number[];
}

const isNewlyKilled = (enemy: Enemy): boolean => enemy.hp <= 0 && !enemy.isDying;

const findHits = (before: readonly Enemy[], after: readonly Enemy[]): AttackOutcome['hits'] => {
  const previousHp = new Map(before.map(({ id, hp }) => [id, hp]));
  return after.flatMap(enemy => {
    const damage = (previousHp.get(enemy.id) ?? enemy.hp) - enemy.hp;
    return damage > 0 ? [{ enemy, damage }] : [];
  });
};

/** 撃破数を数え、届いたレベルを返す */
const countKills = (player: Player, killed: readonly Enemy[], pendingLevelPoints: number, maxLevel: number) => {
  const levelUps: number[] = [];
  let counted = player;
  for (const { type } of killed) {
    const isStageBoss = type === EnemyType.BOSS || type === EnemyType.MEGA_BOSS;
    counted = healOnKill(incrementKillCount(counted, isStageBoss).player);
    const level = counted.level + pendingLevelPoints + levelUps.length;
    if (level < maxLevel && shouldLevelUp(level, counted.killCount)) levelUps.push(level + 1);
  }
  return { player: counted, levelUps };
};

export const resolveAttackOutcome = ({
  player, before, after, items, combo, pendingLevelPoints, maxLevel, now, random, idGenerator, fillsGauge,
}: AttackOutcomeInput): AttackOutcome => {
  const hits = findHits(before, after);
  const newlyKilled = after.filter(isNewlyKilled);

  let nextCombo = combo;
  const killed = newlyKilled.map(enemy => {
    nextCombo = registerKill(nextCombo, now);
    return { enemy, comboMultiplier: getComboMultiplier(nextCombo) };
  });
  const drops = newlyKilled.flatMap(enemy =>
    processEnemyDeath(enemy, idGenerator, random.random(), random.random(), nextCombo.count).droppedItem ?? []
  );

  const { gaugePerHit, gaugePerKill } = GAME_BALANCE.skill;
  const gauge = fillsGauge ? hits.length * gaugePerHit + killed.length * gaugePerKill : 0;
  const counted = countKills(addSkillGauge(player, gauge), newlyKilled, pendingLevelPoints, maxLevel);

  return {
    player: counted.player,
    // すぐには消さず、倒れる演出のために残す
    enemies: after.map(enemy => (isNewlyKilled(enemy) ? { ...enemy, isDying: true, deathStartTime: now } : enemy)),
    items: drops.length > 0 ? [...items, ...drops] : items,
    combo: nextCombo,
    pendingLevelPoints: pendingLevelPoints + counted.levelUps.length,
    hits,
    killed,
    levelUps: counted.levelUps,
  };
};
