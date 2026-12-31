// キャンペーンモードのメイン Presentation
//
// 自由対戦（RacingGame.tsx）とは別に動く独立コンポーネント。
// 起動条件: ユーザーがメニューで CAMPAIGN を選択したとき（RacingGame.tsx が切り替える）。

import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  PageContainer, GameContainer, Title, CanvasContainer, Canvas,
} from './RacingGamePage.styles';
import { CANVAS, COLORS } from '../infrastructure/renderer/constants';
import { COURSES } from '../domain/track/course';
import { useInput } from './hooks/use-input';
import { useCampaignSession } from './hooks/use-campaign-session';
import { useCampaignGameLoop } from './hooks/use-campaign-game-loop';
import { createCanvasRenderer } from '../infrastructure/renderer/canvas-renderer';
import { createWebAudioEngine } from '../infrastructure/audio/web-audio-engine';
import { createLocalStorageRepository } from '../infrastructure/storage/score-repository';
import { createKeyboardAdapter } from '../infrastructure/input/keyboard-adapter';
import { createCampaignProgressRepository } from '../infrastructure/storage/campaign-progress-repository';
import { startCampaignStage } from '../application/use-cases/start-campaign-stage';
import { getAllStages } from '../domain/race/stage-catalog';
import { getBestRecord, getRecords, isCampaignCompleted } from '../domain/race/campaign-progress';
import type { GameOrchestratorConfig } from '../application/game-orchestrator';
import { ReducedMotionGlobalStyle } from './components/campaign/campaign-styles';
import { TouchControls } from './components/TouchControls';
import { StageSelectScreen } from './components/campaign/StageSelectScreen';
import { OptionsModal, DEFAULT_VOLUME_SETTINGS } from './components/campaign/OptionsModal';
import type { VolumeSettings } from './components/campaign/OptionsModal';
import { PauseOverlay } from './components/campaign/PauseOverlay';
import { StageHud } from './components/campaign/StageHud';
import { CheckpointBonusToast } from './components/campaign/CheckpointBonusToast';
import { StageClearOverlay } from './components/campaign/StageClearOverlay';
import { GameOverOverlay } from './components/campaign/GameOverOverlay';
import { RetryConfirmOverlay } from './components/campaign/RetryConfirmOverlay';
import { EndingScreenFull } from './components/campaign/EndingScreenFull';
import { BranchSelectScreen } from './components/campaign/BranchSelectScreen';
import { CrtOverlay } from './components/campaign/CrtOverlay';
import { StageIntroOverlay } from './components/campaign/StageIntroOverlay';
import { AUDIO } from '../infrastructure/audio/constants';
import { soundEngine } from '../infrastructure/audio/sound-engine';
import { createCampaignSeEngine } from '../infrastructure/audio/campaign-se-engine';

const CAMPAIGN_BASE_SPEED = 3.2;

/** 既定のマスター音量で、エンジン音などが自由対戦の既定と同じ大きさになる倍率 */
const ENGINE_VOLUME_RATIO = AUDIO.defaultVolume / DEFAULT_VOLUME_SETTINGS.master;

export interface RacingGameCampaignProps {
  /** メニューに戻るコールバック */
  readonly onExit: () => void;
}

const RacingGameCampaign: React.FC<RacingGameCampaignProps> = ({ onExit }) => {
  const port = useMemo(() => createCampaignProgressRepository(), []);
  const seEngine = useMemo(() => createCampaignSeEngine(), []);
  const session = useCampaignSession(port);
  const stages = getAllStages();
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const { keys, touch, setTouch, onKeyDown } = useInput(() => session.phase === 'racing' && !loop.paused);
  const [optionsOpen, setOptionsOpen] = useState(false);
  const [volume, setVolume] = useState<VolumeSettings>(DEFAULT_VOLUME_SETTINGS);
  const [crtEnabled, setCrtEnabled] = useState(false);
  const [orchConfig, setOrchConfig] = useState<GameOrchestratorConfig | null>(null);
  // F3: selectStage 直後 → intro 表示 → racing 開始の順。
  // racing に入った最初の描画から紹介中とみなし、裏でレースを始めない
  const [introDone, setIntroDone] = useState(false);
  const showingIntro = session.phase === 'racing' && session.currentStage !== null && !introDone;
  // 直前のベストタイムを記憶し、ステージクリア時に NEW BEST! 判定に使う
  const prevBestRef = useRef<number | undefined>(undefined);
  // 挑戦中のステージの、今の難易度とルートでの記録
  const currentRecord = session.currentStage
    ? getRecords(session.progress, session.difficulty)[session.currentStage.id]
    : undefined;
  const currentBest = currentRecord && getBestRecord(currentRecord, session.currentBranch)?.bestTimeSec;

  // セッション初期化（マウント時に STAGE SELECT へ）
  useEffect(() => {
    session.enterStageSelect();
  }, []);  // eslint-disable-line react-hooks/exhaustive-deps

  // アンマウント時に SE エンジンをクリーンアップ
  useEffect(() => {
    return () => seEngine.cleanup();
  }, [seEngine]);

  // master 音量を SE エンジンと、エンジン音・衝突音へ反映（マウント時の既定値 + スライダー変更の双方を宣言的に処理）
  useEffect(() => {
    seEngine.setMasterVolume(volume.master);
    soundEngine.setVolume(volume.master * ENGINE_VOLUME_RATIO);
  }, [seEngine, volume.master]);

  // F3: ステージ選択 → intro 表示 → racing 突入のフロー
  useEffect(() => {
    if (session.phase === 'racing' && session.currentStage) {
      prevBestRef.current = currentBest;
      seEngine.play('info');
    } else {
      setIntroDone(false);
    }
  }, [session.phase, session.currentStage, currentBest, seEngine]);

  // racing 突入時に orchestrator config を構築（intro 表示中は遅延）
  useEffect(() => {
    if (session.phase !== 'racing' || !session.currentStage || showingIntro) {
      if (session.phase !== 'racing') setOrchConfig(null);
      return;
    }
    if (!canvasRef.current) return;
    const ctx = canvasRef.current.getContext('2d');
    if (!ctx) return;

    const { WIDTH: width, HEIGHT: height } = CANVAS;
    canvasRef.current.width = width;
    canvasRef.current.height = height;

    const stage = session.currentStage;
    const { raceConfig } = startCampaignStage({
      stage,
      livesRemaining: session.livesRemaining,
      baseSpeed: CAMPAIGN_BASE_SPEED,
      chosenBranch: session.currentBranch,
    });
    const courseIdx = raceConfig.courseIndex;
    const cur = COURSES[courseIdx];

    setOrchConfig({
      renderer: createCanvasRenderer(ctx, width, height),
      audio: createWebAudioEngine(),
      storage: createLocalStorageRepository(),
      input: createKeyboardAdapter(keys, touch, 'solo'),
      raceConfig,
      course: cur,
      playerColors: [COLORS.car[0], COLORS.car[1]],
      playerNames: ['P1', '—'],
    });
  }, [session.phase, session.currentStage, session.currentBranch, session.livesRemaining, keys, touch, showingIntro]);

  const loop = useCampaignGameLoop(canvasRef, orchConfig, session.currentStage, session.livesRemaining);
  // カウントダウンかレースの最中だけポーズできる（紹介中と、終わった後はできない）
  const canPause = session.phase === 'racing' && !showingIntro && orchConfig !== null
    && (loop.phase === 'countdown' || loop.phase === 'race');

  // P でポーズと再開、ESC でポーズ。ポーズ中の ESC はステージセレクトへ戻る（自由対戦と同じ）
  useEffect(() => {
    onKeyDown.current = (key: string) => {
      if (!canPause) return;
      if (key === 'p' || key === 'P') loop.togglePause();
      else if (key === 'Escape') {
        if (loop.paused) session.returnToStageSelect();
        else loop.togglePause();
      }
    };
    return () => { onKeyDown.current = null; };
  });

  // ループ結果に応じてセッション状態を進める（Q2 対応: 重複呼び出し排除）
  useEffect(() => {
    if (loop.phase === 'cleared' && loop.outcome.kind === 'cleared') {
      session.handleClear(loop.outcome.goalTimeSec, loop.outcome.rank);
    } else if (loop.phase === 'time_up' || loop.phase === 'game_over') {
      seEngine.play(loop.phase === 'game_over' ? 'game-over' : 'lives-warn');
      session.handleTimeUp();
    }
  }, [loop.phase]);  // eslint-disable-line react-hooks/exhaustive-deps

  // F3: チェックポイント時間延長で SE 鳴動
  useEffect(() => {
    if (loop.bonusEvent) seEngine.play('bonus');
  }, [loop.bonusEvent, seEngine]);

  const totalStages = stages.length;
  const stageNumber = session.currentStage?.id ?? 1;

  // 現ステージのベスト更新判定（F3: NEW BEST 表示用）
  const isNewBest =
    loop.outcome.kind === 'cleared' &&
    (prevBestRef.current === undefined ||
      loop.outcome.goalTimeSec < prevBestRef.current);

  // S1 対応: stage_select は Canvas と無関係なので CanvasContainer の外、
  // 画面全体を使うレイアウトにする。レース・結果系は Canvas オーバーレイなので
  // CanvasContainer 内に配置する。
  const isStageSelect = session.phase === 'stage_select';

  return (
    <PageContainer>
      <ReducedMotionGlobalStyle />
      <GameContainer>
        <div style={{ textAlign: 'center' }}>
          <Title>Racing Game — CAMPAIGN</Title>
        </div>

        {/* F2 対応: stage_select 中は CanvasContainer 自体をアンマウント（display:none ではなく条件レンダリング）
            メニューに戻った際の Canvas ステートのリーク・サイズ崩れを防ぐ。 */}
        {isStageSelect ? (
          <StageSelectScreen
            stages={stages}
            progress={session.progress}
            difficulty={session.difficulty}
            onSelectDifficulty={session.selectDifficulty}
            onSelectStage={session.selectStage}
            onBackToMenu={() => { session.leaveToMenu(); onExit(); }}
            onOpenOptions={() => setOptionsOpen(true)}
          />
        ) : (
        <CanvasContainer>
          <Canvas ref={canvasRef} role="img" aria-label="レーシングキャンペーン画面" tabIndex={0} />

          {/* F3: カウントダウン中（loop.phase==='countdown'）は HUD を隠し、
              キャンバスの「3,2,1 → GO!」演出だけを見せる */}
          {session.phase === 'racing' && !showingIntro && loop.phase !== 'countdown' && (
            <>
              <StageHud
                timeRemainingSec={loop.display.timeRemainingSec}
                stageNumber={stageNumber}
                totalStages={totalStages}
                speed={loop.display.speed}
                livesRemaining={session.livesRemaining}
                maxLives={3}
                currentLap={loop.display.currentLap}
                maxLaps={orchConfig?.raceConfig.maxLaps}
                isHard={session.difficulty === 'HARD'}
              />
              <CheckpointBonusToast
                bonusSec={loop.bonusEvent?.sec}
                triggerKey={loop.bonusEvent?.key ?? 0}
              />
            </>
          )}

          {session.phase === 'branch_select' && session.currentStage && currentRecord && (
            <BranchSelectScreen
              stage={session.currentStage}
              defaultChoice={currentRecord.chosenBranch}
              record={currentRecord}
              onConfirm={session.confirmBranch}
              onCancel={session.returnToStageSelect}
            />
          )}

          {/* F3: ステージ突入時にナラティブを表示してわくわく感を演出 */}
          {session.phase === 'racing' && showingIntro && session.currentStage && (
            <StageIntroOverlay
              numberLabel={session.currentStage.numberLabel}
              title={session.currentStage.title}
              intro={session.currentStage.intro}
              isReplay={currentBest !== undefined}
              onComplete={() => setIntroDone(true)}
            />
          )}

          {canPause && loop.paused && (
            <PauseOverlay onResume={loop.togglePause} onBackToStageSelect={session.returnToStageSelect} />
          )}

          {session.phase === 'stage_clear' && loop.outcome.kind === 'cleared' && (
            <StageClearOverlay
              goalTimeSec={loop.outcome.goalTimeSec}
              rank={loop.outcome.rank}
              goldTimeSec={session.currentStage?.goldRankTimeSec}
              isNewBest={isNewBest}
              onPlayFanfare={() => seEngine.play('clear-fanfare')}
              onContinue={session.continueAfterClear}
            />
          )}

          {session.phase === 'retry' && (
            <RetryConfirmOverlay
              stageNumber={stageNumber}
              totalStages={totalStages}
              livesRemaining={session.livesRemaining}
              onRetry={session.retryStage}
              onBackToStageSelect={session.returnToStageSelect}
            />
          )}

          {session.phase === 'game_over' && (
            <GameOverOverlay
              stageNumber={stageNumber}
              totalStages={totalStages}
              onBackToStageSelect={session.returnToStageSelect}
            />
          )}

          {session.phase === 'ending' && (
            <EndingScreenFull
              stages={stages}
              progress={session.progress}
              difficulty={isCampaignCompleted(session.progress, session.difficulty) ? session.difficulty : 'NORMAL'}
              isReplay={session.endingSeen}
              onComplete={session.returnToStageSelect}
            />
          )}

        </CanvasContainer>
        )}

        {session.phase === 'racing' && !showingIntro && (
          <TouchControls
            setTouch={setTouch}
            onPause={canPause && !loop.paused ? loop.togglePause : undefined}
          />
        )}

        {/* OPTIONS は stage_select / racing どちらからも開く可能性があるため
            CanvasContainer の外で fixed Overlay として常時マウント可能に */}
        {optionsOpen && (
          <OptionsModal
            canReplayEnding={session.canReplayEnding}
            onReplayEnding={() => { setOptionsOpen(false); session.viewEnding(); }}
            onResetProgress={() => { setOptionsOpen(false); session.resetAllProgress(); }}
            onClose={() => setOptionsOpen(false)}
            volume={volume}
            onVolumeChange={setVolume}
            visibleVolumeChannels={['master']}
            crtEnabled={crtEnabled}
            onCrtChange={setCrtEnabled}
          />
        )}

        <CrtOverlay enabled={crtEnabled} />

        <div style={{ marginTop: '1rem', textAlign: 'center', color: '#9ca3af', fontSize: '0.8rem' }}>
          {session.phase === 'racing'
            ? 'A/D または ←/→: 曲がる / Space+左右: ドリフト / P: ポーズ'
            : '←→: ステージ移動 / Enter: 選択 / Esc: メニューへ戻る'}
        </div>
      </GameContainer>
    </PageContainer>
  );
};

export default RacingGameCampaign;
