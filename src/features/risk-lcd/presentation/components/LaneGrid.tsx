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
  ArtSlot,
  PopText,
  FlashOverlay,
} from './styles';

export interface DisplayAids {
  /** 危険強調 */
  danger: boolean;
  /** タイミングバー+ */
  timing: boolean;
}

/** 障害の予告として見えている状態。「SAFE?」は正体が分かるまで含めない */
const THREAT_STATES: ReadonlySet<SegState | null> = new Set<SegState>(['warn', 'danger', 'impact']);

export interface LaneInfo {
  mult: number;
  /** 避難所があと何回防げるか。普通のレーンと、使い切った避難所は 0 */
  shelterLeft: number;
  /** 予告の段数 */
  forecast: number;
}

interface Props {
  game: GameState;
  segments: (SegState | null)[][];
  segTexts: string[][];
  laneArt: ArtKey[];
  /** ビートバーが満ちるまでの時間(ms)。サイクルの外では null */
  beatMs: number | null;
  paused: boolean;
  /** 購入した表示の補助 */
  aids: DisplayAids;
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
  beatMs,
  paused,
  aids,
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
        const multText = info.shelterLeft > 0 ? `避難あと${info.shelterLeft}` : '×' + info.mult;

        return (
          <LaneCol
            key={lane}
            $shelter={info.shelterLeft > 0}
            $alert={aids.danger && segments[lane]?.some(s => THREAT_STATES.has(s))}
          >
            <LaneHeader>
              <MultLabel
                $here={lane === game.lane}
                $shelter={info.shelterLeft > 0}
              >
                {multText}
              </MultLabel>
              <LaneLabel>予告{info.forecast}</LaneLabel>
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
                    $start={r === ROWS - info.forecast}
                    data-forecast-start={r === ROWS - info.forecast || undefined}
                  >
                    {text}
                  </Segment>
                );
              })}
            </SegsCol>
            <BeatBarBg $strong={aids.timing}>
              {beatMs !== null && (
                <BeatBarFill
                  $strong={aids.timing}
                  style={{ animationDuration: `${beatMs}ms`, animationPlayState: paused ? 'paused' : 'running' }}
                />
              )}
            </BeatBarBg>
            <ArtSlot>
              {popText && popText.lane === lane && (
                <PopText key={popText.id}>{popText.text}</PopText>
              )}
              <CharacterArt
                artKey={laneArt[lane]}
                frame={game.artFrame}
                here={lane === game.lane}
                danger={
                  laneArt[lane] === 'danger' && lane === game.lane
                }
                hit={!game.alive && lane === game.lane}
              />
            </ArtSlot>
          </LaneCol>
        );
      })}
      <FlashOverlay $active={flash} />
    </GameField>
  </>
);

export default LaneGrid;
