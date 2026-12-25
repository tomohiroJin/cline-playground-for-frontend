/**
 * 原始進化録 - PRIMAL PATH - Reducer 共通ヘルパー
 *
 * 複数の sub-reducer で共有されるユーティリティ関数。
 */
import type { GameState, RunState } from '../../domain/types/game-state';
import type { SaveData } from '../../domain/types/save';
import type { RunStats, AggregateStats } from '../../domain/types/stats';
import type { AchievementState } from '../../domain/types/achievement';
import { pickBiomeAuto, applyAutoLastBiome, applyFirstBiome } from '../../domain/progression/biome-service';
import { withLineup } from '../../domain/battle/enemy-traits';
import { rollE } from '../../domain/evolution/evolution-service';
import { calcSynergies } from '../../domain/evolution/synergy-service';
import { checkAchievement } from '../../domain/achievement/achievement-service';
import {
  shouldOfferKeystone,
  rollKeystones,
  rollDraftKeystone,
} from '../../domain/keystone/keystone-service';
import { ACHIEVEMENTS } from '../../domain/constants/achievement';

/** 100%復活時のコスト倍率 */
export const FULL_REVIVE_COST_MULTIPLIER = 1.8;

/** バイオーム踏破後の状態を決定する（節目キーストーン提示を挟む） */
export function transitionAfterBiome(state: GameState, run: RunState): GameState {
  // bc >= 3 は prefinal/endless_checkpoint へ直行（節目スキップ）
  if (run.bc < 3 && shouldOfferKeystone(run)) {
    const keystonePicks = rollKeystones(run, Math.random);
    if (keystonePicks.length > 0) {
      return { ...state, run, phase: 'keystone', keystonePicks };
    }
  }
  return continueAfterBiome(state, run);
}

/** キーストーン提示後の遷移先（最終ボス準備/バイオーム選択/進化）を決定する */
export function continueAfterBiome(state: GameState, run: RunState): GameState {
  if (run.bc >= 3) {
    // エンドレスモード: チェックポイント画面で続行/終了を選択させる
    if (run.isEndless) {
      return { ...state, run, phase: 'endless_checkpoint' };
    }
    return { ...state, run, phase: 'prefinal' };
  }
  const pick = pickBiomeAuto(run);
  if (pick.needSelection) {
    return { ...state, run, phase: 'biome' };
  }
  const autoRun = withLineup(applyAutoLastBiome(run), Math.random);
  const evoPicks = rollE(autoRun, Math.random);
  return { ...state, run: autoRun, phase: 'evo', evoPicks, evoKeystone: rollDraftKeystone(autoRun, Math.random) };
}

/** 進化選択フェーズに遷移する（rollE + phase 設定） */
export function transitionToEvoPicks(state: GameState, run: RunState): GameState {
  const evoPicks = rollE(run, Math.random);
  return { ...state, run, phase: 'evo', evoPicks, evoKeystone: rollDraftKeystone(run, Math.random) };
}

/** ラン開始時の初期バイオーム選択と進化セットアップ */
export function setupInitialRun(state: GameState, run: RunState, save: SaveData, extraOverrides?: Partial<GameState>): GameState {
  const pick = pickBiomeAuto(run);
  const next = !pick.needSelection ? withLineup(applyFirstBiome(run), Math.random) : run;
  const evoPicks = rollE(next, Math.random);
  return {
    ...state, save, run: next, phase: 'evo', finalMode: false,
    evoPicks, evoKeystone: rollDraftKeystone(next, Math.random), pendingAwk: null, gameResult: null,
    ...extraOverrides,
  };
}

/** ランの結果から累計統計を更新する */
export function updateAggregate(prev: AggregateStats, rs: RunStats, run: RunState): AggregateStats {
  const next: AggregateStats = {
    ...prev,
    totalRuns: prev.totalRuns + 1,
    totalKills: prev.totalKills + rs.totalKills,
    totalBoneEarned: prev.totalBoneEarned + rs.boneEarned,
    totalEvents: prev.totalEvents + rs.eventCount,
    clearedDifficulties: [...prev.clearedDifficulties],
    achievedAwakenings: [...prev.achievedAwakenings],
    achievedSynergiesTier1: [...prev.achievedSynergiesTier1],
    achievedSynergiesTier2: [...prev.achievedSynergiesTier2],
    clearedChallenges: [...prev.clearedChallenges],
    treeCompletionRate: prev.treeCompletionRate,
    lastBossDamageTaken: run.bossDmgTaken ?? 0,
  };

  if (rs.result === 'victory') {
    next.totalClears = prev.totalClears + 1;
    if (!next.clearedDifficulties.includes(rs.difficulty)) {
      next.clearedDifficulties.push(rs.difficulty);
    }
    if (rs.challengeId && !next.clearedChallenges.includes(rs.challengeId)) {
      next.clearedChallenges.push(rs.challengeId);
    }
  } else {
    next.totalClears = prev.totalClears;
  }

  /* 覚醒記録の更新 */
  for (const aw of run.awoken) {
    if (!next.achievedAwakenings.includes(aw.id)) {
      next.achievedAwakenings.push(aw.id);
    }
  }

  /* シナジー記録の更新 */
  const synergies = calcSynergies(run.evs);
  for (const syn of synergies) {
    if (syn.tier >= 1 && !next.achievedSynergiesTier1.includes(syn.tag)) {
      next.achievedSynergiesTier1.push(syn.tag);
    }
    if (syn.tier >= 2 && !next.achievedSynergiesTier2.includes(syn.tag)) {
      next.achievedSynergiesTier2.push(syn.tag);
    }
  }

  return next;
}

/** 実績チェックを実行し、新規解除を返す */
export function checkAllAchievements(
  currentStates: AchievementState[],
  stats: RunStats,
  aggregate: AggregateStats,
): { nextStates: AchievementState[]; newIds: string[] } {
  const newIds: string[] = [];
  const nextStates = ACHIEVEMENTS.map(ach => {
    const existing = currentStates.find(s => s.id === ach.id);
    if (existing?.unlocked) return existing;

    const unlocked = checkAchievement(ach, aggregate, stats);
    if (unlocked) {
      newIds.push(ach.id);
      return { id: ach.id, unlocked: true, unlockedDate: new Date().toISOString() };
    }
    return existing ?? { id: ach.id, unlocked: false, unlockedDate: undefined };
  });

  return { nextStates, newIds };
}
