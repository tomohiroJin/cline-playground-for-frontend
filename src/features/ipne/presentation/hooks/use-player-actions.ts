/**
 * プレイヤーの操作（移動・向き・攻撃）フック
 *
 * 操作の結果を状態・音・演出に反映する。
 */
import { useCallback } from 'react';
import { movePlayer, updatePlayerDirection } from '../../domain/entities/player';
import { isEnemyAlive } from '../../domain/entities/enemy';
import { getWallAt, revealWall } from '../../domain/entities/wall';
import { isGoal, canGoal } from '../../domain/services/goal-service';
import { Direction } from '../../domain/types/world';
import type { DirectionValue, Position } from '../../domain/types/world';
import type { Enemy } from '../../domain/types/enemy';
import type { Player } from '../../domain/types/player';
import { ScreenState } from '../../domain/types/game-state';
import { Wall, WallState } from '../../domain/types/gimmicks';
import { updateExploration } from '../../application/use-cases/auto-mapping';
import { AttackOutcome, resolveAttackOutcome } from '../../application/use-cases/resolve-attack-outcome';
import { resolvePlayerDamage } from '../../application/use-cases/resolve-player-damage';
import { resolveArrival } from '../../application/use-cases/resolve-arrival';
import type { GameTickEffect } from '../../application/engine/tick-game-state';
import { isStaggered } from '../../domain/policies/enemy-ai/attack-state';
import { playerAttack, COMBAT_CONFIG } from '../../domain/services/combat-service';
import { getEnemyAtPosition } from '../../domain/services/collision-service';
import { dashPlayer } from '../../domain/services/dash-service';
import { canUseSkill, executeSkill, SKILLS } from '../../domain/services/skill-service';
import { stopTimer, pauseTimer, getElapsedTime } from '../../application/services/timer-service';
import { createRecord, saveDeepestRecord, saveRecord } from '../../infrastructure/storage/record-storage';
import { MathRandomProvider } from '../../infrastructure/random/random-provider';
import { calculateRating, getRatedTime } from '../../domain/services/ending-service';
import {
  playPlayerDamageSound,
  playMoveStepSound,
  playWallBumpSound,
  playAttackSwingSound,
  playAttackMissSound,
  playDashSound,
  playDoorOpenSound,
  playFocusSound,
  playSkillSound,
  playWallBreakSound,
} from '../../infrastructure/audio/sound-effect';
import type { EffectEvent } from '../screens/GameModals';
import { FloatingTextManager, FloatingTextType } from '../effects/floating-text';
import { isFinalStage } from '../../domain/config/stage-config';
import { showGaugeFilled, showHits, showKills, showLevelUps } from './player-action-feedback';
import type { GameState } from './use-game-state';

const randomProvider = new MathRandomProvider();

/** 斬撃を見せる時間（ms） */
const ATTACK_EFFECT_MS = 150;

const countBroken = (walls: readonly Wall[]): number => walls.filter(({ state }) => state === WallState.BROKEN).length;

/** その向きに1マス進んだ位置 */
const getNextPosition = ({ x, y }: Position, direction: DirectionValue): Position => {
  switch (direction) {
    case Direction.UP:
      return { x, y: y - 1 };
    case Direction.DOWN:
      return { x, y: y + 1 };
    case Direction.LEFT:
      return { x: x - 1, y };
    case Direction.RIGHT:
      return { x: x + 1, y };
    default:
      return { x, y };
  }
};

/** プレイヤーの操作を扱うフック */
export const usePlayerActions = (
  state: GameState,
  effectQueueRef: React.MutableRefObject<EffectEvent[]>,
  floatingTextManagerRef: React.MutableRefObject<FloatingTextManager>,
  /** 品や罠の結果を、音と演出に反映する */
  dispatchTickEffects: (effects: GameTickEffect[]) => void
) => {
  const { comboStateRef } = state;
  // 倒れる演出の間や、手前に別の画面が開いている間は操作を受け付けない
  const canAct = state.screen === ScreenState.GAME && !state.isPaused;

  /** 動いた先で、品・罠・地図・ゴールを確かめる */
  const arriveAt = useCallback((moved: Player, passed: readonly Position[] = []) => {
    const arrival = resolveArrival({
      player: moved, passed, items: state.itemsRef.current, traps: state.trapsRef.current, map: state.mapRef.current,
      pendingLevelPoints: state.pendingLevelPointsRef.current, maxLevel: state.currentStageConfig.maxLevel,
      currentTime: state.clock.now(), invincibleDuration: COMBAT_CONFIG.invincibleDuration, random: randomProvider,
    });
    const arrived = arrival.player;
    if (arrival.effects.length > 0) {
      state.setPlayer(arrived);
      state.setItems(arrival.items);
      state.setTraps(arrival.traps);
      state.setPendingLevelPoints(arrival.pendingLevelPoints);
      dispatchTickEffects(arrival.effects);
    }
    // 倒れたことは、次の更新が知らせる
    if (arrived.hp <= 0) return;

    state.setMapState(prev => ({ ...prev, exploration: updateExploration(prev.exploration, arrived, state.map) }));

    // ゴール判定
    if (isGoal(state.map, arrived.x, arrived.y)) {
      if (canGoal(arrived)) {
        playDoorOpenSound();

        if (isFinalStage(state.currentStage)) {
          // 最終ステージクリア → タイマー停止・評価計算・記録保存
          const now = state.clock.now();
          const stoppedTimer = stopTimer(state.timer, now);
          const elapsed = getElapsedTime(stoppedTimer, now);
          // 表示と記録の時間は実時間のまま、評価だけ調査の寄り道を差し引く
        const rating = calculateRating(getRatedTime(elapsed, arrived.surveyLog.length));

          state.setClearTime(elapsed);
          state.setClearRating(rating);
          state.setTimer(stoppedTimer);

          const record = createRecord(elapsed, rating, state.selectedClass);
          record.stagesCleared = state.currentStage;
          const { isNewBest: newBest } = saveRecord(record);
          state.setIsNewBest(newBest);
          saveDeepestRecord(state.selectedClass, {
            stage: state.currentStage,
            level: arrived.level,
            killCount: arrived.killCount,
            cleared: true,
          });

          // 最後の核を止めたストーリーを挟んでから、最終クリア画面へ進む
          state.setScreen(ScreenState.STAGE_STORY);
        } else {
          // 中間ステージクリア → タイマー一時停止・ステージクリア画面へ
          const now = state.clock.now();
          state.setTimer(prev => pauseTimer(prev, now));
          state.setScreen(ScreenState.STAGE_CLEAR);
        }
      } else {
        state.setShowKeyRequiredMessage(true);
        setTimeout(() => state.setShowKeyRequiredMessage(false), 2000);
      }
    }
  }, [state, dispatchTickEffects]);

  /** 特殊壁に触れたら、発見済みにする */
  const revealWallAt = useCallback(({ x, y }: Position) => {
    const touched = getWallAt(state.wallsRef.current, x, y);
    if (touched?.state !== WallState.INTACT) return;
    state.setWalls(state.wallsRef.current.map(wall => (wall.x === x && wall.y === y ? revealWall(wall) : wall)));
  }, [state]);

  /** 攻撃や技で敵に与えた結果を、状態・音・演出に反映する */
  const applyAttackOutcome = useCallback((attacker: Player, after: Enemy[], now: number, fillsGauge: boolean): AttackOutcome => {
    const outcome = resolveAttackOutcome({
      player: attacker, before: state.enemiesRef.current, after, items: state.itemsRef.current,
      combo: comboStateRef.current, pendingLevelPoints: state.pendingLevelPointsRef.current,
      maxLevel: state.currentStageConfig.maxLevel, now, random: randomProvider, idGenerator: state.idGenerator, fillsGauge,
    });
    const targets = { effectQueue: effectQueueRef.current, floatingTexts: floatingTextManagerRef.current, now };
    showHits(outcome, targets);
    showKills(outcome, targets);
    showLevelUps(outcome, targets);
    showGaugeFilled(attacker, outcome.player, canUseSkill, targets);

    comboStateRef.current = outcome.combo;
    state.setPlayer(outcome.player);
    state.setEnemies(outcome.enemies);
    state.setItems(outcome.items);
    if (outcome.levelUps.length > 0) state.setPendingLevelPoints(outcome.pendingLevelPoints);
    return outcome;
  }, [state, comboStateRef, effectQueueRef, floatingTextManagerRef]);

  // プレイヤー移動ハンドラー
  const handleMove = useCallback(
    (direction: DirectionValue) => {
      if (!canAct) return;

      const currentTime = state.clock.now();
      // 描画時点の状態から書き戻すと、その間に拾った鍵や受けたダメージが消えるため、最新の状態を使う
      const player = state.playerRef.current;
      const nextPosition = getNextPosition(player, direction);

      // 倒れる演出の途中の敵には、触れても傷つかない
      const enemyAtTarget = getEnemyAtPosition(
        state.enemiesRef.current.filter(isEnemyAlive), nextPosition.x, nextPosition.y
      );

      // ひるんだ敵には、触れても傷つかない（すぐ攻められるように、そちらを向く）
      if (enemyAtTarget && isStaggered(enemyAtTarget, currentTime)) {
        state.setPlayer(updatePlayerDirection(player, direction));
        return;
      }

      if (enemyAtTarget) {
        const damageResult = resolvePlayerDamage({
          player: { ...player, direction },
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

      revealWallAt(nextPosition);

      const newPlayer = movePlayer(player, direction, state.map, state.wallsRef.current);
      state.setPlayer(newPlayer);

      // 移動成功/失敗の効果音
      if (newPlayer.x !== player.x || newPlayer.y !== player.y) {
        playMoveStepSound();
      } else {
        playWallBumpSound();
      }
      arriveAt(newPlayer);
    },
    [state, canAct, arriveAt, revealWallAt]
  );

  const handleTurn = useCallback(
    (direction: DirectionValue) => {
      if (!canAct) return;
      state.setPlayer(prev => updatePlayerDirection(prev, direction));
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [canAct, state.setPlayer]
  );

  const handleAttack = useCallback(() => {
    if (!canAct) return;
    const now = state.clock.now();
    const walls = state.wallsRef.current;
    const result = playerAttack(state.playerRef.current, state.enemiesRef.current, state.mapRef.current, now, walls);
    if (!result.didAttack) return;

    playAttackSwingSound();
    state.setCombatState(prev => ({ ...prev, lastAttackAt: now }));
    state.setAttackEffect(result.attackPosition && { position: result.attackPosition, until: now + ATTACK_EFFECT_MS });

    const { hits } = applyAttackOutcome(result.player, result.enemies, now, true);
    if (result.attackPosition && hits.length === 0 && !result.hitWall) playAttackMissSound();
    if (result.walls) {
      if (countBroken(result.walls) > countBroken(walls)) playWallBreakSound();
      state.setWalls(result.walls);
    }
  }, [state, canAct, applyAttackOutcome]);

  /** 回避。押している方向があればそちらへ、なければ向いている方向へ動く */
  const handleDash = useCallback((heldDirection?: DirectionValue) => {
    if (!canAct) return;
    const now = state.clock.now();
    const player = state.playerRef.current;
    const direction = heldDirection ?? player.direction;
    const result = dashPlayer(player, direction, state.enemiesRef.current, state.mapRef.current, now, state.wallsRef.current);
    if (!result.didDash) return;

    playDashSound();
    if (result.isFocused) {
      playFocusSound();
      const targets = { effectQueue: effectQueueRef.current, floatingTexts: floatingTextManagerRef.current, now };
      targets.floatingTexts.addText('見切り！', player.x, player.y - 0.5, FloatingTextType.CRITICAL, now);
      showGaugeFilled(player, result.player, canUseSkill, targets);
    }
    state.setPlayer(result.player);
    state.setEnemies(result.enemies);
    if (result.path.length === 0) revealWallAt(getNextPosition(player, direction));
    else arriveAt(result.player, result.path.slice(0, -1));
  }, [state, canAct, arriveAt, revealWallAt, effectQueueRef, floatingTextManagerRef]);

  /** 職業技（気力が満タンのときだけ出る） */
  const handleSkill = useCallback(() => {
    if (!canAct) return;
    const now = state.clock.now();
    const player = state.playerRef.current;
    const result = executeSkill(player, state.enemiesRef.current, state.mapRef.current, now, state.wallsRef.current);
    if (!result.effect) return;

    playSkillSound();
    floatingTextManagerRef.current.addText(SKILLS[player.playerClass].name, player.x, player.y - 1, FloatingTextType.COMBO, now);
    state.setSkillEffect(result.effect);
    const { player: used } = applyAttackOutcome(result.player, result.enemies, now, false);
    if (used.x === player.x && used.y === player.y) return;
    const landing = result.effect.tiles.findIndex(({ x, y }) => x === used.x && y === used.y);
    arriveAt(used, result.effect.tiles.slice(0, landing));
  }, [state, canAct, applyAttackOutcome, arriveAt, floatingTextManagerRef]);

  return { handleMove, handleTurn, handleAttack, handleDash, handleSkill };
};
