/**
 * プレイヤーの操作（移動・向き・攻撃）フック
 *
 * 操作の結果を状態・音・演出に反映する。
 */
import { useCallback } from 'react';
import {
  movePlayer,
  updatePlayerDirection,
  incrementKillCount,
  healOnKill,
} from '../../domain/entities/player';
import { isGoal, canGoal } from '../../domain/services/goal-service';
import { Direction } from '../../domain/types/world';
import type { DirectionValue, Position } from '../../domain/types/world';
import { ScreenState } from '../../domain/types/game-state';
import { updateExploration } from '../../application/use-cases/auto-mapping';
import { EnemyType } from '../../domain/types/enemy';
import { playerAttack, COMBAT_CONFIG } from '../../domain/services/combat-service';
import { getEnemyAtPosition } from '../../domain/services/collision-service';
import { processEnemyDeath } from '../../domain/entities/enemy';
import { WallState } from '../../domain/types/gimmicks';
import { shouldLevelUp } from '../../domain/services/progression-service';
import { getWallAt, revealWall } from '../../domain/entities/wall';
import { stopTimer, pauseTimer, getElapsedTime } from '../../application/services/timer-service';
import { createRecord, saveDeepestRecord, saveRecord } from '../../infrastructure/storage/record-storage';
import { calculateRating } from '../../domain/services/ending-service';
import { resolvePlayerDamage } from '../../application/use-cases/resolve-player-damage';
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
} from '../../infrastructure/audio/sound-effect';
import type { EffectEvent } from '../screens/GameModals';
import { EffectType } from '../effects/effect-types';
import { FloatingTextManager, FloatingTextType } from '../effects/floating-text';
import { registerKill, getComboMultiplier } from '../../domain/services/combo-service';
import { isFinalStage } from '../../domain/config/stage-config';
import type { GameState } from './use-game-state';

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
  floatingTextManagerRef: React.MutableRefObject<FloatingTextManager>
) => {
  const { comboStateRef } = state;
  // 倒れる演出の間や、手前に別の画面が開いている間は操作を受け付けない
  const canAct = state.screen === ScreenState.GAME && !state.isPaused;

  // プレイヤー移動ハンドラー
  const handleMove = useCallback(
    (direction: DirectionValue) => {
      if (!canAct) return;

      const currentTime = state.clock.now();
      // 描画時点の状態から書き戻すと、その間に拾った鍵や受けたダメージが消えるため、最新の状態を使う
      const player = state.playerRef.current;
      const nextPosition = getNextPosition(player, direction);

      const enemyAtTarget = getEnemyAtPosition(state.enemiesRef.current, nextPosition.x, nextPosition.y);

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

      // 移動先に特殊壁があれば発見済みにする
      const wallAtTarget = getWallAt(state.wallsRef.current, nextPosition.x, nextPosition.y);
      if (wallAtTarget && wallAtTarget.state === WallState.INTACT) {
        const updatedWalls = state.wallsRef.current.map(w =>
          w.x === wallAtTarget.x && w.y === wallAtTarget.y ? revealWall(w) : w
        );
        state.setWalls(updatedWalls);
      }

      const newPlayer = movePlayer(player, direction, state.map, state.wallsRef.current);
      state.setPlayer(newPlayer);

      // 移動成功/失敗の効果音
      if (newPlayer.x !== player.x || newPlayer.y !== player.y) {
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
            const now = state.clock.now();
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
            saveDeepestRecord(state.selectedClass, {
              stage: state.currentStage,
              level: newPlayer.level,
              killCount: newPlayer.killCount,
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
    },
    [state, canAct]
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
    const currentTime = state.clock.now();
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
        const deathResult = processEnemyDeath(
          enemy, state.idGenerator, Math.random(), Math.random(), comboStateRef.current.count
        );
        if (deathResult.droppedItem) {
          updatedItems = [...updatedItems, deathResult.droppedItem];
        }
      }

      let addedPointsInLoop = 0;
      for (const { type } of newlyKilledEnemies) {
        const isStageBoss = type === EnemyType.BOSS || type === EnemyType.MEGA_BOSS;
        const killResult = incrementKillCount(updatedPlayer, isStageBoss);
        updatedPlayer = healOnKill(killResult.player);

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
  }, [state, canAct, comboStateRef, effectQueueRef, floatingTextManagerRef]);

  return { handleMove, handleTurn, handleAttack };
};
