import React from 'react';
import type { RenderState } from '../hooks/use-game-engine';
import { Layer, PauseButton, ReadyBadge } from './styles';
import ClearChoiceScreen from './ClearChoiceScreen';
import PauseOverlay from './PauseOverlay';
import GameHud from './GameHud';
import LaneGrid, { type DisplayAids } from './LaneGrid';
import EmotionPanel from './EmotionPanel';
import AnnounceOverlayComp from './AnnounceOverlay';
import PerkSelectScreen from './PerkSelectScreen';

interface Props {
  active: boolean;
  rs: RenderState;
  volume: number;
  aids: DisplayAids;
  onPause: () => void;
  onPauseItemClick: (index: number) => void;
  getLaneInfo: (lane: number) => {
    mult: number;
    shelter: boolean;
    forecast: string;
  };
  /** パーク項目クリック時のコールバック */
  onPerkClick?: (index: number) => void;
}

// ゲーム画面統合（HUD + レーン + キャラ + エモーション）
const GameScreen: React.FC<Props> = ({ active, rs, volume, aids, getLaneInfo, onPerkClick, onPause, onPauseItemClick }) => {
  const { game } = rs;
  if (!game) return <Layer $active={active} />;

  return (
    <Layer $active={active} style={{ position: 'relative' }}>
      <GameHud game={game} />
      <LaneGrid
        game={game}
        segments={rs.segments}
        segTexts={rs.segTexts}
        laneArt={rs.laneArt}
        beatMs={rs.beatMs}
        paused={rs.pause !== null}
        aids={aids}
        shaking={rs.shaking}
        flash={rs.flash}
        popText={rs.popText}
        getLaneInfo={getLaneInfo}
        ghostLane={rs.ghostLane}
      />
      <EmotionPanel emoKey={rs.emoKey} frame={game.artFrame} />
      {game.alive && game.phase !== 'done' && (
        <PauseButton onClick={onPause} aria-label="中断">Ⅱ</PauseButton>
      )}
      {rs.pause === 'menu' && (
        <PauseOverlay selectedIndex={rs.pauseIndex} volume={volume} cleared={game.cleared} onItemClick={onPauseItemClick} />
      )}
      {rs.pause === 'ready' && <ReadyBadge>READY?</ReadyBadge>}
      {rs.announce && (
        <AnnounceOverlayComp announce={rs.announce} />
      )}
      {game.phase === 'cleared' && (
        <ClearChoiceScreen score={game.score} selectedIndex={rs.perkIndex} onItemClick={onPerkClick} />
      )}
      {game.phase === 'perks' && game.perkChoices && (
        <PerkSelectScreen
          choices={game.perkChoices}
          selectedIndex={rs.perkIndex}
          perks={game.perks}
          onPerkClick={onPerkClick}
        />
      )}
    </Layer>
  );
};

export default GameScreen;
