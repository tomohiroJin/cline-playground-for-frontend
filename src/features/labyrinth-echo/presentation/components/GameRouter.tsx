/**
 * 迷宮の残響 - GameRouter
 *
 * フェーズに応じた画面コンポーネントの切り替えを担当する。
 * ビジネスロジックを一切持たない純粋なルーティングコンポーネント。
 */
import type { VictoryReward } from '../../domain/services/reward-service';
import type { ReactNode, CSSProperties } from 'react';
import type { Player } from '../../domain/models/player';
import type { DifficultyDef } from '../../domain/models/difficulty';
import type { MetaState } from '../../domain/models/meta-state';
import type { FxState } from '../../domain/models/unlock';
import type { AudioSettings } from '../../infrastructure/audio/audio-engine';
import type { EndingDef } from '../../domain/models/ending';
import type { PathDef } from '../../domain/constants/path-defs';
import type { FloorMetaDef } from '../../domain/constants/floor-meta';
import type { LogEntry } from '../../domain/models/game-state';
import type { GameEvent } from '../../domain/events/event-utils';
import type { UIPhase } from '../hooks/use-game-orchestrator';
import { getLegacyById } from '../../domain/services/legacy-service';

// 画面コンポーネント
import { TitleScreen } from './screens/TitleScreen';
import { DiffSelectScreen } from './screens/DiffSelectScreen';
import { UnlocksScreen, TitlesScreen, RecordsScreen } from './screens/CollectionScreens';
import { ArchiveScreen } from './screens/ArchiveScreen';
import { SettingsScreen, ResetConfirm1Screen, ResetConfirm2Screen } from './screens/SettingsScreens';
import { FloorIntroScreen } from './screens/FloorIntroScreen';
import { GameOverScreen, VictoryScreen } from './screens/EndScreens';
import { StatusOverlay } from './shared/StatusOverlay';
import { GuidancePanel } from './shared/GameComponents';
import { EventScreen } from './screens/EventScreen';
import { ResultScreen } from './screens/ResultScreen';
import { FinaleScreen } from './screens/FinaleScreen';
import { Page } from './shared/Page';
import type { FinaleDecision } from '../../domain/models/finale';

/** ゲーム状態 */
export interface GameState {
  player: Player | null;
  diff: DifficultyDef | null;
  event: GameEvent | null;
  floor: number;
  step: number;
  ending: EndingDef | null;
  isNewEnding: boolean;
  isNewDiffClear: boolean;
  victoryReward: VictoryReward | null;
  usedSecondLife: boolean;
  chainNext: string | null;
  log: readonly LogEntry[];
  resTxt: string;
  resChg: { hp: number; mn: number; inf: number; fl?: string } | null;
  drainInfo: { hp: number; mn: number } | null;
  /** 実行中の継承ID（null = 未選択） */
  legacyId: string | null;
  /** 終章フェーズの進行ステップ（0=オファー, 1..3=ビート） */
  finaleStep: number;
}

/** 派生値・メタ情報 */
export interface DerivedState {
  meta: MetaState;
  fx: FxState;
  /** 探索中の効果（継承と残響圧を反映済み） */
  activeFx: FxState;
  progressPct: number;
  /** 階層の入口で選べる道 */
  paths: readonly PathDef[];
  floorMeta: FloorMetaDef;
  floorColor: string;
  vignette: CSSProperties;
  lowMental: boolean;
}

/** UI 状態 */
export interface UIState {
  showLog: boolean;
  audioSettings: AudioSettings;
  lastBought: string | null;
  shake: boolean;
  overlay: string | null;
  revealed: string;
  done: boolean;
  ready: boolean;
}

/** ハンドラ */
export interface GameHandlers {
  startRun: () => void;
  enableAudio: () => void;
  selectDiff: (d: DifficultyDef, pressure: number, legacyId: string | null) => void;
  enterFloor: (path: PathDef) => void;
  handleChoice: (idx: number) => void;
  proceed: () => void;
  doUnlock: (uid: string) => void;
  toggleAudio: () => void;
  setShowLog: (v: boolean) => void;
  setPhase: (phase: UIPhase) => void;
  updateMeta: (updater: (prev: MetaState) => Partial<MetaState>) => void;
  resetMeta: () => Promise<void>;
  handleAudioSettingsChange: (next: AudioSettings) => void;
  skip: () => void;
  /** 終章オファーで脱出を選んだ場合 */
  finaleEscape: () => void;
  /** 終章オファーでさらに深く潜る / ビートを前進する */
  finaleAdvance: () => void;
  /** 終章ビートで真ENDを決断する */
  finaleDecide: (decision: FinaleDecision) => void;
}

/** GameRouter の Props */
export interface GameRouterProps {
  phase: UIPhase;
  game: GameState;
  derived: DerivedState;
  ui: UIState;
  handlers: GameHandlers;
  particles: ReactNode;
  eventCount: number;
}

/** ローディング画面 */
export const LoadingScreen = ({ particles }: { particles: ReactNode }) => (
  <Page particles={particles}>
    <div style={{ marginTop: "38vh", textAlign: "center" }}>
      <div style={{ fontSize: 24, letterSpacing: 6, color: "var(--bright)", marginBottom: 12, animation: "glow 3s ease-in-out infinite", opacity: .6 }}>迷宮の残響</div>
      <div style={{ fontSize: 11, color: "var(--dim)", fontFamily: "var(--sans)", animation: "pulse 1.5s infinite", letterSpacing: 2 }}>loading...</div>
    </div>
  </Page>
);

/** フェーズに応じた画面を切り替えるルーターコンポーネント */
export const GameRouter = (props: GameRouterProps) => {
  const { phase, game, derived, ui, handlers, particles, eventCount } = props;

  const {
    player, diff, event, floor, step, ending, isNewEnding, isNewDiffClear, victoryReward,
    usedSecondLife, chainNext, log, resTxt, resChg, drainInfo, legacyId, finaleStep,
  } = game;

  const { meta, fx, activeFx, progressPct, paths, floorMeta, floorColor, vignette, lowMental } = derived;

  const {
    showLog, audioSettings, lastBought, shake, overlay,
    revealed, done, ready,
  } = ui;

  const {
    startRun, enableAudio, selectDiff, enterFloor, handleChoice, proceed,
    doUnlock, toggleAudio, setShowLog, setPhase, updateMeta, resetMeta,
    handleAudioSettingsChange, skip, finaleEscape, finaleAdvance, finaleDecide,
  } = handlers;

  const audioOn = audioSettings.sfxEnabled;
  // 1周目はガイダンスを表示
  const showGuidance = meta.runs <= 1 && ["event", "result"].includes(phase);

  if (phase === "title") {
    return <TitleScreen meta={meta} particles={particles} startRun={startRun} enableAudio={enableAudio} setPhase={setPhase} eventCount={eventCount} />;
  }
  if (phase === "diff_select") {
    return <DiffSelectScreen particles={particles} fx={fx} meta={meta} selectDiff={selectDiff} setPhase={setPhase} />;
  }
  if (phase === "unlocks") {
    return <UnlocksScreen particles={particles} meta={meta} lastBought={lastBought} doUnlock={doUnlock} setPhase={setPhase} />;
  }
  if (phase === "titles") {
    return <TitlesScreen particles={particles} meta={meta} updateMeta={updateMeta} setPhase={setPhase} />;
  }
  if (phase === "records") {
    return <RecordsScreen particles={particles} meta={meta} setPhase={setPhase} />;
  }
  if (phase === "archive") {
    return <ArchiveScreen particles={particles} meta={meta} setPhase={setPhase} />;
  }
  if (phase === "settings") {
    return <SettingsScreen particles={particles} eventCount={eventCount} audioSettings={audioSettings} onChangeAudioSettings={handleAudioSettingsChange} setPhase={setPhase} />;
  }
  if (phase === "reset_confirm1") {
    return <ResetConfirm1Screen particles={particles} meta={meta} setPhase={setPhase} />;
  }
  if (phase === "reset_confirm2") {
    return <ResetConfirm2Screen particles={particles} setPhase={setPhase} resetMeta={resetMeta} />;
  }

  if (phase === "floor_intro") {
    // 道の選び方はこの画面に書いてあるため、心得は出さない
    return <FloorIntroScreen particles={particles} floor={floor} floorMeta={floorMeta} floorColor={floorColor} diff={diff} meta={meta} progressPct={progressPct} player={player} paths={paths} enterFloor={enterFloor} legacy={getLegacyById(legacyId)} />;
  }

  if (phase === "event" && player && event) {
    return (
      <>
        <EventScreen
          particles={particles} vignette={vignette} overlay={overlay} shake={shake} player={player} fx={activeFx}
          floor={floor} floorMeta={floorMeta} floorColor={floorColor} diff={diff} step={step} progressPct={progressPct}
          audioOn={audioOn} toggleAudio={toggleAudio} showLog={showLog} setShowLog={setShowLog} log={log}
          event={event} revealed={revealed} done={done} ready={ready} skip={skip}
          handleChoice={handleChoice} lowMental={lowMental}
          guidance={<GuidancePanel show={showGuidance} start={log.length} />}
        />
        <StatusOverlay statuses={[...player.statuses]} />
      </>
    );
  }

  if (phase === "result" && player) {
    return (
      <>
        <ResultScreen
          particles={particles} vignette={vignette} overlay={overlay} shake={shake} player={player}
          floor={floor} floorMeta={floorMeta} floorColor={floorColor} diff={diff} step={step} progressPct={progressPct}
          audioOn={audioOn} toggleAudio={toggleAudio} showLog={showLog} setShowLog={setShowLog} log={log}
          resTxt={resTxt} revealed={revealed} done={done} ready={ready} skip={skip}
          resChg={resChg} drainInfo={drainInfo} proceed={proceed} lowMental={lowMental}
          isChainEvent={!!event?.chainOnly} hasChainNext={chainNext !== null}
          guidance={<GuidancePanel show={showGuidance} start={log.length} />}
        />
        <StatusOverlay statuses={[...player.statuses]} />
      </>
    );
  }

  if (phase === "gameover") {
    return <GameOverScreen particles={particles} player={player} meta={meta} diff={diff} floor={floor} floorMeta={floorMeta} floorColor={floorColor} progressPct={progressPct} log={log} drainInfo={drainInfo} usedSecondLife={usedSecondLife} startRun={startRun} setPhase={setPhase} />;
  }
  if (phase === "victory") {
    return <VictoryScreen particles={particles} ending={ending} isNewEnding={isNewEnding} isNewDiffClear={isNewDiffClear} reward={victoryReward} diff={diff} player={player} usedSecondLife={usedSecondLife} log={log} meta={meta} floor={floor} startRun={startRun} setPhase={setPhase} />;
  }

  if (phase === "finale") {
    return <FinaleScreen particles={particles} finaleStep={finaleStep}
      onEscape={finaleEscape} onAdvance={finaleAdvance} onDecide={finaleDecide} />;
  }

  return null;
};
