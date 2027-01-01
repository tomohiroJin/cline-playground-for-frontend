/**
 * ゲーム画面コンポーネント群（統合モジュール）
 * GameScreen をメインコンポーネントとして、GameHUD, GameControls, GameCanvas, GameModals を統合
 */
import React, { useState, useEffect, useRef, useMemo } from 'react';
import { useGameRender } from './use-game-render';
import {
  GameRegion,
} from '../IpnePage.styles';
import { Direction, GameMap, AutoMapState, Position } from '../../domain/types/world';
import { Player } from '../../domain/types/player';
import { Enemy } from '../../domain/types/enemy';
import { Item } from '../../domain/types/items';
import { DebugState } from '../../infrastructure/debug/debug-service';
import { canDash } from '../../domain/services/dash-service';
import { MovementState, INITIAL_MOVEMENT_STATE } from '../../domain/services/movement-service';
import type { SkillEffect } from '../../domain/types/skill';
import type { SurveyPoint } from '../../domain/types/survey';
import { Trap, Wall } from '../../domain/types/gimmicks';
import { StageNumber } from '../../domain/types/stage';
import { GameTimer } from '../../domain/types/feedback';
import { ClockProvider } from '../../domain/ports/clock-provider';
import { EffectManager } from '../effects/effect-manager';
import { DeathEffect } from '../effects/death-effect';
import { FloatingTextManager } from '../effects/floating-text';
import { createBossWarningState } from '../effects/boss-effects';
import type { BossWarningState } from '../effects/boss-effects';
import { SpriteRenderer } from '../sprites/sprite-renderer';
import { getActiveRewardEffects, AfterImageManager } from '../effects/stage-visual';
import { HitStopManager } from '../effects/hit-stop';
import { VisualPositionTracker } from './render/visual-position';

// 分割コンポーネントのインポート
import { GameHUD } from './GameHUD';
import { GameControls } from './GameControls';
import { GameCanvas } from './GameCanvas';
import { SurveyNotice, SurveyNoticeView, TipView } from './SurveyNotice';
import { BossBar } from './BossBar';
import { MiniMap, useMiniMapLayout } from './MiniMap';


const NOOP = () => undefined;
const NO_SURVEY_POINTS: SurveyPoint[] = [];

/**
 * ゲーム画面コンポーネント
 */
export const GameScreen: React.FC<{
  map: GameMap;
  player: Player;
  enemies: Enemy[];
  items: Item[];
  traps: Trap[];
  walls: Wall[];
  mapState: AutoMapState;
  goalPos: { x: number; y: number };
  debugState: DebugState;
  onMove: (direction: (typeof Direction)[keyof typeof Direction]) => void;
  onTurn: (direction: (typeof Direction)[keyof typeof Direction]) => void;
  onAttack: () => void;
  /** 回避する（押している方向があれば渡す） */
  onDash?: (direction?: (typeof Direction)[keyof typeof Direction]) => void;
  /** 職業技を出す */
  onSkill?: () => void;
  surveyPoints?: SurveyPoint[];
  surveyNotice?: SurveyNotice;
  tip?: { text: string; until: number };
  skillEffect?: SkillEffect;
  onMapToggle: () => void;
  onDebugToggle: (option: keyof Omit<DebugState, 'enabled'>) => void;
  attackEffect?: { position: Position; until: number };
  lastDamageAt: number;
  // MVP4追加
  timer: GameTimer;
  showHelp: boolean;
  onHelpToggle: () => void;
  /** ゲーム内の時計（一時停止中は進まない） */
  clock: ClockProvider;
  isPaused: boolean;
  onPauseToggle: () => void;
  // MVP6追加
  showKeyRequiredMessage: boolean;
  // レベルアップポイント制
  pendingLevelPoints: number;
  onOpenLevelUpModal: () => void;
  // エフェクトシステム
  effectQueueRef?: React.MutableRefObject<import('./GameModals').EffectEvent[]>;
  // フローティングテキスト
  floatingTextManagerRef?: React.MutableRefObject<FloatingTextManager>;
  // コンボ状態
  comboStateRef?: React.MutableRefObject<import('../../domain/services/combo-service').ComboState>;
  // 死亡アニメーション中フラグ
  isDying?: boolean;
  // 5ステージ制
  currentStage?: StageNumber;
  maxLevel?: number;
  // ステージ報酬履歴（ステージ進行見た目変化用）
  stageRewards?: import('../../domain/types/stage').StageRewardHistory[];
}> = ({
  map,
  player,
  enemies,
  items,
  traps,
  walls,
  mapState,
  goalPos,
  debugState,
  onMove,
  onTurn,
  onAttack,
  onDash = NOOP,
  onSkill = NOOP,
  surveyPoints = NO_SURVEY_POINTS,
  surveyNotice,
  tip,
  skillEffect,
  onMapToggle,
  onDebugToggle,
  attackEffect,
  lastDamageAt,
  // MVP4追加
  timer,
  showHelp,
  onHelpToggle,
  clock,
  isPaused,
  onPauseToggle,
  // MVP6追加
  showKeyRequiredMessage,
  // レベルアップポイント制
  pendingLevelPoints,
  onOpenLevelUpModal,
  // エフェクトシステム
  effectQueueRef,
  // フローティングテキスト
  floatingTextManagerRef,
  // コンボ状態
  comboStateRef,
  // 死亡アニメーション中フラグ
  isDying = false,
  // 5ステージ制
  currentStage,
  maxLevel = 10,
  // ステージ報酬履歴
  stageRewards = [],
}) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const canvasWrapperRef = useRef<HTMLDivElement>(null);
  const regionRef = useRef<HTMLDivElement>(null);
  const controlsRef = useRef<HTMLDivElement>(null);
  const miniMapLayout = useMiniMapLayout({ regionRef, fieldRef: canvasRef, controlsRef });
  // 小地図が戦場に重なる狭い画面では、地図のボタンが押されるまで出さない
  const [allowsMiniMapOverField, setAllowsMiniMapOverField] = useState(false);
  const isMiniMapMode = mapState.isMapVisible && !mapState.isFullScreen;
  const isMiniMapHeldBack = miniMapLayout?.coversField === true && !allowsMiniMapOverField;
  const handleMapToggle = () => {
    if (isMiniMapMode && isMiniMapHeldBack) setAllowsMiniMapOverField(true);
    else onMapToggle();
  };
  const movementStateRef = useRef<MovementState>(INITIAL_MOVEMENT_STATE);
  const [renderTime, setRenderTime] = useState(0);

  // エフェクトシステム
  const effectManagerRef = useRef(new EffectManager());
  const lastAttackEffectKeyRef = useRef<string | null>(null);
  const lastDamageAtRef = useRef(0);
  // 視覚位置トラッカー（描画位置補間用）
  const visualPositionsRef = useRef(new VisualPositionTracker());
  // ヒットストップマネージャー（打撃の重み演出用）
  const hitStopRef = useRef(new HitStopManager());

  // 死亡エフェクト
  const deathEffectRef = useRef(new DeathEffect());

  // ボスWARNING状態
  const bossWarningRef = useRef<BossWarningState>(createBossWarningState());

  // ステージ開始演出タイムスタンプ
  const stageStartTimeRef = useRef<number>(clock.now());

  // ゲームオーバー遷移タイムスタンプ
  const dyingStartTimeRef = useRef<number>(0);

  // ステージ進行見た目変化
  const afterImageManagerRef = useRef(new AfterImageManager());
  const rewardEffects = useMemo(() => getActiveRewardEffects(stageRewards), [stageRewards]);

  // アニメーション状態管理（Phase 3）
  const playerAttackUntilRef = useRef(0);  // 攻撃アニメーション終了時刻
  const playerDamageUntilRef = useRef(0);  // 被弾フレーム終了時刻

  // スプライトレンダラー（T-02.1）
  const spriteRenderer = useMemo(() => new SpriteRenderer(), []);

  // リサイズ時のスプライトキャッシュクリア
  useEffect(() => {
    const container = canvasWrapperRef.current;
    if (!container || typeof ResizeObserver === 'undefined') return;

    let debounceTimer = 0;
    const observer = new ResizeObserver(() => {
      clearTimeout(debounceTimer);
      debounceTimer = window.setTimeout(() => {
        spriteRenderer.clearCache();
      }, 200);
    });

    observer.observe(container);
    return () => {
      observer.disconnect();
      clearTimeout(debounceTimer);
    };
  }, [spriteRenderer]);

  // 死亡アニメーション開始
  useEffect(() => {
    if (isDying) {
      deathEffectRef.current.start(clock.now());
      dyingStartTimeRef.current = clock.now();
    } else {
      deathEffectRef.current.reset();
    }
  }, [isDying, clock]);

  // ステージ変更時にステージ開始演出をリセット
  useEffect(() => {
    stageStartTimeRef.current = clock.now();
  }, [currentStage, clock]);

  // ステージ遷移時に視覚位置トラッカーとヒットストップを全クリア
  // （新ステージで前ステージの補間位置や凍結状態を偽って持ち越さないため）
  useEffect(() => {
    visualPositionsRef.current.clear();
    hitStopRef.current.clear();
  }, [currentStage]);

  // 点滅表現用の再描画トリガー
  useEffect(() => {
    const interval = setInterval(() => {
      setRenderTime(clock.now());
    }, 100);
    return () => clearInterval(interval);
  }, [clock]);

  // Canvas描画（useGameRender フックへ委譲）
  useGameRender({
    canvasRef, canvasWrapperRef, renderTime, clock, map, player, enemies, items, traps, walls,
    mapState, goalPos, debugState, attackEffect, skillEffect, surveyPoints, lastDamageAt, isDying, currentStage, maxLevel,
    rewardEffects, spriteRenderer, movementStateRef, effectManagerRef, deathEffectRef,
    bossWarningRef, afterImageManagerRef, stageStartTimeRef, dyingStartTimeRef,
    playerAttackUntilRef, playerDamageUntilRef, lastAttackEffectKeyRef, lastDamageAtRef,
    floatingTextManagerRef, comboStateRef, effectQueueRef, visualPositionsRef, hitStopRef,
  });

  const isAttackReady = renderTime >= player.attackCooldownUntil;

  return (
    <GameRegion ref={regionRef} role="region" aria-label="ゲーム画面">
      {/* HUD（ステータス表示、ボタン等） */}
      <GameHUD
        player={player}
        surveyPoints={surveyPoints}
        lastDamageAt={lastDamageAt}
        renderTime={renderTime}
        timer={timer}
        currentStage={currentStage}
        maxLevel={maxLevel}
        pendingLevelPoints={pendingLevelPoints}
        onOpenLevelUpModal={onOpenLevelUpModal}
        onMapToggle={handleMapToggle}
        showHelp={showHelp}
        onHelpToggle={onHelpToggle}
        onPauseToggle={onPauseToggle}
        showKeyRequiredMessage={showKeyRequiredMessage}
      />
      {/* Canvas描画エリア */}
      <GameCanvas
        canvasRef={canvasRef}
        canvasWrapperRef={canvasWrapperRef}
      >
        <BossBar enemies={enemies} player={player} stage={currentStage ?? 1} />
      </GameCanvas>
      <SurveyNoticeView notice={surveyNotice} now={renderTime} />
      <TipView tip={tip} notice={surveyNotice} now={renderTime} />
      {isMiniMapMode && !isMiniMapHeldBack && miniMapLayout && (
        <MiniMap layout={miniMapLayout} map={map} mapState={mapState} player={player} goalPos={goalPos} />
      )}
      {/* コントロール（D-pad、攻撃ボタン、キーボード入力） */}
      <GameControls
        player={player}
        debugState={debugState}
        onMove={onMove}
        onTurn={onTurn}
        onAttack={onAttack}
        onDash={onDash}
        onSkill={onSkill}
        isDashReady={canDash(player, renderTime)}
        onMapToggle={handleMapToggle}
        onHelpToggle={onHelpToggle}
        onPauseToggle={onPauseToggle}
        isPaused={isPaused}
        clock={clock}
        onDebugToggle={onDebugToggle}
        isDying={isDying}
        isAttackReady={isAttackReady}
        movementStateRef={movementStateRef}
        containerRef={controlsRef}
      />
    </GameRegion>
  );
};
