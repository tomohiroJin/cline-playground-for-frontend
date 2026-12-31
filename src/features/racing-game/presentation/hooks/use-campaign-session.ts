// キャンペーンセッション全体の状態管理
//
// 担当:
// - 進捗（CampaignProgress）の load / save
// - lives（残機）の管理。STAGE SELECT 入場で 3 リセット
// - 現在挑戦中のステージ・分岐ルート・難易度
// - クリア時の進捗更新

import { useCallback, useMemo, useState } from 'react';
import { applyBranchTiming, type BranchSide, type Stage } from '../../domain/race/stage';
import type { CampaignProgress } from '../../domain/race/campaign-progress';
import type { StageRank } from '../../domain/race/rank';
import { chooseBranch, isCampaignCompleted, resetProgress } from '../../domain/race/campaign-progress';
import { applyDifficulty, type CampaignDifficulty } from '../../domain/race/difficulty';
import { getNextStage, getStage } from '../../domain/race/stage-catalog';
import { INITIAL_LIVES, decrementLives } from '../../domain/race/lives';
import type { CampaignProgressPort } from '../../application/ports/campaign-progress-port';
import { handleStageClear } from '../../application/use-cases/handle-stage-clear';

/** UI フェーズ（キャンペーン全体の画面状態） */
export type CampaignUiPhase =
  | 'menu'              // 通常メニュー
  | 'stage_select'      // ステージ選択画面
  | 'branch_select'     // 分岐ステージのルート選択画面
  | 'racing'            // 実走中
  | 'retry'             // 残機 > 0 で時間切れ時のリトライ確認画面（spec §2.4）
  | 'stage_clear'       // ステージクリア画面
  | 'game_over'         // GAME OVER 画面
  | 'ending';           // エンディング画面

export interface UseCampaignSessionResult {
  readonly phase: CampaignUiPhase;
  readonly progress: CampaignProgress;
  /** 挑戦中のステージ（HARD なら持ち時間などを短くしたもの） */
  readonly currentStage: Stage | null;
  /** 分岐ステージで選んだルート。分岐の無いステージでは undefined */
  readonly currentBranch: BranchSide | undefined;
  readonly difficulty: CampaignDifficulty;
  readonly livesRemaining: number;
  readonly canReplayEnding: boolean;
  /** 表示中のエンディングを前にも見ているか（早送りにする） */
  readonly endingSeen: boolean;
  readonly enterStageSelect: () => void;
  readonly leaveToMenu: () => void;
  /** 難易度を選ぶ。HARD は全ステージをクリアするまで選べない */
  readonly selectDifficulty: (difficulty: CampaignDifficulty) => void;
  readonly selectStage: (stage: Stage) => void;
  readonly confirmBranch: (branch: BranchSide) => void;
  readonly handleClear: (goalTimeSec: number, rank: Exclude<StageRank, 'NONE'>) => void;
  readonly continueAfterClear: () => void;
  readonly handleTimeUp: () => void;  // ライフ消費 → 残あれば再挑戦の選択肢
  readonly retryStage: () => void;
  readonly returnToStageSelect: () => void;
  readonly viewEnding: () => void;
  readonly resetAllProgress: () => void;
}

/**
 * キャンペーンセッション管理フック。
 *
 * @param port  CampaignProgressPort（テスト時はインメモリ実装で差替可能）
 */
export const useCampaignSession = (
  port: CampaignProgressPort,
): UseCampaignSessionResult => {
  const [progress, setProgress] = useState<CampaignProgress>(() => port.load());
  const [phase, setPhase] = useState<CampaignUiPhase>('menu');
  const [currentStage, setCurrentStage] = useState<Stage | null>(null);
  const [currentBranch, setCurrentBranch] = useState<BranchSide | undefined>(undefined);
  const [difficulty, setDifficulty] = useState<CampaignDifficulty>('NORMAL');
  // 今のクリアでエンディングへ進むか、そのエンディングを前にも見ているか
  const [endingDue, setEndingDue] = useState(false);
  const [endingSeen, setEndingSeen] = useState(false);
  const [livesRemaining, setLivesRemaining] = useState<number>(INITIAL_LIVES);

  const canReplayEnding = useMemo(() => isCampaignCompleted(progress), [progress]);

  const persist = useCallback(
    (next: CampaignProgress) => {
      setProgress(next);
      port.save(next);
    },
    [port],
  );

  const enterStageSelect = useCallback(() => {
    setLivesRemaining(INITIAL_LIVES);  // §2.4 リセット規則
    setCurrentStage(null);
    setPhase('stage_select');
  }, []);

  const leaveToMenu = useCallback(() => {
    setCurrentStage(null);
    setPhase('menu');
  }, []);

  const selectDifficulty = useCallback((next: CampaignDifficulty) => {
    if (next === 'HARD' && !isCampaignCompleted(progress)) return;
    setDifficulty(next);
  }, [progress]);

  const selectStage = useCallback((stage: Stage) => {
    setCurrentStage(applyDifficulty(stage, difficulty));
    setCurrentBranch(undefined);
    setPhase(stage.branch ? 'branch_select' : 'racing');
  }, [difficulty]);

  const confirmBranch = useCallback((branch: BranchSide) => {
    if (!currentStage) return;
    persist(chooseBranch(progress, currentStage.id, branch, difficulty));
    // ルートごとに時間が違うので、選んだルートの値で組み直す
    setCurrentStage(applyDifficulty(applyBranchTiming(getStage(currentStage.id), branch), difficulty));
    setCurrentBranch(branch);
    setPhase('racing');
  }, [currentStage, progress, difficulty, persist]);

  const handleClear = useCallback(
    (goalTimeSec: number, rank: Exclude<StageRank, 'NONE'>) => {
      if (!currentStage) return;
      const next = handleStageClear({
        progress,
        stage: currentStage,
        goalTimeSec,
        rank,
        chosenBranch: currentBranch,
        difficulty,
      });
      // NORMAL は最終ステージのクリアごと、HARD は8つ目がそろった時に1度だけ
      setEndingDue(difficulty === 'HARD'
        ? !isCampaignCompleted(progress, 'HARD') && isCampaignCompleted(next, 'HARD')
        : getNextStage(currentStage.id) === undefined && isCampaignCompleted(next));
      setEndingSeen(isCampaignCompleted(progress, difficulty));
      persist(next);
      setPhase('stage_clear');
    },
    [currentStage, currentBranch, difficulty, progress, persist],
  );

  const continueAfterClear = useCallback(() => {
    if (!currentStage) {
      enterStageSelect();
      return;
    }
    if (endingDue) {
      setPhase('ending');
      return;
    }
    enterStageSelect();
  }, [currentStage, endingDue, enterStageSelect]);

  const handleTimeUp = useCallback(() => {
    setLivesRemaining((current) => {
      const next = decrementLives(current);
      // spec §2.4: 残機 0 なら GAME OVER、残機 > 0 ならリトライ確認画面へ
      setPhase(next <= 0 ? 'game_over' : 'retry');
      return next;
    });
  }, []);

  const retryStage = useCallback(() => {
    if (!currentStage) {
      enterStageSelect();
      return;
    }
    setPhase('racing');
  }, [currentStage, enterStageSelect]);

  const returnToStageSelect = useCallback(() => {
    enterStageSelect();
  }, [enterStageSelect]);

  const viewEnding = useCallback(() => {
    setEndingSeen(true);
    setPhase('ending');
  }, []);

  const resetAllProgress = useCallback(() => {
    const fresh = resetProgress();
    persist(fresh);
    port.clear();
    setLivesRemaining(INITIAL_LIVES);
    setCurrentStage(null);
    setDifficulty('NORMAL');
    setPhase('stage_select');
  }, [persist, port]);

  return {
    phase,
    progress,
    currentStage,
    currentBranch,
    difficulty,
    livesRemaining,
    canReplayEnding,
    endingSeen,
    enterStageSelect,
    leaveToMenu,
    selectDifficulty,
    selectStage,
    confirmBranch,
    handleClear,
    continueAfterClear,
    handleTimeUp,
    retryStage,
    returnToStageSelect,
    viewEnding,
    resetAllProgress,
  };
};
