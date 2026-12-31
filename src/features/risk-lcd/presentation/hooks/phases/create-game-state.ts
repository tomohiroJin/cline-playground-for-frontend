import type { GameState, LaneIndex } from '../../../domain/types';
import { LANES } from '../../../domain/game-config';
import { SHELTER_USES_PER_STAGE } from '../../../domain/shelter';
import { mergeStyles } from '../../../domain/style-merge';
import { DAILY_LAST_STAGE, DAILY_LOADOUT } from '../../../domain/daily-rng';
import { DEFAULT_PRACTICE, type PracticeSetup } from '../../../domain/practice';
import type { useStore } from '../use-store';
import type { GameMode } from './use-running-phase';

type StoreApi = ReturnType<typeof useStore>;

/** ゲーム初期値の定数 */
const MOVE_CD_MIN = 40;
const MOVE_CD_BASE = 120;
const ORACLE_BF_ADJ = -2;
const DEFAULT_BF_ADJ_LANE = -1;
const SCORE_BASE_BONUS = 5;
const INITIAL_BF0: readonly number[] = [0, 4, 6];
const DEFAULT_MAX_STAGE = 4;
const UNLOCKED_MAX_STAGE = 5;
const INITIAL_LANE: LaneIndex = 1;

/** 最後のステージ（0-indexed）。裏ステージを解禁していれば1つ増える */
function lastStageIndex(hasUnlock: (id: string) => boolean): number {
  return hasUnlock('stage6') ? UNLOCKED_MAX_STAGE : DEFAULT_MAX_STAGE;
}

/**
 * ゲーム状態の初期オブジェクトを生成するファクトリ関数
 *
 * デイリーは全員が同じ条件になるよう、装備と UNLOCK の効果を使わない。
 */
export function createGameState(
  eq: string[],
  store: StoreApi,
  mode: GameMode = 'normal',
  practice: PracticeSetup = DEFAULT_PRACTICE,
): GameState {
  const loadout = mode === 'daily' ? [...DAILY_LOADOUT] : [...eq];
  const hasUnlock = (id: string) => mode !== 'daily' && store.hasUnlock(id);
  const base = mergeStyles(loadout);
  const sh = base.sh + (hasUnlock('start_shield') ? 1 : 0);
  const mx = mode === 'practice' ? practice.stage : mode === 'daily' ? DAILY_LAST_STAGE : lastStageIndex(hasUnlock);
  const state: GameState = {
    loadout,
    st: {
      mu: [...base.mu],
      sf: [],
      wm: base.wm,
      cm: base.cm,
      sh,
      sp: base.sp,
      db: base.db,
      cb: base.cb,
      bfSet: [...base.bfSet],
      autoBlock: base.autoBlock,
    },
    score: 0,
    stage: mode === 'practice' ? practice.stage : 0,
    cycle: 0,
    lane: INITIAL_LANE,
    alive: true,
    cleared: false,
    phase: 'idle',
    shields: sh,
    styleShields: base.sh,
    stageShields: base.sh,
    frozen: 0,
    moveOk: true,
    moveCd: Math.max(MOVE_CD_MIN, MOVE_CD_BASE * (1 + base.cm)),
    comboCount: 0,
    maxCombo: 0,
    runMaxCombo: 0,
    riskScore: 0,
    total: 0,
    nearMiss: 0,
    runNearMiss: 0,
    scoreMult: 1,
    comboBonus: 0,
    slowMod: 0,
    speedMod: 0,
    revive: 0,
    bfAdj: hasUnlock('oracle') ? ORACLE_BF_ADJ : 0,
    bfAdjLane: DEFAULT_BF_ADJ_LANE,
    bfAdjExtra: 0,
    baseBonus: hasUnlock('score_base') ? SCORE_BASE_BONUS : 0,
    perks: [],
    perkChoices: null,
    stageMod: null,
    curStgCfg: null,
    curBf0: [...INITIAL_BF0],
    artState: 'idle',
    maxStg: mx,
    walkFrame: 0,
    artFrame: 0,
    shelterSaves: 0,
    shelterLeft: LANES.map(() => SHELTER_USES_PER_STAGE),
    dailyMode: mode === 'daily',
    practiceMode: mode === 'practice',
    practiceMod: practice.mod,
    ghostLog: [],
  };
  return state;
}
