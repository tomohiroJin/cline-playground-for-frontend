/**
 * 迷宮の残響 - フロアイントロ画面
 */
import { ReactNode } from 'react';
import { Page } from '../shared/Page';
import { DiffLabel, FloorProgress, StatSummary } from '../shared/GameComponents';
import { LE_IMAGES } from '../../images';
import { useKeyboardControl } from '../../hooks/use-keyboard-control';
import type { Player } from '../../../domain/models/player';
import type { DifficultyDef } from '../../../domain/models/difficulty';
import type { MetaState } from '../../../domain/models/meta-state';
import type { PathDef } from '../../../domain/constants/path-defs';
import type { FloorMetaDef } from '../../../domain/constants/floor-meta';
import type { EchoLegacy } from '../../../domain/models/echo';

interface FloorIntroScreenProps {
  particles: ReactNode;
  floor: number;
  floorMeta: FloorMetaDef;
  floorColor: string;
  diff: DifficultyDef | null;
  meta: MetaState;
  progressPct: number;
  player: Player | null;
  /** 選べる道 */
  paths: readonly PathDef[];
  enterFloor: (path: PathDef) => void;
  /** 実行中の残響継承（選択済みなら表示） */
  legacy?: EchoLegacy | null;
}

export const FloorIntroScreen = ({ particles, floor, floorMeta, floorColor, diff, meta, progressPct, player, paths, enterFloor, legacy }: FloorIntroScreenProps) => {
  const { selectedIndex, setSelectedIndex } = useKeyboardControl({
    optionsCount: paths.length,
    onSelect: idx => enterFloor(paths[idx]),
    isActive: paths.length > 0,
  });

  return (
    <Page particles={particles} floor={floor}>
    <div className="card tc" style={{ marginTop: "10vh", animation: "floorReveal .9s ease" }}>
      <div style={{ fontSize: 11, color: floorColor, letterSpacing: 8, marginBottom: 14, fontFamily: "var(--sans)", opacity: .8, fontWeight: 600 }}>FLOOR {floor}</div>
      <h2 style={{ fontSize: 32, color: floorColor, letterSpacing: 6, marginBottom: 10, animation: "glow 3s ease-in-out infinite", lineHeight: 1.5, textShadow: `0 0 30px ${floorColor}40` }}>{floorMeta.name}</h2>
      {legacy && (
        <div style={{ fontSize: 11, color: legacy.color, fontFamily: "var(--sans)", marginTop: 4 }}>
          継承：{legacy.icon} {legacy.name}
        </div>
      )}
      <p style={{ fontSize: 12, color: "var(--dim)", lineHeight: 1.8, marginBottom: 20, fontFamily: "var(--sans)" }}>{floorMeta.desc}</p>
      <div style={{
        width: "100%", height: 160, marginBottom: 20, borderRadius: 8, overflow: "hidden", position: "relative",
        border: `1px solid ${floorColor}40`, boxShadow: `0 0 20px ${floorColor}15`
      }}>
        <div style={{
          position: "absolute", inset: 0,
          backgroundImage: `url(${(LE_IMAGES.floors as Record<number, string>)[floor] || LE_IMAGES.floors[1]})`,
          backgroundSize: "cover", backgroundPosition: "center",
          transition: "transform 10s ease-out", animation: "panImage 20s infinite alternate"
        }} />
        <div style={{ position: "absolute", inset: 0, background: `linear-gradient(to bottom, transparent 0%, ${floorColor}10 100%)` }} />
      </div>
      <DiffLabel diff={diff} />
      {meta.unlocked.length > 0 && <div style={{ fontSize: 10, color: "#818cf8", fontFamily: "var(--sans)", marginBottom: 12, opacity: .7 }}>継承効果 {meta.unlocked.length}個 有効</div>}
      <FloorProgress pct={progressPct} color={floorColor} />
      {player && <div style={{ marginTop: 24, marginBottom: 20 }}><StatSummary player={player} /></div>}
      <div className="sec-hd" style={{ color: "#8080a8" }}>── {floor === 1 ? "迷宮に踏み込む道を選ぶ" : `第${floor}層へ降りる道を選ぶ`} ──</div>
      <p style={{ fontSize: 11, color: "var(--dim)", fontFamily: "var(--sans)", lineHeight: 1.7, marginBottom: 12 }}>
        選んだ道の場面に最初に出会う。その種類の場面は、この階層ではもう現れない。
      </p>
      {paths.map((path, i) => (
        <button key={path.id} className={`btn ${selectedIndex === i ? 'selected' : ''}`} onMouseEnter={() => setSelectedIndex(i)} onClick={() => enterFloor(path)}
          style={{ display: "flex", alignItems: "flex-start", textAlign: "left" }}>
          <span className="cn">{i + 1}</span>
          <span style={{ flex: 1 }}>
            <span style={{ color: path.color }}><span aria-hidden="true">{path.icon} </span>{path.label}</span>
            {path.mnCost > 0 && <span style={{ marginLeft: 8, fontSize: 11, color: "#a5b4fc", fontFamily: "var(--sans)" }}>精神 −{path.mnCost}</span>}
            {path.infoGain > 0 && <span style={{ marginLeft: 8, fontSize: 11, color: "#fbbf24", fontFamily: "var(--sans)" }}>情報 +{path.infoGain}</span>}
            <span style={{ display: "block", fontSize: 11, color: "var(--dim)", marginTop: 2, fontFamily: "var(--sans)" }}>{path.hint}</span>
          </span>
        </button>
      ))}
    </div>
  </Page>
  );
};
