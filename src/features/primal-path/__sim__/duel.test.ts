/**
 * ビルドと敵の個性の相性（勝率）。種は固定なので毎回同じ結果になる
 *
 * 同じ能力値の敵に個性だけを付け替え、系統を絞ったビルドで1戦ずつ戦わせる。
 */
import type { EnemyTrait } from '../domain/types/units';
import type { SynergyTag } from '../domain/types/evolution';
import type { RunState } from '../domain/types/game-state';
import { EVOS } from '../domain/constants/evolution';
import { applyEvo } from '../domain/evolution/evolution-service';
import { applySynergyState } from '../domain/evolution/synergy-service';
import { tick } from '../domain/battle/tick-phases';
import { createSeededRandom } from '../../../tests/seeded-random';
import { makeRun } from '../__tests__/test-helpers';

const DUELS = 200;
/** ビルドの進化の枚数 */
const CARDS = 7;

/** 指定タグの進化だけを重ねたビルド */
function buildOf(tag: SynergyTag, rng: () => number): RunState {
  const pool = EVOS.filter(e => e.tags?.includes(tag) && !e.e.revA && !e.e.half);
  let run = makeRun({ hp: 130, mhp: 130, atk: 14, def: 4 });
  for (let i = 0; i < CARDS; i++) run = applyEvo(run, pool[Math.floor(rng() * pool.length)], rng).nextRun;
  return applySynergyState({ ...run, hp: run.mhp });
}

/** 個性つきの敵（体力と攻撃は±30%の幅でばらつく）への勝率 */
function winRate(tag: SynergyTag, trait?: EnemyTrait): number {
  let wins = 0;
  for (let i = 0; i < DUELS; i++) {
    // 個性だけを変えて比べるので、同じ番号の戦いは同じ種で始める
    const rng = createSeededRandom(259 + i);
    const run = buildOf(tag, rng);
    const vary = 0.7 + rng() * 0.6;
    const hp = Math.floor(560 * vary);
    let r: RunState = { ...run, en: { n: '的', hp, mhp: hp, atk: Math.floor(40 * vary), def: 4, bone: 1, trait } };
    while (r.hp > 0 && (r.en?.hp ?? 0) > 0) r = tick(r, false, rng).nextRun;
    if (r.hp > 0) wins++;
  }
  return wins / DUELS;
}

describe('ビルドと敵の相性', () => {
  it('火のビルドは耐火の敵が苦手で、火傷を使わない部族のビルドは影響を受けない', () => {
    expect(winRate('fire') - winRate('fire', 'fireproof')).toBeGreaterThanOrEqual(0.1);
    expect(winRate('tribe', 'fireproof')).toBe(winRate('tribe'));
  });

  it('盾のビルドは連撃の敵が得意で、守りの薄い狩りのビルドは苦手', () => {
    expect(winRate('shield', 'flurry') - winRate('shield')).toBeGreaterThanOrEqual(0.1);
    expect(winRate('hunt', 'flurry')).toBeLessThan(winRate('hunt'));
  });
});
