/**
 * 灰燼の城壁 - 倒した敵の数（結果画面の振り返り。Issue #219 候補4）
 *
 * **状態から数える。tick ごとのイベント（`defeat`）を足し込まない。**
 * 倒した敵は `alive: false` になるだけで `enemies` から消えない（step-tick の resolveDamage）。
 * 砦に届いた敵は `leaked: true` で区別できる（resolveLeaks）。
 *
 * イベントを画面側の effect で足し込むと、複数の tick が1回の描画にまとまったとき
 * （処理が重くて描画が遅れたとき）に、途中の tick のイベントが丸ごと落ちる。
 * 通し遊びの E2E（e2e/ashen-rampart/swift-playthrough.spec.ts）で、3ステージ 88 体のうち
 * 13 体が落ちるのを実測した（2026-12-24）。状態から数えれば、何 tick まとめて進んでも同じ値になる。
 */
import type { CombatState } from './combat-state';

export const countDefeatedEnemies = (state: Pick<CombatState, 'enemies'>): number =>
  state.enemies.filter((enemy) => !enemy.alive && !enemy.leaked).length;
