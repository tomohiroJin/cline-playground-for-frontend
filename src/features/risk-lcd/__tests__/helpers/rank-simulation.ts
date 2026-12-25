/**
 * クリア時のランクの散らばりを測るための、簡単な自動プレイ
 *
 * 実物のルール（障害の配置・判定・ボーナス・パーク）をそのまま使い、
 * 人の代わりに「反応の速さ」と「高い倍率を狙う度合い」を変えた遊び手に遊ばせる。
 * 人の実力の分布を写したものではない。
 */
import { PERKS, ROWS, STACKABLE_PERKS } from '../../domain/game-config';
import { calcCycleTiming } from '../../domain/cycle-helpers';
import { rollStageModifier } from '../../domain/daily-rng';
import { judgeCycle } from '../../domain/judgment';
import { placeObstacles } from '../../domain/obstacle';
import { applyDodgeStateUpdate, applyHitStateUpdate, refillStageShields } from '../../domain/resolve-helpers';
import type { RngApi } from '../../domain/rng';
import { calcEffBf, computeRank, computeStageBonus } from '../../domain/scoring';
import { SeededRand } from '../../domain/seeded-random';
import { createStageConfig, isStageCleared } from '../../domain/stage-progress';
import type { GameState, LaneIndex, PerkDef, RuntimeStageConfig } from '../../domain/types';
import { createGameState } from '../../presentation/hooks/phases/create-game-state';
import { RESOLVE_DELAY_OFFSET } from '../../presentation/ui-config';

export interface SimulatedPlayer {
  /** 予告が見えてから動き出すまでの平均時間(ms) */
  reactionMs: number;
  /** 安全なレーンのうち、最も高い倍率を選ぶ割合（0〜1）。残りは近いレーンを選ぶ */
  greed: number;
}

export interface SimulatedRun {
  cleared: boolean;
  score: number;
  rank: string;
}

type StoreApi = Parameters<typeof createGameState>[1];

/** このサイクルで、判定までに移れたレーン */
function chooseLane(g: GameState, cfg: RuntimeStageConfig, obstacles: number[], player: SimulatedPlayer, rng: RngApi): LaneIndex {
  const { step } = calcCycleTiming({ cfg, wm: g.st.wm, speedMod: g.speedMod, slowMod: g.slowMod, cycle: g.cycle });
  const lanes: LaneIndex[] = [0, 1, 2];
  const safe = lanes.filter(l => !obstacles.includes(l) || g.st.sf.includes(l));
  const byGain = (l: LaneIndex) => (g.st.sf.includes(l) ? 0 : g.st.mu[l]);
  const near = (l: LaneIndex) => Math.abs(l - g.lane);
  const target = [...safe].sort(rng.chance(player.greed)
    ? (a, b) => byGain(b) - byGain(a) || near(a) - near(b)
    : (a, b) => near(a) - near(b) || byGain(b) - byGain(a))[0];

  // 動く理由になった障害の予告が見えてから、判定までに動ききれるか
  const seenAt = Math.min(...obstacles.map(l => calcEffBf(g.curBf0, l, g.bfAdj, g.bfAdjLane, g.bfAdjExtra, cfg._fogShift ?? 0)));
  const ownSeenAt = obstacles.includes(g.lane)
    ? calcEffBf(g.curBf0, g.lane, g.bfAdj, g.bfAdjLane, g.bfAdjExtra, cfg._fogShift ?? 0)
    : seenAt;
  const available = (ROWS + RESOLVE_DELAY_OFFSET - ownSeenAt) * step;
  const reaction = player.reactionMs * (0.7 + rng.random() * 0.6);
  return near(target) === 0 || available >= reaction + (near(target) - 1) * g.moveCd ? target : g.lane;
}

/** 本編を最後まで（または倒れるまで）遊ばせる */
export function simulateRun(params: {
  seed: number;
  loadout: string[];
  unlocks: string[];
  player: SimulatedPlayer;
}): SimulatedRun {
  const rng = new SeededRand(params.seed);
  const store = { hasUnlock: (id: string) => params.unlocks.includes(id) } as unknown as StoreApi;
  const g = createGameState(params.loadout, store);
  if (g.st.autoBlock) g.st.sf.push(rng.pick([0, 2]));

  for (; ; g.stage++) {
    g.maxCombo = 0;
    g.nearMiss = 0;
    g.comboCount = 0;
    g.frozen = 0;
    g.cycle = 0;
    refillStageShields(g);
    g.curBf0 = rng.shuffle(g.st.bfSet);
    const cfg = createStageConfig({
      stageIndex: g.stage,
      lastStage: g.maxStg,
      modifier: rollStageModifier(g.stage, rng) ?? undefined,
    });

    while (!isStageCleared(g.cycle, cfg)) {
      g.cycle++;
      const obstacles = placeObstacles({ rng, stageConfig: cfg, stage: g.stage });
      g.lane = chooseLane(g, cfg, obstacles, params.player, rng);
      const judgment = judgeCycle({
        playerLane: g.lane,
        obstacles,
        shields: g.shields,
        shelterLanes: g.st.sf,
        restrictedLanes: g.st.rs,
        laneMultiplier: g.st.mu[g.lane],
        topMultiplier: Math.max(...g.st.mu),
        comboCount: g.comboCount,
        comboBonus: g.comboBonus,
        scoreMult: g.scoreMult,
        stageScoreMod: cfg._scoreMod || 1,
        baseBonus: g.baseBonus,
        frozen: g.frozen,
        revive: g.revive,
        maxCombo: g.maxCombo,
      });
      if (judgment.hit) applyHitStateUpdate(g, judgment);
      else applyDodgeStateUpdate(g, judgment, obstacles);
      if (!g.alive) return { cleared: false, score: g.score, rank: computeRank(g.score, false, g.stage).g };
    }
    g.score += computeStageBonus(g.stage, g.st.cb, g.scoreMult, g.maxCombo, g.nearMiss);
    if (g.stage === g.maxStg) return { cleared: true, score: g.score, rank: computeRank(g.score, true, g.stage).g };

    const pool = PERKS.filter(p => STACKABLE_PERKS.has(p.id) || !g.perks.includes(p));
    const shuffled = rng.shuffle(pool);
    const choices: PerkDef[] = [
      ...shuffled.filter(p => p.tp === 'buff').slice(0, 2),
      ...shuffled.filter(p => p.tp === 'risk').slice(0, 1),
    ];
    const perk = rng.pick(choices);
    perk.fn(g, rng);
    g.perks.push(perk);
  }
}
