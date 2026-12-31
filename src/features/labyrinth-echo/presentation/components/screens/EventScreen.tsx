/**
 * 迷宮の残響 - イベント画面
 *
 * EventResultScreen から分割。イベント表示・選択肢部分を担当する。
 */
import { useMemo } from 'react';
import type { ReactNode } from 'react';
import { CFG } from '../../../domain/constants/config';
import type { Player } from '../../../domain/models/player';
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
import { sceneLabel } from '../../run-progress';
import { StatusPanel } from './StatusPanel';

/** 条件文字列を具体的なヒントテキストに変換 */
const conditionToDetailedHint = (cond: string): string => {
  if (cond.startsWith("hp%>"))    return "体力の残りの割合が高ければ…";
  if (cond.startsWith("mn%>"))    return "精神力の残りの割合が高ければ…";
  if (cond.startsWith("hp>"))     return "体力に余裕があるなら…";
  if (cond.startsWith("hp<"))     return "体力が低い時に…";
  if (cond.startsWith("mn>"))     return "精神力が高ければ…";
  if (cond.startsWith("mn<"))     return "精神が弱っている時に…";
  if (cond.startsWith("inf>"))    return "情報が十分あれば…";
  if (cond.startsWith("inf<"))    return "情報が少ない時に…";
  if (cond.startsWith("status:")) return `「${cond.slice(7)}」の影響で…`;
  return "";
};

/** 条件文字列を曖昧なヒントテキストに変換 */
const conditionToVagueHint = (cond: string): string => {
  if (cond.startsWith("hp"))     return "身体の状態が関係するかもしれない…";
  if (cond.startsWith("mn"))     return "心の状態が影響するようだ…";
  if (cond.startsWith("inf"))    return "知識の量が鍵を握る…";
  if (cond.startsWith("status")) return "何かの状態が作用している…";
  return "何かの条件がありそうだ…";
};

/** アウトカムのカテゴリを判定 */
const classifyOutcomeCategory = (outcomes: readonly { readonly hp?: number; readonly mn?: number; readonly inf?: number; readonly fl?: string }[]): string[] => {
  const cats: string[] = [];
  if (outcomes.some(o => (o.hp ?? 0) > 0 || (o.mn ?? 0) > 0)) cats.push("recovery");
  if (outcomes.some(o => (o.hp ?? 0) < 0 || (o.mn ?? 0) < 0)) cats.push("damage");
  if (outcomes.some(o => (o.inf ?? 0) > 0)) cats.push("info");
  if (outcomes.some(o => o.fl)) cats.push("flag");
  return cats;
};

/** カテゴリのアイコンマッピング */
const CATEGORY_ICONS: Record<string, string> = {
  recovery: "💚",
  damage: "💔",
  info: "📖",
  flag: "⚑",
};

/** 選択肢ごとのヒント情報を事前計算する */
interface ChoiceHint {
  readonly hintIcon: string | null;
  readonly hintText: string;
  readonly categories: string[];
}

const computeChoiceHints = (
  choices: readonly { readonly t: string; readonly o: readonly { readonly c: string; readonly hp?: number; readonly mn?: number; readonly inf?: number; readonly fl?: string }[] }[],
  playerInf: number,
): ChoiceHint[] =>
  choices.map(c => {
    const conds = c.o.filter(o => o.c !== "default").map(o => o.c);
    const hasConditions = conds.length > 0;
    const showVagueIcon = playerInf >= 20 && hasConditions;
    const showSpecificIcon = playerInf >= 35 && hasConditions;
    const showCatIcons = playerInf >= 50;

    const hintIcon = showSpecificIcon
      ? conds[0].startsWith("hp") ? "❤" : conds[0].startsWith("mn") ? "◈" : conds[0].startsWith("inf") ? "📖" : conds[0].startsWith("status") ? "●" : null
      : showVagueIcon ? "?" : null;

    const hintText = playerInf >= 50 && hasConditions
      ? conditionToDetailedHint(conds[0])
      : playerInf >= 35 && hasConditions
        ? conditionToVagueHint(conds[0])
        : "";

    const categories = showCatIcons ? classifyOutcomeCategory(c.o) : [];

    return { hintIcon, hintText, categories };
  });

/** EventScreen の Props */
export interface EventScreenProps {
  particles: ReactNode;
  vignette: React.CSSProperties;
  overlay: string | null;
  shake: boolean;
  player: Player;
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
  particles, vignette, overlay, shake, player, floor, floorMeta, floorColor,
  diff, step, progressPct, audioOn, toggleAudio, showLog, setShowLog, log,
  event, revealed, done, ready, skip, handleChoice, lowMental, guidance,
}: EventScreenProps) => {
  const evType = EVENT_TYPE[event.tp];
  const isChainEvent = event.chainOnly;
  const hints = useMemo(() => computeChoiceHints(event.ch, player.inf), [event.ch, player.inf]);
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
              const { hintIcon, hintText, categories } = hints[i];
              return (
                <button key={i} className={`btn ${eventSelIdx === i ? 'selected' : ''}`} onMouseEnter={() => setEventSelIdx(i)} onClick={() => handleChoice(i)} style={{ display: "flex", alignItems: "flex-start", animation: `slideIn .3s ease ${i * 0.08}s both` }}>
                  <span className="cn">{i + 1}</span>
                  <span style={{ flex: 1 }}>
                    {c.t}
                    {hintText && <span className="key-hint" style={{ display: "block", fontSize: 10, color: "#a5b4fc", opacity: 0.6, marginTop: 2, animation: "fadeIn 0.3s ease 0.2s both" }}>{hintText}</span>}
                  </span>
                  <span style={{ display: "flex", alignItems: "center", gap: 4, marginLeft: 6, alignSelf: "center" }}>
                    {categories.map(cat => <span key={cat} style={{ fontSize: 9, opacity: .35 }} aria-label={cat} title={cat}>{CATEGORY_ICONS[cat]}</span>)}
                    {hintIcon && <span style={{ fontSize: 9, opacity: .4 }} aria-label="条件あり" title="条件あり">{hintIcon}</span>}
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
