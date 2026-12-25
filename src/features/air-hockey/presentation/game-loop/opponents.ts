/**
 * 1P 以外のマレットを、モードに合わせて人か CPU の AI で動かす
 */
import { cpuAi } from '../../domain/ai';
import { getPlayerZone } from '../../domain/constants';
import { resolveMalletMalletOverlaps } from '../../domain/entities';
import { getAllMallets, updateExtraMalletAI, type MalletEntry } from '../../domain/pair-match-logic';
import {
  AI_BEHAVIOR_PRESETS,
  buildAllyAiConfig,
  buildFreeBattleAiConfig,
  type AiBehaviorConfig,
} from '../../domain/story-balance';
import type { GameState, PlayerSlot } from '../../domain/types';
import { GAMEPAD_INDEX } from '../../infrastructure/device/gamepad';
import type { GameLoopContext } from './context';
import { applyAllyKeys, applyGamepad, applyMultiTouch, applyOpponentKeys } from './human-input';

const SLOT_BY_SIDE: Record<MalletEntry['side'], PlayerSlot> = {
  player: 'player1',
  ally: 'player2',
  cpu: 'player3',
  enemy: 'player4',
};

/** CPU が負けている点差（AI の適応に使う） */
const getCpuDeficit = ({ refs }: GameLoopContext): number =>
  Math.max(0, refs.scoreRef.current.p - refs.scoreRef.current.c);

const moveCpu = (loop: GameLoopContext, game: GameState, aiConfig: AiBehaviorConfig, now: number): void => {
  const update = cpuAi.updateWithBehavior(Math.random, game, aiConfig, now, loop.consts, getCpuDeficit(loop));
  if (!update) return;
  game.cpu = update.cpu;
  game.cpuTarget = update.cpuTarget;
  game.cpuTargetTime = update.cpuTargetTime;
  game.cpuStuckTimer = update.cpuStuckTimer;
};

/** 味方（P2）を AI で動かす（座標を反転して、下半分に合わせる） */
const moveAlly = (loop: GameLoopContext, game: GameState, config: AiBehaviorConfig, now: number): void => {
  if (!game.ally) return;
  const result = updateExtraMalletAI(
    game,
    game.ally,
    { target: game.allyTarget ?? null, targetTime: game.allyTargetTime ?? 0, stuckTimer: game.allyStuckTimer ?? 0 },
    {
      updateFn: cpuAi.updateWithBehavior.bind(cpuAi, Math.random),
      config, now, consts: loop.consts, scoreDiff: getCpuDeficit(loop), team: 'player',
    }
  );
  if (!result) return;
  game.ally = result.mallet;
  game.allyTarget = result.aiState.target;
  game.allyTargetTime = result.aiState.targetTime;
  game.allyStuckTimer = result.aiState.stuckTimer;
};

/** 敵の2人目（P4）を AI で動かす */
const moveEnemy = (loop: GameLoopContext, game: GameState, config: AiBehaviorConfig, now: number): void => {
  if (!game.enemy) return;
  const result = updateExtraMalletAI(
    game,
    game.enemy,
    { target: game.enemyTarget ?? null, targetTime: game.enemyTargetTime ?? 0, stuckTimer: game.enemyStuckTimer ?? 0 },
    {
      updateFn: cpuAi.updateWithBehavior.bind(cpuAi, Math.random),
      config, now, consts: loop.consts, scoreDiff: getCpuDeficit(loop), team: 'cpu',
    }
  );
  if (!result) return;
  game.enemy = result.mallet;
  game.enemyTarget = result.aiState.target;
  game.enemyTargetTime = result.aiState.targetTime;
  game.enemyStuckTimer = result.aiState.stuckTimer;
};

const movePairMatch = (loop: GameLoopContext, game: GameState, now: number): void => {
  const { config, consts } = loop;
  const { difficulty, allyCharacterId, enemyCharacter1Id, enemyCharacter2Id } = config;
  const isAllyHuman = config.allyControlType === 'human';

  applyMultiTouch(loop, game, isAllyHuman ? game.ally : undefined);
  if (isAllyHuman && game.ally) applyAllyKeys(loop, game.ally);

  const cpuConfig = config.aiConfig
    ?? (enemyCharacter1Id ? buildFreeBattleAiConfig(difficulty, enemyCharacter1Id) : AI_BEHAVIOR_PRESETS[difficulty]);
  if (config.enemy1ControlType === 'human') {
    applyGamepad(game.cpu, GAMEPAD_INDEX.P3, 'player3', consts);
  } else {
    moveCpu(loop, game, cpuConfig, now);
  }

  if (!isAllyHuman) {
    moveAlly(loop, game, allyCharacterId ? buildAllyAiConfig(difficulty, allyCharacterId) : cpuConfig, now);
  }

  if (game.enemy && config.enemy2ControlType === 'human') {
    applyGamepad(game.enemy, GAMEPAD_INDEX.P4, 'player4', consts);
  } else {
    moveEnemy(loop, game, enemyCharacter2Id ? buildFreeBattleAiConfig(difficulty, enemyCharacter2Id) : cpuConfig, now);
  }

  // マレット同士の重なりを解消し、それぞれの動ける範囲へ戻す
  const mallets = getAllMallets(game);
  const zones = mallets.map(({ side }) => getPlayerZone(SLOT_BY_SIDE[side], consts));
  resolveMalletMalletOverlaps(mallets, consts.SIZES.MALLET, zones);
};

/** 1P 以外のマレットを動かす */
export const moveOpponents = (loop: GameLoopContext, game: GameState, now: number): void => {
  if (loop.is2v2Mode) {
    movePairMatch(loop, game, now);
  } else if (loop.is2PMode) {
    applyMultiTouch(loop, game, game.cpu);
    applyOpponentKeys(loop, game);
  } else {
    moveCpu(loop, game, loop.config.aiConfig ?? AI_BEHAVIOR_PRESETS[loop.config.difficulty], now);
  }
};
