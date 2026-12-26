/**
 * 原始進化録 - PRIMAL PATH - 進行アクション Reducer
 */
import type { GameState } from '../../../domain/types/game-state';
import type { ProgressionAction } from '../actions';
import { startRunState } from '../../../domain/progression/run-service';
import { startFinalBoss } from '../../../domain/battle/boss-service';
import { applyBiomeSelection } from '../../../domain/progression/biome-service';
import { withLineup } from '../../../domain/battle/enemy-traits';
import { applyChallenge } from '../../../domain/challenge/challenge-service';
import { applyKeystone } from '../../../domain/keystone/keystone-service';
import { CHALLENGES } from '../../../domain/constants/achievement';
import {
  transitionAfterBiome,
  transitionToEvoPicks,
  setupInitialRun,
  continueAfterBiome,
} from '../reducer-helpers';

export function progressionReducer(state: GameState, action: ProgressionAction): GameState {
  switch (action.type) {
    case 'START_RUN': {
      const save = { ...state.save, runs: state.save.runs + 1 };
      // 選んだ周回はこのランだけに使う。保存すると、低い周回で遊んだあと元の周回に戻れなくなる
      const start = { ...save, loopCount: action.loopOverride };
      const run = { ...startRunState(action.di, start, Math.random, action.totemId), startedAt: Date.now() };
      return { ...setupInitialRun(state, run, save), pendingStart: null };
    }

    case 'GO_TOTEM':
      return {
        ...state, phase: 'totem',
        pendingStart: { di: action.di, loopOverride: action.loopOverride, challengeId: action.challengeId },
      };

    case 'GO_DIFF':
      return { ...state, phase: 'diff' };

    case 'GO_HOW':
      return { ...state, phase: 'how' };

    case 'GO_TREE':
      return { ...state, phase: 'tree' };

    case 'PREPARE_BIOME_SELECT': {
      if (!state.run) return state;
      return { ...state, phase: 'biome' };
    }

    case 'PICK_BIOME': {
      // 演出の待ち時間のあいだに時間切れになると、終了後に届く
      if (!state.run || state.phase === 'over') return state;
      const next = withLineup(applyBiomeSelection(state.run, action.biome), Math.random);
      return transitionToEvoPicks(state, next);
    }

    case 'GO_FINAL_BOSS': {
      if (!state.run) return state;
      // fe 未設定でも最高 civ レベルでフォールバック（resolveFinalBossKey が処理）
      const { nextRun } = startFinalBoss(state.run);
      return { ...state, run: nextRun, phase: 'battle', finalMode: true };
    }

    case 'BIOME_CLEARED': {
      if (!state.run) return state;
      return transitionAfterBiome(state, state.run);
    }

    case 'SELECT_KEYSTONE': {
      if (!state.run) return state;
      const run = applyKeystone(state.run, action.id);
      return continueAfterBiome({ ...state, keystonePicks: [] }, run);
    }

    case 'SET_PHASE':
      return { ...state, phase: action.phase };

    case 'START_CHALLENGE': {
      const ch = CHALLENGES.find(c => c.id === action.challengeId);
      if (!ch) return state;
      const save = { ...state.save, runs: state.save.runs + 1 };
      let run = startRunState(action.di, save, Math.random, action.totemId);
      run = applyChallenge(run, ch);
      const startedAt = Date.now();
      run = { ...run, challengeId: ch.id, startedAt };
      // タイマー付きチャレンジの場合、制限時間の起点も記録
      if (run.timeLimit) {
        run = { ...run, timerStart: startedAt };
      }
      return { ...setupInitialRun(state, run, save, { newAchievements: [], pendingStart: null }) };
    }

    default:
      return state;
  }
}
