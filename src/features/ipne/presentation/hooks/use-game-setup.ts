/**
 * ゲームセットアップフック
 * マップ生成・プレイヤー初期化・敵スポーン・ギミック配置を管理
 */
import { useCallback, useRef } from 'react';
import { createMapWithRooms } from '../../domain/services/map-service';
import { createPlayer } from '../../domain/entities/player';
import { findStartPosition, findGoalPosition } from '../../domain/services/goal-service';
import { GameMap, Room, AutoMapState, Position } from '../../domain/types/world';
import { Player, PlayerClassValue } from '../../domain/types/player';
import { Enemy, EnemyType } from '../../domain/types/enemy';
import { Item, ItemType } from '../../domain/types/items';
import { SkillEffect } from '../../domain/types/skill';
import { SurveyPoint } from '../../domain/types/survey';
import { placeSurveyPoints } from '../../domain/services/survey-placement';
import type { SurveyNotice } from '../screens/SurveyNotice';
import { Trap, Wall } from '../../domain/types/gimmicks';
import { initExploration, updateExploration } from '../../application/use-cases/auto-mapping';
import { loadKnownRecords } from '../../infrastructure/storage/record-storage';
import { createMapHints } from '../../application/use-cases/map-clues';
import { spawnEnemies, spawnEnemiesForStage } from '../../application/use-cases/enemy-spawner';
import { spawnItems } from '../../domain/entities/item';
import { placeGimmicks } from '../../domain/services/gimmick-placement/gimmick-placement';
import { CombatState } from '../../domain/types/game-state';
import { createTimer, startTimer, resumeTimer } from '../../application/services/timer-service';
import { GameTimer } from '../../domain/types/feedback';
import { StageNumber, StageConfig } from '../../domain/types/stage';
import { getStageConfig } from '../../domain/config/stage-config';
import type { SequentialIdGenerator } from '../../infrastructure/id/sequential-id-generator';
import { ClockProvider } from '../../domain/ports/clock-provider';
import { MathRandomProvider } from '../../infrastructure/random/random-provider';

const randomProvider = new MathRandomProvider();

export interface GameSetupSetters {
  setMap: (map: GameMap) => void;
  setPlayer: (player: Player | ((prev: Player) => Player)) => void;
  setEnemies: (enemies: Enemy[] | ((prev: Enemy[]) => Enemy[])) => void;
  setItems: (items: Item[] | ((prev: Item[]) => Item[])) => void;
  setTraps: (traps: Trap[] | ((prev: Trap[]) => Trap[])) => void;
  setWalls: (walls: Wall[] | ((prev: Wall[]) => Wall[])) => void;
  setPendingLevelPoints: (points: number | ((prev: number) => number)) => void;
  setIsGameOver: React.Dispatch<React.SetStateAction<boolean>>;
  setCombatState: React.Dispatch<React.SetStateAction<CombatState>>;
  setAttackEffect: React.Dispatch<React.SetStateAction<{ position: Position; until: number } | undefined>>;
  setSkillEffect: React.Dispatch<React.SetStateAction<SkillEffect | undefined>>;
  setSurveyPoints: (points: SurveyPoint[]) => void;
  setSurveyNotice: React.Dispatch<React.SetStateAction<SurveyNotice | undefined>>;
  setGoalPos: React.Dispatch<React.SetStateAction<{ x: number; y: number }>>;
  setMapState: React.Dispatch<React.SetStateAction<AutoMapState>>;
  setTimer: React.Dispatch<React.SetStateAction<GameTimer>>;
  setShowHelp: React.Dispatch<React.SetStateAction<boolean>>;
  setClearTime: React.Dispatch<React.SetStateAction<number>>;
  setIsNewBest: React.Dispatch<React.SetStateAction<boolean>>;
  setShowLevelUpModal: React.Dispatch<React.SetStateAction<boolean>>;
}

/**
 * ゲームセットアップフック
 */
export function useGameSetup(setters: GameSetupSetters, clock: ClockProvider, idGenerator: SequentialIdGenerator) {
  const roomsRef = useRef<Room[]>([]);

  const setupGameState = useCallback((
    newMap: GameMap,
    rooms: Room[],
    playerClass: PlayerClassValue,
    stageConfig?: StageConfig,
    existingPlayer?: Player,
    existingTimer?: GameTimer,
  ) => {
    // ステージ開始時にIDカウンタをリセット
    idGenerator.reset();

    const startPos = findStartPosition(newMap);
    const goal = findGoalPosition(newMap);
    if (!startPos || !goal) return;

    setters.setMap(newMap);
    setters.setGoalPos(goal);

    // プレイヤー初期化またはステージ間引き継ぎ
    if (existingPlayer) {
      setters.setPlayer({
        ...existingPlayer,
        x: startPos.x, y: startPos.y,
        hasKey: false, isInvincible: false,
        invincibleUntil: 0, attackCooldownUntil: 0,
        slowedUntil: 0, lastRegenAt: 0,
        // 気力・調査記録・調査の成果は、次のステージへ持ち越す
        dashUntil: 0, dashCooldownUntil: 0, evadeUntil: 0, focusUntil: 0,
      });
    } else {
      setters.setPlayer({ ...createPlayer(startPos.x, startPos.y, playerClass), knownRecords: loadKnownRecords() });
    }

    setters.setIsGameOver(false);
    setters.setPendingLevelPoints(0);
    setters.setShowLevelUpModal(false);
    setters.setCombatState({ lastAttackAt: 0, lastDamageAt: 0 });
    setters.setAttackEffect(undefined);
    setters.setSkillEffect(undefined);
    setters.setSurveyNotice(undefined);

    // タイマー初期化
    if (existingTimer) {
      setters.setTimer(resumeTimer(existingTimer, clock.now()));
    } else {
      setters.setTimer(startTimer(createTimer(), clock.now()));
    }
    setters.setShowHelp(false);
    setters.setClearTime(0);
    setters.setIsNewBest(false);

    roomsRef.current = rooms;

    // 敵スポーン
    const spawnedEnemies = stageConfig
      ? spawnEnemiesForStage(rooms, startPos, goal, stageConfig, idGenerator, randomProvider)
      : spawnEnemies(rooms, startPos, goal, idGenerator, randomProvider);
    const spawnedItems = spawnItems(rooms, spawnedEnemies, [startPos, goal], idGenerator, randomProvider, goal, !stageConfig?.isKeyHeldByGuardian);
    setters.setEnemies(spawnedEnemies);
    setters.setItems(spawnedItems);

    // ギミック配置
    const gimmickConfig = stageConfig?.gimmicks;
    const gimmickResult = placeGimmicks(rooms, newMap, [startPos, goal], idGenerator, randomProvider, gimmickConfig, startPos, goal);
    setters.setTraps(gimmickResult.traps);
    setters.setWalls(gimmickResult.walls);

    setters.setSurveyPoints(stageConfig ? placeSurveyPoints({
      rooms, map: newMap, start: startPos,
      avoidedRoomsWith: [
        goal,
        ...spawnedItems.filter(({ type }) => type === ItemType.KEY),
        ...spawnedEnemies.filter(({ type }) => type === EnemyType.BOSS || type === EnemyType.MEGA_BOSS),
      ],
      occupied: [...gimmickResult.traps, ...spawnedItems, ...spawnedEnemies],
      count: stageConfig.survey.points,
      hasDecoy: stageConfig.feature === 'decoy',
    }, randomProvider) : []);

    // マップ探索状態初期化
    const exploration = initExploration(newMap[0].length, newMap.length);
    const updatedExploration = updateExploration(exploration, startPos, newMap);
    setters.setMapState({
      exploration: updatedExploration,
      landmarks: [],
      hints: createMapHints(startPos, spawnedItems, spawnedEnemies),
      isMapVisible: true,
      isFullScreen: false,
    });

  }, [setters, clock, idGenerator]);

  const initStage = useCallback((
    stage: StageNumber,
    playerClass: PlayerClassValue,
    existingPlayer?: Player,
    existingTimer?: GameTimer,
  ) => {
    const stageConfig = getStageConfig(stage);
    const result = createMapWithRooms(stageConfig.maze, randomProvider);
    setupGameState(result.map, result.rooms, playerClass, stageConfig, existingPlayer, existingTimer);
  }, [setupGameState]);

  return { setupGameState, initStage, roomsRef };
}
