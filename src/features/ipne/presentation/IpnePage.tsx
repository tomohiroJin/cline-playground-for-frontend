/**
 * IPNE ゲームページ
 * シンプルな迷路ゲーム - タイトル→プロローグ→ゲーム→クリア の画面遷移
 */
import React, { useCallback, useRef } from 'react';
import {
  movePlayer,
  updatePlayerDirection,
  incrementKillCount,
  processLevelUp,
} from '../domain/entities/player';
import { isGoal, canGoal } from '../domain/services/goal-service';
import { Direction } from '../domain/types/world';
import { ScreenState } from '../domain/types/game-state';
import { updateExploration } from '../application/use-cases/auto-mapping';
import { toggleDebugOption, DebugState } from '../infrastructure/debug/debug-service';
import { EnemyType } from '../domain/types/enemy';
import { playerAttack, COMBAT_CONFIG } from '../domain/services/combat-service';
import { getEnemyAtPosition } from '../domain/services/collision-service';
import { processEnemyDeath } from '../domain/entities/enemy';
import { WallState } from '../domain/types/gimmicks';
import { shouldLevelUp } from '../domain/services/progression-service';
import { getWallAt, revealWall } from '../domain/entities/wall';
import { StatTypeValue } from '../domain/types/player';
import { PageContainer } from './IpnePage.styles';
import {
  stopTimer,
  pauseTimer,
  getElapsedTime,
} from '../application/services/timer-service';
import {
  createRecord,
  saveRecord,
} from '../infrastructure/storage/record-storage';
import { calculateRating } from '../domain/services/ending-service';
import { resolvePlayerDamage } from '../application/use-cases/resolve-player-damage';
import {
  playPlayerDamageSound,
  playEnemyKillSoundWithPitch,
  playBossKillSound,
  playLevelUpSound,
  playMoveStepSound,
  playWallBumpSound,
  playAttackSwingSound,
  playAttackMissSound,
  playEnemyDamageSound,
  playDoorOpenSound,
  playWallBreakSound,
} from '../infrastructure/audio/sound-effect';

// 画面コンポーネント
import { TitleScreen } from './screens/Title';
import { PrologueScreen } from './screens/Prologue';
import { GameScreen } from './screens/Game';
import { ClassSelectScreen, LevelUpOverlayComponent, EffectEvent } from './screens/GameModals';
import { EffectType } from './effects/effect-types';
import { FloatingTextManager, FloatingTextType } from './effects/floating-text';
import { ComboState, createComboState, registerKill, getComboMultiplier } from '../domain/services/combo-service';
import { GameOverScreen } from './screens/Clear';
import { StageClearScreen } from './screens/StageClear';
import { StageStoryScreen } from './screens/StageStory';
import { StageRewardScreen } from './screens/StageReward';
import { FinalClearScreen } from './screens/FinalClear';
import { getStageStory } from '../domain/config/story';
import { isFinalStage } from '../domain/config/stage-config';

// カスタムフック
import { useGameState } from './hooks/use-game-state';
import { useGameLoop } from './hooks/use-game-loop';
import { SequentialIdGenerator } from '../infrastructure/id/sequential-id-generator';

const idGenerator = new SequentialIdGenerator();


/**
 * IPNE メインページコンポーネント
 */
const IpnePage: React.FC = () => {
  const state = useGameState();
  const effectQueueRef = useRef<EffectEvent[]>([]);
  const floatingTextManagerRef = useRef(new FloatingTextManager());
  const comboStateRef = useRef<ComboState>(createComboState());

  // ゲームループ
  useGameLoop(state.screen, {
    mapRef: state.mapRef,
    playerRef: state.playerRef,
    enemiesRef: state.enemiesRef,
    itemsRef: state.itemsRef,
    trapsRef: state.trapsRef,
    wallsRef: state.wallsRef,
    pendingLevelPointsRef: state.pendingLevelPointsRef,
  }, {
    setPlayer: state.setPlayer,
    setEnemies: state.setEnemies,
    setItems: state.setItems,
    setTraps: state.setTraps,
    setPendingLevelPoints: state.setPendingLevelPoints,
    setCombatState: state.setCombatState,
    setMapState: state.setMapState,
    setIsGameOver: state.setIsGameOver,
    setScreen: state.setScreen,
  }, effectQueueRef, state.currentStageConfig.maxLevel, floatingTextManagerRef);

  // MVP3: レベルアップ選択（ポイント制対応）
  const handleLevelUpChoice = useCallback((stat: StatTypeValue) => {
    const leveledPlayer = processLevelUp(state.player, stat);
    state.setPlayer(leveledPlayer);
    state.setPendingLevelPoints(prev => {
      const newPoints = prev - 1;
      if (newPoints <= 0) {
        state.setShowLevelUpModal(false);
      }
      return newPoints;
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.player, state.setPendingLevelPoints, state.setPlayer, state.setShowLevelUpModal]);

  // レベルアップ画面を開く
  const handleOpenLevelUpModal = useCallback(() => {
    if (state.pendingLevelPoints > 0) {
      state.setShowLevelUpModal(true);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.pendingLevelPoints, state.setShowLevelUpModal]);

  // レベルアップ画面を閉じる
  const handleCloseLevelUpModal = useCallback(() => {
    state.setShowLevelUpModal(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.setShowLevelUpModal]);

  // マップ表示切替ハンドラー（小窓 → 全画面 → 非表示 → 小窓）
  const handleMapToggle = useCallback(() => {
    state.setMapState(prev => {
      if (!prev.isMapVisible) {
        return { ...prev, isMapVisible: true, isFullScreen: false };
      } else if (!prev.isFullScreen) {
        return { ...prev, isMapVisible: true, isFullScreen: true };
      } else {
        return { ...prev, isMapVisible: false, isFullScreen: false };
      }
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.setMapState]);

  // デバッグオプション切替ハンドラー
  const handleDebugToggle = useCallback(
    (option: keyof Omit<DebugState, 'enabled'>) => {
      state.setDebugState(prev => toggleDebugOption(prev, option));
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [state.setDebugState]
  );

  // プレイヤー移動ハンドラー
  const handleMove = useCallback(
    (direction: (typeof Direction)[keyof typeof Direction]) => {
      if (state.isGameOver) return;

      const currentTime = Date.now();
      const nextPosition = (() => {
        switch (direction) {
          case Direction.UP:
            return { x: state.player.x, y: state.player.y - 1 };
          case Direction.DOWN:
            return { x: state.player.x, y: state.player.y + 1 };
          case Direction.LEFT:
            return { x: state.player.x - 1, y: state.player.y };
          case Direction.RIGHT:
            return { x: state.player.x + 1, y: state.player.y };
          default:
            return { x: state.player.x, y: state.player.y };
        }
      })();

      const enemyAtTarget = getEnemyAtPosition(state.enemiesRef.current, nextPosition.x, nextPosition.y);

      if (enemyAtTarget) {
        const damageResult = resolvePlayerDamage({
          player: { ...state.player, direction },
          damage: enemyAtTarget.damage,
          currentTime,
          invincibleDuration: COMBAT_CONFIG.invincibleDuration,
          sourceEnemy: enemyAtTarget,
          map: state.mapRef.current,
          enemies: state.enemiesRef.current,
          walls: state.wallsRef.current,
        });
        if (damageResult.tookDamage) {
          state.setCombatState(prev => ({ ...prev, lastDamageAt: currentTime }));
          playPlayerDamageSound();
        }
        state.setPlayer(damageResult.player);
        return;
      }

      // 移動先に特殊壁があれば発見済みにする
      const wallAtTarget = getWallAt(state.wallsRef.current, nextPosition.x, nextPosition.y);
      if (wallAtTarget && wallAtTarget.state === WallState.INTACT) {
        const updatedWalls = state.wallsRef.current.map(w =>
          w.x === wallAtTarget.x && w.y === wallAtTarget.y ? revealWall(w) : w
        );
        state.setWalls(updatedWalls);
      }

      const newPlayer = movePlayer(state.player, direction, state.map, state.wallsRef.current);
      state.setPlayer(newPlayer);

      // 移動成功/失敗の効果音
      if (newPlayer.x !== state.player.x || newPlayer.y !== state.player.y) {
        playMoveStepSound();
      } else {
        playWallBumpSound();
      }

      // 探索状態を更新
      state.setMapState(prev => ({
        ...prev,
        exploration: updateExploration(prev.exploration, newPlayer, state.map),
      }));

      // ゴール判定
      if (isGoal(state.map, newPlayer.x, newPlayer.y)) {
        if (canGoal(newPlayer)) {
          playDoorOpenSound();

          if (isFinalStage(state.currentStage)) {
            // 最終ステージクリア → タイマー停止・評価計算・記録保存
            const now = Date.now();
            const stoppedTimer = stopTimer(state.timer, now);
            const elapsed = getElapsedTime(stoppedTimer, now);
            const rating = calculateRating(elapsed);

            state.setClearTime(elapsed);
            state.setClearRating(rating);
            state.setTimer(stoppedTimer);

            const record = createRecord(elapsed, rating, state.selectedClass);
            record.stagesCleared = state.currentStage;
            const { isNewBest: newBest } = saveRecord(record);
            state.setIsNewBest(newBest);

            state.setScreen(ScreenState.FINAL_CLEAR);
          } else {
            // 中間ステージクリア → タイマー一時停止・ステージクリア画面へ
            const now = Date.now();
            state.setTimer(prev => pauseTimer(prev, now));
            state.setScreen(ScreenState.STAGE_CLEAR);
          }
        } else {
          state.setShowKeyRequiredMessage(true);
          setTimeout(() => state.setShowKeyRequiredMessage(false), 2000);
        }
      }
    },
    [state]
  );

  const handleTurn = useCallback(
    (direction: (typeof Direction)[keyof typeof Direction]) => {
      if (state.isGameOver) return;
      state.setPlayer(prev => updatePlayerDirection(prev, direction));
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [state.isGameOver, state.setPlayer]
  );

  const handleAttack = useCallback(() => {
    if (state.isGameOver || state.showLevelUpModal) return;
    const currentTime = Date.now();
    const beforeEnemies = state.enemiesRef.current;
    const currentWalls = state.wallsRef.current;
    const result = playerAttack(state.playerRef.current, beforeEnemies, state.mapRef.current, currentTime, currentWalls);

    if (result.didAttack) {
      // 攻撃振り音（攻撃するたびに鳴る）
      playAttackSwingSound();
      state.setCombatState(prev => ({ ...prev, lastAttackAt: currentTime }));

      // 敵にダメージを与えたかチェック
      const damagedEnemy = result.enemies.find(e => {
        const before = beforeEnemies.find(b => b.id === e.id);
        return before && e.hp < before.hp;
      });

      if (damagedEnemy) {
        // 敵被弾音
        playEnemyDamageSound();
        // フローティングダメージ表示
        const before = beforeEnemies.find(b => b.id === damagedEnemy.id);
        if (before) {
          const dmg = before.hp - damagedEnemy.hp;
          floatingTextManagerRef.current.addText(
            `${dmg}`,
            damagedEnemy.x,
            damagedEnemy.y,
            dmg >= result.player.stats.attackPower * 2 ? FloatingTextType.CRITICAL : FloatingTextType.DAMAGE,
            currentTime
          );
        }
      }

      if (result.attackPosition) {
        state.setAttackEffect({ position: result.attackPosition, until: currentTime + 150 });
        if (!damagedEnemy && !result.hitWall) {
          // 空振り音（敵にも壁にもヒットしなかった）
          playAttackMissSound();
        }
      } else {
        state.setAttackEffect(undefined);
      }
    }

    if (result.walls) {
      // 壁破壊チェック: 壁が BROKEN 状態に変わったか
      const wallBroken = result.walls.some(w => {
        const before = currentWalls.find(bw => bw.x === w.x && bw.y === w.y);
        return before && before.state !== WallState.BROKEN && w.state === WallState.BROKEN;
      });
      if (wallBroken) {
        playWallBreakSound();
      }
      state.setWalls(result.walls);
    }

    // 新たに死亡した敵を特定（既に isDying の敵は除外）
    const newlyKilledEnemies = result.enemies.filter(e => e.hp <= 0 && !e.isDying);

    // 死亡した敵を isDying にマーク（即削除ではなくアニメーション表示のため保持）
    const updatedEnemiesWithDying = result.enemies.map(enemy => {
      if (enemy.hp <= 0 && !enemy.isDying) {
        return { ...enemy, isDying: true, deathStartTime: currentTime };
      }
      return enemy;
    });
    const survivingEnemies = updatedEnemiesWithDying.filter(enemy => enemy.hp > 0 || enemy.isDying);

    let updatedPlayer = result.player;
    let updatedItems = state.itemsRef.current;

    if (newlyKilledEnemies.length > 0) {
      const killedBoss = newlyKilledEnemies.some(e =>
        e.type === EnemyType.BOSS || e.type === EnemyType.MINI_BOSS || e.type === EnemyType.MEGA_BOSS
      );
      if (killedBoss) {
        playBossKillSound();
        // ボス撃破エフェクト
        const boss = newlyKilledEnemies.find(e =>
          e.type === EnemyType.BOSS || e.type === EnemyType.MINI_BOSS || e.type === EnemyType.MEGA_BOSS
        );
        if (boss) {
          effectQueueRef.current.push({ type: EffectType.BOSS_KILL, x: boss.x, y: boss.y });
        }
      } else {
        // コンボSEピッチ変化
        const comboCount = comboStateRef.current.count + newlyKilledEnemies.length;
        playEnemyKillSoundWithPitch(comboCount);
      }

      // コンボ更新 + 敵撃破エフェクト
      for (const enemy of newlyKilledEnemies) {
        comboStateRef.current = registerKill(comboStateRef.current, currentTime);
        const combo = getComboMultiplier(comboStateRef.current);
        effectQueueRef.current.push({
          type: EffectType.ENEMY_DEATH,
          x: enemy.x,
          y: enemy.y,
          enemyType: enemy.type,
          comboMultiplier: combo,
        });
      }

      for (const enemy of newlyKilledEnemies) {
        const deathResult = processEnemyDeath(enemy, idGenerator, Math.random(), Math.random());
        if (deathResult.droppedItem) {
          updatedItems = [...updatedItems, deathResult.droppedItem];
        }
      }

      let addedPointsInLoop = 0;
      for (let i = 0; i < newlyKilledEnemies.length; i++) {
        const killResult = incrementKillCount(updatedPlayer);
        updatedPlayer = killResult.player;

        const effectiveLevel = updatedPlayer.level + state.pendingLevelPointsRef.current + addedPointsInLoop;

        if (effectiveLevel >= state.currentStageConfig.maxLevel) continue;

        if (shouldLevelUp(effectiveLevel, updatedPlayer.killCount)) {
          state.setPendingLevelPoints(prev => prev + 1);
          addedPointsInLoop++;
          playLevelUpSound();
          // レベルアップエフェクト（螺旋パーティクル + 金色フラッシュ）
          effectQueueRef.current.push({ type: EffectType.LEVEL_UP, x: updatedPlayer.x, y: updatedPlayer.y });
          // レベルアップテキスト表示
          const nextLevel = effectiveLevel + 1;
          floatingTextManagerRef.current.addText('LEVEL UP!', updatedPlayer.x, updatedPlayer.y - 1, FloatingTextType.INFO, currentTime);
          floatingTextManagerRef.current.addText(`Lv.${nextLevel}`, updatedPlayer.x, updatedPlayer.y - 0.5, FloatingTextType.COMBO, currentTime + 200);
        }
      }
    }

    state.setPlayer(updatedPlayer);
    state.setEnemies(survivingEnemies);
    state.setItems(updatedItems);
  }, [state]);

  // 画面に応じたコンテンツをレンダリング
  return (
    <PageContainer>
      {state.screen === ScreenState.TITLE && (
        <TitleScreen
          onStart={state.handleStartGame}
          audioSettings={state.audioSettings}
          showAudioSettings={state.showAudioSettings}
          isAudioReady={state.isAudioReady}
          onAudioSettingsToggle={state.handleAudioSettingsToggle}
          onMasterVolumeChange={state.handleMasterVolumeChange}
          onSeVolumeChange={state.handleSeVolumeChange}
          onBgmVolumeChange={state.handleBgmVolumeChange}
          onToggleMute={state.handleToggleMute}
          onTapToStart={state.handleEnableAudio}
        />
      )}
      {state.screen === ScreenState.CLASS_SELECT && <ClassSelectScreen onSelect={state.handleClassSelect} />}
      {state.screen === ScreenState.PROLOGUE && <PrologueScreen onSkip={state.handleSkipPrologue} />}
      {(state.screen === ScreenState.GAME || state.screen === ScreenState.DYING) && (
        <>
          <GameScreen
            map={state.map}
            player={state.player}
            enemies={state.enemies}
            items={state.items}
            traps={state.traps}
            walls={state.walls}
            mapState={state.mapState}
            goalPos={state.goalPos}
            debugState={state.debugState}
            onMove={handleMove}
            onTurn={handleTurn}
            onAttack={handleAttack}
            onMapToggle={handleMapToggle}
            onDebugToggle={handleDebugToggle}
            attackEffect={state.attackEffect}
            lastDamageAt={state.combatState.lastDamageAt}
            timer={state.timer}
            showHelp={state.showHelp}
            onHelpToggle={state.handleHelpToggle}
            showKeyRequiredMessage={state.showKeyRequiredMessage}
            pendingLevelPoints={state.pendingLevelPoints}
            onOpenLevelUpModal={handleOpenLevelUpModal}
            effectQueueRef={effectQueueRef}
            floatingTextManagerRef={floatingTextManagerRef}
            comboStateRef={comboStateRef}
            isDying={state.screen === ScreenState.DYING}
            currentStage={state.currentStage}
            maxLevel={state.currentStageConfig.maxLevel}
            stageRewards={state.stageRewards}
          />
          {state.showLevelUpModal && state.pendingLevelPoints > 0 && (
            <LevelUpOverlayComponent
              player={state.player}
              pendingPoints={state.pendingLevelPoints}
              onChoose={handleLevelUpChoice}
              onClose={handleCloseLevelUpModal}
            />
          )}
        </>
      )}
      {state.screen === ScreenState.STAGE_CLEAR && (
        <StageClearScreen
          stage={state.currentStage}
          playerLevel={state.player.level}
          playerHp={state.player.hp}
          playerMaxHp={state.player.maxHp}
          onNext={state.handleStageClearNext}
        />
      )}
      {state.screen === ScreenState.STAGE_STORY && (
        <StageStoryScreen
          story={getStageStory(state.currentStage)}
          onNext={state.handleStageStoryNext}
        />
      )}
      {state.screen === ScreenState.STAGE_REWARD && (
        <StageRewardScreen
          onSelect={state.handleRewardSelect}
          canChoose={state.canChooseStageReward}
        />
      )}
      {state.screen === ScreenState.FINAL_CLEAR && (
        <FinalClearScreen
          onRetry={state.handleRetry}
          onBackToTitle={state.handleBackToTitle}
          clearTime={state.clearTime}
          rating={state.clearRating}
          isNewBest={state.isNewBest}
        />
      )}
      {state.screen === ScreenState.GAME_OVER && (
        <GameOverScreen onRetry={state.handleGameOverRetry} onBackToTitle={state.handleBackToTitle} />
      )}
    </PageContainer>
  );
};

export default IpnePage;
