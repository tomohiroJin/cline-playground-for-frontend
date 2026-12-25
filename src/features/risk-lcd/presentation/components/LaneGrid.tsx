import React from 'react';
import type { GameState, ArtKey } from '../../domain/types';
import type { SegState } from '../hooks/use-game-engine';
import { ROWS, LANES } from '../../domain/game-config';
import CharacterArt from './CharacterArt';
import {
  GameField,
  LaneCol,
  LaneHeader,
  MultLabel,
  LaneLabel,
  SegsCol,
  Segment,
  BeatBarBg,
  BeatBarFill,
  PopText,
  FlashOverlay,
} from './styles';

interface LaneInfo {
  mult: number;
  restricted: boolean;
  shelter: boolean;
  forecast: string;
}

interface Props {
  game: GameState;
  segments: (SegState | null)[][];
  segTexts: string[][];
  laneArt: ArtKey[];
  beatAnimating: boolean;
  shaking: boolean;
  flash: boolean;
  popText: { lane: number; text: string; id: number } | null;
  getLaneInfo: (lane: number) => LaneInfo;
  /** ゴーストのレーン位置 */
  ghostLane?: number;
}

// ゴースト表示行（セグメントの中央付近）
const GHOST_ROW = Math.floor(ROWS / 2) + 1;

// 3レーン × 8セグメントのグリッド表示
const LaneGrid: React.FC<Props> = ({
  game,
  segments,
  segTexts,
  laneArt,
  beatAnimating,
  shaking,
  flash,
  popText,
  getLaneInfo,
  ghostLane,
}) => (
  <>
    <GameField $shaking={shaking}>
      {LANES.map((lane) => {
        const info = getLaneInfo(lane);
        const multText = info.restricted
          ? '──'
          : info.shelter
            ? '避'
            : '×' + info.mult;

        return (
          <LaneCol key={lane} $shelter={info.shelter}>
            <LaneHeader>
              <MultLabel
                $here={lane === game.lane}
                $restricted={info.restricted}
                $shelter={info.shelter}
              >
                {multText}
              </MultLabel>
              <LaneLabel>{info.forecast}</LaneLabel>
            </LaneHeader>
            <SegsCol>
              {Array.from({ length: ROWS }, (_, r) => {
                // ゴーストドット表示: ゴーストレーンの指定行に ◇ を表示。予告が来たら予告を優先する
                const isGhostSeg = ghostLane !== undefined && lane === ghostLane && r === GHOST_ROW && !segments[lane]?.[r];
                const state = isGhostSeg ? 'ghostPlayer' : (segments[lane]?.[r] ?? undefined);
                const text = isGhostSeg ? '◇' : (segTexts[lane]?.[r] ?? '╳');

                return (
                  <Segment
                    key={r}
                    $state={state}
                  >
                    {text}
                  </Segment>
                );
              })}
            </SegsCol>
            <BeatBarBg>
              <BeatBarFill $visible={beatAnimating} $animate={beatAnimating} />
            </BeatBarBg>
            <CharacterArt
              artKey={laneArt[lane]}
              frame={game.artFrame}
              here={lane === game.lane}
              danger={
                laneArt[lane] === 'danger' && lane === game.lane
              }
              hit={!game.alive && lane === game.lane}
            />
            {popText && popText.lane === lane && (
              <PopText key={popText.id}>{popText.text}</PopText>
            )}
          </LaneCol>
        );
      })}
      <FlashOverlay $active={flash} />
    </GameField>
  </>
);

export default LaneGrid;
