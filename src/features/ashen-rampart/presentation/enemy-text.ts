/**
 * 灰燼の城壁 - 敵の能力の短い表記（反復7 画面の寸法で EnemyLegend.tsx から移した）
 *
 * このステージの敵の一覧（StageEnemyList）と敵の能力表示（InspectPanel）が同じ表記を使う。
 */
import type { EnemySpec } from '../domain/combat/enemies';
import { toSeconds } from './card-text';

/**
 * 敵の能力を一覧の短い表記にする（反復7 段階2）
 *
 * 「射程 」で始めない（既存のテストが「射程 」の数で射程持ちを数えている）。
 */
export const abilityTextsOf = (spec: EnemySpec): string[] => [
  ...(spec.armor ? [`装甲${spec.armor}`] : []),
  ...(spec.heal
    ? [`回復${spec.heal.amount}（${toSeconds(spec.heal.intervalTicks)}秒ごと・周囲${spec.heal.radius}）`]
    : []),
];
