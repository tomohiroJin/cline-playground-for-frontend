/**
 * 迷宮の残響 - イベント画面
 *
 * EventResultScreen から分割。イベント表示・選択肢部分を担当する。
 */
import { useMemo } from 'react';
import type { ReactNode } from 'react';
import { CFG } from '../../../domain/constants/config';
import type { Player } from '../../../domain/models/player';
import type { FxState } from '../../../domain/models/unlock';
import type { DifficultyDef } from '../../../domain/models/difficulty';
import { EVENT_TYPE } from '../../../domain/constants/event-type-defs';
import type { FloorMetaDef } from '../../../domain/constants/floor-meta';
import type { LogEntry as LogEntryDef } from '../../../domain/models/game-state';
import type { GameEvent } from '../../../domain/events/event-utils';
import { Page } from '../shared/Page';
import {
  TypewriterText,
} from '../shared/GameComponents';
import { LE_IMAGES, getSceneImage } from '../../images';
import { useKeyboardControl } from '../../hooks/use-keyboard-control';
import { computeChoiceHint } from '../../choice-hints';
import { sceneLabel } from '../../run-progress';
import { StatusPanel } from './StatusPanel';

/** カテゴリのアイコンマッピング */
const CATEGORY_ICONS: Record<string, string> = {
  recovery: "💚",
  damage: "💔",
  info: "📖",
  flag: "⚑",
};

/** EventScreen の Props */
export interface EventScreenProps {
  particles: ReactNode;
  vignette: React.CSSProperties;
  overlay: string | null;
  shake: boolean;
  player: Player;
  /** 継承と残響圧を反映した効果（条件の判定に使う） */
  fx: FxState;
  floor: number;
  floorMeta: FloorMetaDef;
  floorColor: string;
  diff: DifficultyDef | null;
  step: number;
  progressPct: number;
  audioOn: boolean;
  toggleAudio: () => void;
  showLog: boolean;
  setShowLog: (v: boolean) => void;
  log: readonly LogEntryDef[];
  event: GameEvent;
  revealed: string;
  done: boolean;
  ready: boolean;
  skip: () => void;
  handleChoice: (idx: number) => void;
  lowMental: boolean;
  /** 場面の下に置く案内（1周目の心得） */
  guidance?: ReactNode;
}

export const EventScreen = ({
  particles, vignette, overlay, shake, player, fx, floor, floorMeta, floorColor,
  diff, step, progressPct, audioOn, toggleAudio, showLog, setShowLog, log,
  event, revealed, done, ready, skip, handleChoice, lowMental, guidance,
}: EventScreenProps) => {
  const evType = EVENT_TYPE[event.tp];
  const isChainEvent = event.chainOnly;
  const hints = useMemo(() => event.ch.map(c => computeChoiceHint(c, player, fx)), [event.ch, player, fx]);
  const bgImageUrl = getSceneImage(event, floor, [...player.statuses]) ?? LE_IMAGES.events[event.tp as keyof typeof LE_IMAGES.events] ?? LE_IMAGES.events.exploration;

  const eventOptionsCount = done && ready ? event.ch.length : 0;
  const { selectedIndex: eventSelIdx, setSelectedIndex: setEventSelIdx } = useKeyboardControl({
    optionsCount: eventOptionsCount,
    onSelect: (idx) => handleChoice(idx),
    isActive: done && ready,
  });

  return (
    <Page particles={particles} floor={floor}>
      <div className="vignette" style={vignette} />
      {overlay === "dmg" && <div className="dmg-overlay" />}
      {overlay === "heal" && <div className="heal-overlay" />}
      <StatusPanel
        player={player} floor={floor} floorMeta={floorMeta} floorColor={floorColor}
        diff={diff} step={step} progressPct={progressPct} audioOn={audioOn}
        toggleAudio={toggleAudio} showLog={showLog} setShowLog={setShowLog} log={log}
        shake={shake} isChainEvent={!!isChainEvent}
      />
      <div className={`card ${lowMental ? "distort" : ""}`} style={{ animation: "fadeUp .4s", overflow: "hidden" }}>
        {evType && (
          <div style={{
            height: 200, margin: "-16px -20px 16px", position: "relative",
            background: "#0f172a", borderBottom: `1px solid ${evType.colors[2] ?? "#333"}`,
            animation: "fadeIn 0.8s ease",
          }}>
            <div style={{
              position: "absolute", inset: 0,
              backgroundImage: `url(${bgImageUrl})`,
              backgroundSize: "cover", backgroundPosition: "center",
              opacity: 0.6, maskImage: "linear-gradient(to bottom, black 0%, transparent 100%)",
              WebkitMaskImage: "linear-gradient(to bottom, black 40%, transparent 100%)",
            }} />
            <div style={{ position: "absolute", bottom: 10, left: 20, display: "flex", alignItems: "center", gap: 8 }}>
              <span className="tag" style={{ color: evType.colors[0], background: "rgba(15,23,42,0.8)", border: `1px solid ${evType.colors[2]}`, letterSpacing: 3, fontSize: 10, fontWeight: 700, backdropFilter: "blur(4px)" }}>{evType.label}</span>
              {isChainEvent && <span className="tag" style={{ color: "#60a5fa", background: "rgba(15,23,42,0.8)", border: "1px solid rgba(96,165,250,.2)", fontSize: 10, backdropFilter: "blur(4px)" }}>連鎖</span>}
              <span style={{ fontSize: 10, color: "rgba(255,255,255,0.7)", fontFamily: "var(--sans)", textShadow: "0 1px 2px black" }}>{sceneLabel(floor, step, event.id === CFG.BOSS_EVENT_ID)}</span>
            </div>
          </div>
        )}
        <TypewriterText text={event.sit} revealed={revealed} done={done} ready={ready} skip={skip} />
        {done && ready && (
          <div style={{ animation: "fadeUp .4s" }}>
            <div className="sec-hd" style={{ color: "#505078" }}>── 行動を選択 ──</div>
            {event.ch.map((c, i) => {
              const { icon, text, categories, mark } = hints[i];
              return (
                <button key={i} className={`btn ${eventSelIdx === i ? 'selected' : ''}`} onMouseEnter={() => setEventSelIdx(i)} onClick={() => handleChoice(i)} style={{ display: "flex", alignItems: "flex-start", animation: `slideIn .3s ease ${i * 0.08}s both` }}>
                  <span className="cn">{i + 1}</span>
                  <span style={{ flex: 1 }}>
                    {c.t}
                    {text && <span className="key-hint" style={{ display: "block", fontSize: 10, color: "#a5b4fc", opacity: 0.6, marginTop: 2, animation: "fadeIn 0.3s ease 0.2s both" }}>{text}</span>}
                    {mark && <span style={{ display: "block", fontSize: 11, color: mark.met ? "#4ade80" : "#fb923c", marginTop: 2 }}>{mark.met ? "○" : "×"} {mark.label}</span>}
                  </span>
                  <span style={{ display: "flex", alignItems: "center", gap: 4, marginLeft: 6, alignSelf: "center" }}>
                    {categories.map(cat => <span key={cat} style={{ fontSize: 9, opacity: .35 }} aria-label={cat} title={cat}>{CATEGORY_ICONS[cat]}</span>)}
                    {icon && <span style={{ fontSize: 9, opacity: .4 }} aria-label="条件あり" title="条件あり">{icon}</span>}
                    <span className="key-hint" style={{ fontSize: "0.7em", opacity: 0.5, fontFamily: "var(--sans)", color: "var(--dim)" }}>[{i + 1}]</span>
                  </span>
                </button>
              );
            })}
          </div>
        )}
      </div>
      {guidance}
    </Page>
  );
};
