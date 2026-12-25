/**
 * 7×7 の盤面。各マスに座標（data-x・data-y）、プレイヤーと妖怪に識別用の属性を付ける。
 * 「次の手で危険になるマス」は、朱の斜線の模様と「×」の角印で示す（色だけにしない）。
 * 妖怪の札にマウスを乗せるか長押しすると、その妖怪のぶんだけを破線の枠で囲む。
 */
import React from 'react';
import styled, { css } from 'styled-components';
import type { HourBoard, ProcessionMember, Terrain } from '../../domain/hour-board';
import { dangerCellsAt, memberDangerCellsAt, memberPositionAt } from '../../domain/danger';
import { BOARD_SIZE, isSamePosition, movePosition, toPositionKey } from '../../domain/position';
import type { Direction, Position } from '../../domain/position';
import type { GameState } from '../../domain/turn';
import type { YokaiId } from '../../domain/yokai';
import { COLORS } from '../colors';
import type { YokaiFocus } from '../hooks/use-yokai-focus';
import { MINCHO, YOKAI_FUDA } from '../yokai-fuda';

const TERRAIN_NAMES: Readonly<Record<Terrain, string>> = { ground: '', wall: '築地塀', gate: '門' };
const DIRECTIONS: ReadonlyArray<Direction> = ['up', 'down', 'left', 'right'];

const ALL_CELLS: ReadonlyArray<Position> = Array.from({ length: BOARD_SIZE * BOARD_SIZE }, (_, index) => ({
  x: index % BOARD_SIZE,
  y: Math.floor(index / BOARD_SIZE),
}));

const Grid = styled.div`
  display: grid;
  grid-template-columns: repeat(${BOARD_SIZE}, 1fr);
  grid-template-rows: repeat(${BOARD_SIZE}, 1fr);
  width: min(100%, 392px);
  aspect-ratio: 1;
  border: 2px solid ${COLORS.sumi};
  background: ${COLORS.kuro};
  touch-action: manipulation;
  user-select: none;
  -webkit-touch-callout: none;
`;

const dangerPattern = css`
  background-image: repeating-linear-gradient(45deg, ${COLORS.shu} 0 3px, transparent 3px 10px);
`;

const wallPattern = css`
  background-image: repeating-linear-gradient(0deg, ${COLORS.sumi} 0 2px, transparent 2px 9px);
`;

const rangeFrame = css`
  outline: 2px dashed ${COLORS.kinari};
  outline-offset: -4px;
`;

const Cell = styled.div<{ $danger: boolean; $terrain: Terrain; $reachable: boolean; $inRange: boolean }>`
  position: relative;
  display: flex;
  align-items: center;
  justify-content: center;
  min-width: 24px;
  min-height: 24px;
  border: 1px solid ${COLORS.sumi};
  background-color: ${({ $terrain }) => ($terrain === 'ground' ? COLORS.kuro : COLORS.shikkoku)};
  color: ${COLORS.kinari};
  cursor: ${({ $reachable }) => ($reachable ? 'pointer' : 'default')};
  ${({ $terrain }) => $terrain === 'wall' && wallPattern}
  ${({ $danger }) => $danger && dangerPattern}
  ${({ $inRange }) => $inRange && rangeFrame}
`;

const cornerMark = css`
  position: absolute;
  top: 0;
  padding: 0 3px;
  background: ${COLORS.shikkoku};
  font-size: 0.8rem;
  font-weight: 700;
  line-height: 1.2;
`;

const DangerMark = styled.span`
  ${cornerMark}
  right: 0;
  color: ${COLORS.shu};
`;

const TerrainMark = styled.span`
  font-family: ${MINCHO};
  font-size: 1rem;
`;

const pieceBase = css`
  position: relative;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 80%;
  height: 80%;
  background: ${COLORS.shikkoku};
  color: ${COLORS.kinari};
  font-family: ${MINCHO};
  font-size: 28px;
  line-height: 1;
  z-index: 1;
`;

// 行列の妖怪は角丸の枠（辻の妖怪を足すときは四角い枠にして見分ける）
const YokaiPiece = styled.span`
  ${pieceBase}
  border: 2px solid ${COLORS.kinari};
  border-radius: 8px;
`;

// 気づかれた印。札の左上に重ねる
const AlertMark = styled.span`
  ${cornerMark}
  top: -6px;
  left: -6px;
  border: 1px solid ${COLORS.oudo};
  border-radius: 50%;
  color: ${COLORS.oudo};
  font-family: sans-serif;
`;

// プレイヤーは丸い枠を二重にして、妖怪の札と形で見分ける
const PlayerPiece = styled.span`
  ${pieceBase}
  border: 4px double ${COLORS.kinari};
  border-radius: 50%;
  font-size: 22px;
`;

type BoardProps = {
  readonly board: HourBoard;
  readonly state: GameState;
  readonly focus: YokaiFocus;
  readonly onMove: (direction: Direction) => void;
};

type CellView = {
  readonly position: Position;
  readonly terrain: Terrain;
  readonly hasPlayer: boolean;
  readonly yokai: YokaiId | undefined;
  readonly isAlerted: boolean;
  readonly isNextDanger: boolean;
  /** 見ている妖怪の、次の手の危険範囲に入っているか */
  readonly rangeOf: YokaiId | undefined;
  readonly moveDirection: Direction | undefined;
};

const toKeySet = (cells: ReadonlyArray<Position>): ReadonlySet<string> => new Set(cells.map(toPositionKey));

const memberAt = (board: HourBoard, step: number, position: Position): ProcessionMember | undefined =>
  board.members.find((member) => {
    const memberPosition = memberPositionAt(board, member, step);
    return memberPosition !== undefined && isSamePosition(memberPosition, position);
  });

const focusedRangeKeys = (board: HourBoard, state: GameState, focused: YokaiId | undefined): ReadonlySet<string> => {
  const member = board.members.find((candidate) => candidate.yokai === focused);
  return toKeySet(
    member ? memberDangerCellsAt(board, member, state.step + 1, state.alerted.includes(member.yokai)) : []
  );
};

const toCellViews = (board: HourBoard, state: GameState, focused: YokaiId | undefined): ReadonlyArray<CellView> => {
  const isPlaying = state.status === 'playing';
  const nextDangerKeys = toKeySet(isPlaying ? dangerCellsAt(board, state.step + 1, state.alerted) : []);
  const rangeKeys = focusedRangeKeys(board, state, isPlaying ? focused : undefined);

  return ALL_CELLS.map((position) => {
    const key = toPositionKey(position);
    const yokai = memberAt(board, state.step, position)?.yokai;
    return {
      position,
      terrain: board.terrainAt(position),
      hasPlayer: isSamePosition(position, state.player),
      yokai,
      isAlerted: yokai !== undefined && state.alerted.includes(yokai),
      isNextDanger: nextDangerKeys.has(key),
      rangeOf: rangeKeys.has(key) ? focused : undefined,
      moveDirection: isPlaying
        ? DIRECTIONS.find((direction) => isSamePosition(movePosition(state.player, direction), position))
        : undefined,
    };
  });
};

const describeCell = (view: CellView): string =>
  [
    `東へ${view.position.x + 1}、南へ${view.position.y + 1}`,
    TERRAIN_NAMES[view.terrain],
    view.hasPlayer ? '自分' : '',
    view.yokai ? YOKAI_FUDA[view.yokai] : '',
    view.isAlerted ? '気づかれている' : '',
    view.isNextDanger ? '次の手で危険' : '',
  ]
    .filter((part) => part !== '')
    .join('、');

export const Board: React.FC<BoardProps> = ({ board, state, focus, onMove }) => (
  <Grid role="group" aria-label="辻の盤面">
    {toCellViews(board, state, focus.focused).map((view) => {
      const { position, moveDirection } = view;
      return (
        <Cell
          key={toPositionKey(position)}
          role="img"
          aria-label={describeCell(view)}
          data-x={position.x}
          data-y={position.y}
          data-terrain={view.terrain}
          data-danger={view.isNextDanger ? 'next' : undefined}
          data-range={view.rangeOf}
          $danger={view.isNextDanger}
          $terrain={view.terrain}
          $reachable={moveDirection !== undefined}
          $inRange={view.rangeOf !== undefined}
          onClick={moveDirection ? () => onMove(moveDirection) : undefined}
        >
          {view.terrain === 'gate' && <TerrainMark aria-hidden="true">門</TerrainMark>}
          {view.yokai && (
            <YokaiPiece
              data-piece="yokai"
              data-yokai={view.yokai}
              data-alerted={view.isAlerted ? 'true' : undefined}
              aria-hidden="true"
              {...focus.handlersFor(view.yokai)}
            >
              {YOKAI_FUDA[view.yokai]}
              {view.isAlerted && <AlertMark>!</AlertMark>}
            </YokaiPiece>
          )}
          {view.hasPlayer && (
            <PlayerPiece data-piece="player" aria-hidden="true">
              童
            </PlayerPiece>
          )}
          {view.isNextDanger && <DangerMark aria-hidden="true">×</DangerMark>}
        </Cell>
      );
    })}
  </Grid>
);
