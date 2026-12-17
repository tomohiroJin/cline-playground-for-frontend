/**
 * 灰燼の城壁 - 難度の土台（反復7 段階3・親設計書 §5.1 / 設計書 §6）
 *
 * 台本とマップから計算する3つの量。層ごとに単調に増えることを
 * stage-difficulty.test.ts で固定する。総HP は既存の `totalEnemyHp`（waves.ts）を使う。
 *
 * 難度が実際に上がるかはこの値では分からない（段階4 で測る）。ここが保証するのは
 * 「層を上がるほど、台本が投げてくる量は減らない」ことだけである。
 */
import type { StageMap } from '../board/stage-map';
import { getEnemySpec } from '../combat/enemies';
import type { WaveDefinition } from '../combat/waves';

/**
 * 時間圧の窓 W（tick）。設計書 §6 で固定した値で、以後動かさない
 *
 * 1波の出現（群れ10 体で 10 tick・盾衛2 体で 20 tick）を丸ごと含み、
 * 別の波（間隔 160〜200 tick）とは重ならない長さ。
 */
export const TIME_PRESSURE_WINDOW_TICKS = 100;

interface Spawn {
  tick: number;
  hp: number;
}

/** 台本を「1体ずつの出現 tick と HP」に展開する */
const spawnsOf = (waves: readonly WaveDefinition[]): Spawn[] =>
  waves.flatMap((wave) =>
    wave.entries.flatMap((entry) => {
      const hp = getEnemySpec(entry.enemyId).hp;
      return Array.from({ length: entry.count }, (_, i) => ({
        tick: wave.startTick + i * entry.spawnIntervalTicks,
        hp,
      }));
    })
  );

/**
 * 時間圧: 出現 tick が `[s, s+W)` に入る敵の HP の合計の、`s` を出現 tick のどれかに
 * 取ったときの最大値。窓の右端 `s+W` ちょうどに出る敵は含めない
 */
export const timePressureOf = (
  waves: readonly WaveDefinition[],
  windowTicks: number = TIME_PRESSURE_WINDOW_TICKS
): number => {
  const spawns = spawnsOf(waves);
  return spawns.reduce((best, { tick: start }) => {
    const inWindow = spawns
      .filter((s) => s.tick >= start && s.tick < start + windowTicks)
      .reduce((sum, s) => sum + s.hp, 0);
    return Math.max(best, inWindow);
  }, 0);
};

/** レーン数: 同時に見なければならない道の本数 */
export const laneCountOf = (map: StageMap): number => map.lanes.length;

/** 前半の窓（tick）。`startTick` がこれ未満の波を「前半」とする（反復8 設計書 §4.3） */
export const EARLY_WINDOW_TICKS = 200;

const waveHpOf = (wave: WaveDefinition): number =>
  wave.entries.reduce((sum, entry) => sum + getEnemySpec(entry.enemyId).hp * entry.count, 0);

const shareOf = (part: number, waves: readonly WaveDefinition[]): number => {
  const total = waves.reduce((sum, wave) => sum + waveHpOf(wave), 0);
  return total === 0 ? 0 : part / total;
};

/** 前半割合: `startTick < EARLY_WINDOW_TICKS` の波の HP ÷ 総HP（総HP 0 なら 0） */
export const earlyHpShareOf = (waves: readonly WaveDefinition[]): number =>
  shareOf(
    waves.filter((w) => w.startTick < EARLY_WINDOW_TICKS).reduce((sum, w) => sum + waveHpOf(w), 0),
    waves
  );

/** 最後の波割合: 最後の波の HP ÷ 総HP（総HP 0 なら 0） */
export const lastWaveHpShareOf = (waves: readonly WaveDefinition[]): number =>
  waves.length === 0 ? 0 : shareOf(waveHpOf(waves[waves.length - 1]), waves);
