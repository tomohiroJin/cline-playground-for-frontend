/**
 * 原始進化録 - PRIMAL PATH
 *
 * メインオーケストレータ: Labyrinth Echo パターン準拠。
 * iframe を廃止し、React コンポーネントで直接描画。
 */
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useGameState } from './hooks/use-game-state';
import { useBattle } from './hooks/use-battle';
import { useChallengeTimer } from './hooks/use-challenge-timer';
import { useAudio } from './hooks/use-audio';
import { useOverlay } from './hooks/use-overlay';
import { usePersistence } from './hooks/use-persistence';
import type { TickEvent } from '../domain/types/tick';
import type { BiomeId } from '../domain/types/common';
import type { BgmType } from '../infrastructure/sound-data';
import { ErrorBoundary } from './components/ErrorBoundary';
import { pickBiomeAuto } from '../domain/progression/biome-service';
import { formatEventResult, computeEventResult } from '../domain/event/event-service';
import { metaStorage } from '../infrastructure/storage';

import { GameContainer, GameShell } from './styles';
import { Overlay } from './components/Overlay';
import { ChallengeTimer } from './components/shared/ChallengeTimer';
import { TitleScreen } from './components/TitleScreen';
import { DifficultyScreen } from './components/DifficultyScreen';
import { HowToPlayScreen } from './components/HowToPlayScreen';
import { TreeScreen } from './components/TreeScreen';
import { BiomeSelectScreen } from './components/BiomeSelectScreen';
import { EvolutionScreen } from './components/EvolutionScreen';
import { BattleScreen } from './components/BattleScreen';
import { AwakeningScreen } from './components/AwakeningScreen';
import { PreFinalScreen } from './components/PreFinalScreen';
import { EndlessCheckpointScreen } from './components/EndlessCheckpointScreen';
import { GameOverScreen } from './components/GameOverScreen';
import { AllyReviveScreen } from './components/AllyReviveScreen';
import { EventScreen } from './components/EventScreen';
import { StatsScreen } from './components/StatsScreen';
import { AchievementScreen } from './components/AchievementScreen';
import { ChallengeScreen } from './components/ChallengeScreen';
import { TotemSelectScreen } from './components/TotemSelectScreen';
import { KeystoneScreen } from './components/KeystoneScreen';

function GameInner() {
  const { state, dispatch } = useGameState();
  const { init: initAudio, playSfx, playBgm, stopBgm, cleanup: cleanupAudio } = useAudio();
  const { overlay, showOverlay } = useOverlay();
  const { loaded } = usePersistence(state, dispatch);

  const [tickEvents, setTickEvents] = useState<TickEvent[]>([]);
  /** ラン終了記録の二重発火防止用 */
  const recordedRef = useRef(false);

  const handleEvents = useCallback((events: TickEvent[]) => {
    for (const ev of events) {
      if (ev.type === 'sfx') playSfx(ev.sfx);
    }
    setTickEvents(events);
  }, [playSfx]);

  useBattle(state, dispatch, handleEvents);
  const remaining = useChallengeTimer(state, dispatch);

  // Init audio on first click
  useEffect(() => {
    const handler = () => { initAudio(); document.removeEventListener('click', handler); };
    document.addEventListener('click', handler, { once: true });
    return () => document.removeEventListener('click', handler);
  }, [initAudio]);

  // アンマウント時に音声リソースを解放（ページ遷移時の BGM 停止バグ修正）
  useEffect(() => {
    return () => {
      cleanupAudio();
    };
  }, [cleanupAudio]);

  // メタ進行データの読込（初期化時）
  useEffect(() => {
    if (loaded) {
      dispatch({ type: 'LOAD_META' });
    }
  }, [loaded, dispatch]);

  // 仲間加入検知: 生存数が増えたら SE を再生
  const prevAliveRef = useRef(0);
  useEffect(() => {
    if (!state.run) {
      prevAliveRef.current = 0;
      return;
    }
    const alive = state.run.al.filter(a => a.a).length;
    if (alive > prevAliveRef.current && prevAliveRef.current > 0) {
      playSfx('allyJoin');
    }
    prevAliveRef.current = alive;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.run?.al, playSfx]);

  // フェーズに応じたBGM切替
  useEffect(() => {
    if (state.phase === 'title') {
      playBgm('title');
    } else if (state.phase === 'battle' && state.run) {
      const biome = state.run.cBT as BiomeId;
      const bgmMap: Record<string, BgmType> = {
        grassland: 'grassland',
        glacier: 'glacier',
        volcano: 'volcano',
      };
      const bgmType = bgmMap[biome];
      if (bgmType) playBgm(bgmType);
    } else if (state.phase === 'over') {
      stopBgm();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.phase, state.run?.cBT, playBgm, stopBgm]);

  // ゲームオーバー時にラン統計を記録
  useEffect(() => {
    if (state.phase === 'over' && state.gameResult !== null && !recordedRef.current) {
      recordedRef.current = true;
      dispatch({ type: 'RECORD_RUN_END', won: state.gameResult });
    }
    if (state.phase !== 'over') {
      recordedRef.current = false;
    }
  }, [state.phase, state.gameResult, dispatch]);

  // メタ進行データの永続化
  const prevMetaRef = useRef('');
  useEffect(() => {
    if (!loaded) return;
    const key = JSON.stringify({
      rs: state.runStats.length,
      ag: state.aggregate.totalRuns,
      ac: state.achievementStates.filter(a => a.unlocked).length,
    });
    if (key !== prevMetaRef.current) {
      prevMetaRef.current = key;
      metaStorage.saveRunStats(state.runStats);
      metaStorage.saveAggregate(state.aggregate);
      metaStorage.saveAchievements(state.achievementStates);
    }
  }, [state.runStats, state.aggregate, state.achievementStates, loaded]);

  if (!loaded) return null;

  const { phase, run, save, finalMode, battleSpd, evoPicks, pendingAwk, gameResult, currentEvent } = state;

  return (
    <GameContainer>
      <GameShell>
        <Overlay overlay={overlay} />

        {/* 戦闘画面は自分で表示する */}
        {remaining !== undefined && phase !== 'battle' && <ChallengeTimer remaining={remaining} floating />}

        {phase === 'title' && (
          <TitleScreen save={save} dispatch={dispatch} playSfx={playSfx} />
        )}

        {phase === 'diff' && (
          <DifficultyScreen save={save} dispatch={dispatch} playSfx={playSfx} />
        )}

        {phase === 'totem' && state.pendingStart && (
          <TotemSelectScreen
            save={save}
            pendingStart={state.pendingStart}
            dispatch={dispatch}
            playSfx={playSfx}
          />
        )}

        {phase === 'keystone' && run && state.keystonePicks && state.keystonePicks.length > 0 && (
          <KeystoneScreen run={run} picks={state.keystonePicks} dispatch={dispatch} playSfx={playSfx} />
        )}

        {phase === 'how' && (
          <HowToPlayScreen dispatch={dispatch} playSfx={playSfx} />
        )}

        {phase === 'tree' && (
          <TreeScreen save={save} dispatch={dispatch} playSfx={playSfx} showOverlay={showOverlay} />
        )}

        {phase === 'biome' && run && (
          <BiomeSelectScreen
            run={run}
            options={pickBiomeAuto(run).options}
            dispatch={dispatch}
            playSfx={playSfx}
            showOverlay={showOverlay}
          />
        )}

        {phase === 'evo' && run && (
          <EvolutionScreen run={run} evoPicks={evoPicks} evoKeystone={state.evoKeystone} dispatch={dispatch} playSfx={playSfx} battleSpd={battleSpd} />
        )}

        {phase === 'event' && run && currentEvent && (
          <EventScreen
            event={currentEvent}
            run={run}
            onChoose={async (choice) => {
              playSfx('event');
              // 事前計算で結果を確定し、正確なフィードバックを表示
              const { nextRun, evoName } = computeEventResult(run, choice, Math.random);
              const { icon, text } = formatEventResult(choice.effect, choice.cost, evoName);
              await showOverlay(icon, text, 1200);
              dispatch({ type: 'APPLY_EVENT_RESULT', nextRun });
            }}
            playSfx={playSfx}
          />
        )}

        {phase === 'battle' && run && (
          <BattleScreen
            run={run}
            finalMode={finalMode}
            battleSpd={battleSpd}
            dispatch={dispatch}
            playSfx={playSfx}
            tickEvents={tickEvents}
            remaining={remaining}
          />
        )}

        {phase === 'awakening' && run && pendingAwk && (
          <AwakeningScreen
            run={run}
            awkId={pendingAwk.id}
            awkType={pendingAwk.t}
            awkTier={pendingAwk.tier}
            dispatch={dispatch}
            playSfx={playSfx}
            showOverlay={showOverlay}
          />
        )}

        {phase === 'endless_checkpoint' && run && (
          <EndlessCheckpointScreen run={run} dispatch={dispatch} playSfx={playSfx} />
        )}

        {phase === 'prefinal' && run && (
          <PreFinalScreen run={run} dispatch={dispatch} playSfx={playSfx} />
        )}

        {phase === 'ally_revive' && run && (
          <AllyReviveScreen run={run} dispatch={dispatch} playSfx={playSfx} showOverlay={showOverlay} />
        )}

        {phase === 'over' && run && gameResult !== null && (
          <GameOverScreen
            run={run}
            won={gameResult}
            save={save}
            dispatch={dispatch}
            playSfx={playSfx}
            newAchievements={state.newAchievements}
          />
        )}

        {phase === 'stats' && (
          <StatsScreen
            runStats={state.runStats}
            aggregate={state.aggregate}
            dispatch={dispatch}
            playSfx={playSfx}
          />
        )}

        {phase === 'achievements' && (
          <AchievementScreen
            achievementStates={state.achievementStates}
            dispatch={dispatch}
            playSfx={playSfx}
          />
        )}

        {phase === 'challenge' && (
          <ChallengeScreen
            aggregate={state.aggregate}
            save={save}
            dispatch={dispatch}
            playSfx={playSfx}
          />
        )}
      </GameShell>
    </GameContainer>
  );
}

const PrimalPathGame: React.FC = () => (
  <ErrorBoundary>
    <GameInner />
  </ErrorBoundary>
);

export default PrimalPathGame;
