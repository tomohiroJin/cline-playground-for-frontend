/**
 * 灰燼の城壁 - 次ウェーブ予告の文字列組み立て（純粋関数）
 *
 * `WavePreviewLine`（表示・RunStatusBar.tsx）と `useAshenRampartGame`（ログ記録）の両方が
 * 同じ予告文字列を必要とするため、ここに切り出して重複を避ける。
 *
 * **レーンを出す。** 判定項目1が「2レーンへの配置数の配分」（設計書 §9.1）である以上、
 * 種類と数だけの予告では敵が湧いてから反応するしかなく、事前にどちらを厚くするかを
 * 決められない。表示名はマップの `laneNames`（段階3。隘路は「西」、城下は「北・中・南」）から引く。
 */
import type { CombatState } from '../domain/combat/combat-state';
import type { WaveEntry } from '../domain/combat/waves';
import { getEnemySpec } from '../domain/combat/enemies';

/** レーン index → 表示名。名前の無い番号（マップと台本の食い違い）は「レーンn」で出す */
export const laneLabelOf = (laneNames: readonly string[], laneIndex: number): string =>
  laneNames[laneIndex] ?? `レーン${laneIndex + 1}`;

/**
 * ウェーブのエントリをレーンごとにまとめ、レーン番号順の文字列群にする
 *
 * 1ウェーブに同じレーンのエントリが複数あることがある（例: 北へ重装と雑兵を
 * 同時に投入するウェーブ4）ため、素直に entries を map するだけでは
 * 同じレーンの表記が2箇所に分かれてしまう。レーンごとに1つへ合流させる。
 */
const groupEntriesByLane = (entries: readonly WaveEntry[], laneNames: readonly string[]): string[] => {
  const namesByLane = new Map<number, string[]>();
  entries.forEach((entry) => {
    const names = namesByLane.get(entry.laneIndex) ?? [];
    names.push(`${getEnemySpec(entry.enemyId).name}${entry.count}`);
    namesByLane.set(entry.laneIndex, names);
  });
  return [...namesByLane.entries()]
    .sort(([a], [b]) => a - b)
    .map(([laneIndex, names]) => `${laneLabelOf(laneNames, laneIndex)} ${names.join(' ')}`);
};

/** 次ウェーブの予告文字列（最終ウェーブ後は固定文言） */
export const nextWavePreview = (
  state: Pick<CombatState, 'waves' | 'tick'>,
  laneNames: readonly string[]
): string => {
  const nextWave = state.waves.find((w) => w.startTick > state.tick);
  if (!nextWave) return 'これが最後の波';
  return groupEntriesByLane(nextWave.entries, laneNames).join(' / ');
};

/** 最初の波を道ごとに分けた短い文言（「北 俊足4」）。最初の波が来ない道は名前だけ */
export const firstWaveByLane = (
  waves: CombatState['waves'],
  laneNames: readonly string[]
): string[] =>
  laneNames.map((name, laneIndex) => {
    const entries = waves[0]?.entries.filter((entry) => entry.laneIndex === laneIndex) ?? [];
    return [name, ...entries.map((entry) => `${getEnemySpec(entry.enemyId).name}${entry.count}`)].join(' ');
  });
