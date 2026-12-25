/**
 * 7×7 の盤面。各マスに座標（data-x・data-y）、プレイヤーと妖怪に識別用の属性を付ける。
 * 「次の手で危険になるマス」は、朱の斜線の模様と「×」の角印で示す（色だけにしない）。
 * 妖怪の札にマウスを乗せるか長押しすると、その妖怪のぶんだけを破線の枠で囲み、次の3手分の位置に「1」「2」「3」を薄く出す。
 * 盤面の上で指を 30px 以上動かして離すと、その向きに1手動く（スワイプ）。
 * 襟の守りが身代わりになった手では、盤面の明かりが1度だけ、ふっと消えて戻る。
 * 行列の妖怪は角丸の枠、辻の妖怪は四角い枠（data-kind）。
 * 通行に関わる目印（川・橋・松）と、朝日の差す列（data-sunlit）も示す。
 */
import React from 'react';
import styled, { css, keyframes } from 'styled-components';
import { isSunlitAt, placementsAt, yokaiDangerCellsAt } from '../../domain/danger';
import type { HourBoard, Terrain } from '../../domain/hour-board';
import { BOARD_SIZE, isSamePosition, movePosition, toPositionKey } from '../../domain/position';
import type { Direction, Position } from '../../domain/position';
import { nextDangerCellsOf, okamiPositionOf } from '../../domain/turn';
import type { GameState } from '../../domain/turn';
import { yokaiKindOf } from '../../domain/yokai';
import type { YokaiId, YokaiKind } from '../../domain/yokai';
import { COLORS } from '../colors';
import { useSwipe } from '../hooks/use-swipe';
import type { YokaiFocus } from '../hooks/use-yokai-focus';
import { MINCHO, YOKAI_FUDA } from '../yokai-fuda';

const TERRAIN_NAMES: Readonly<Record<Terrain, string>> = {
  ground: '',
  wall: '築地塀',
  gate: '門',
  river: '川',
  bridge: '橋',
  pine: '松の木',
};

/** マスに書く、目印の文字 */
const TERRAIN_MARKS: Readonly<Partial<Record<Terrain, string>>> = { gate: '門', bridge: '橋', pine: '松' };

const WALKABLE_TERRAINS: ReadonlyArray<Terrain> = ['ground', 'bridge'];
const DIRECTIONS: ReadonlyArray<Direction> = ['up', 'down', 'left', 'right'];

const ALL_CELLS: ReadonlyArray<Position> = Array.from({ length: BOARD_SIZE * BOARD_SIZE }, (_, index) => ({
  x: index % BOARD_SIZE,
  y: Math.floor(index / BOARD_SIZE),
}));

// 襟の守りが身代わりになったとき: 行列の火が、ふっと消えて戻る（1度だけ。繰り返さない）
const fireOut = keyframes`
  0% { filter: brightness(1); }
  25% { filter: brightness(0.3); }
  100% { filter: brightness(1); }
`;

/** 火が消えて戻るまでの長さ（ミリ秒） */
export const FIRE_OUT_MS = 900;

const Grid = styled.div<{ $guarded: boolean }>`
  display: grid;
  grid-template-columns: repeat(${BOARD_SIZE}, 1fr);
  grid-template-rows: repeat(${BOARD_SIZE}, 1fr);
  width: min(100%, 392px);
  aspect-ratio: 1;
  border: 2px solid ${COLORS.sumi};
  background: ${COLORS.kuro};
  /* スワイプで動けるよう、盤面の上では、指の動きで画面を動かさない（盤面の外では動かせる） */
  touch-action: none;
  user-select: none;
  -webkit-touch-callout: none;
  ${({ $guarded }) =>
    $guarded &&
    css`
      animation: ${fireOut} ${FIRE_OUT_MS}ms ease-out 1;
    `}

  @media (prefers-reduced-motion: reduce) {
    animation: none;
  }
`;

const dangerPattern = css`
  background-image: repeating-linear-gradient(45deg, ${COLORS.shu} 0 3px, transparent 3px 10px);
`;

const wallPattern = css`
  background-image: repeating-linear-gradient(0deg, ${COLORS.sumi} 0 2px, transparent 2px 9px);
`;

// 川は横の波線、朝日は縦の細い線（どちらも色だけにしない）
const riverPattern = css`
  background-image: repeating-linear-gradient(170deg, ${COLORS.sumi} 0 2px, transparent 2px 7px);
`;

const sunlitPattern = css`
  background-image: repeating-linear-gradient(90deg, ${COLORS.oudo} 0 1px, transparent 1px 6px);
`;

const rangeFrame = css`
  outline: 2px dashed ${COLORS.kinari};
  outline-offset: -4px;
`;

const Cell = styled.div<{ $danger: boolean; $terrain: Terrain; $reachable: boolean; $inRange: boolean; $sunlit: boolean }>`
  position: relative;
  display: flex;
  align-items: center;
  justify-content: center;
  min-width: 24px;
  min-height: 24px;
  border: 1px solid ${COLORS.sumi};
  background-color: ${({ $terrain }) => (WALKABLE_TERRAINS.includes($terrain) ? COLORS.kuro : COLORS.shikkoku)};
  color: ${COLORS.kinari};
  cursor: ${({ $reachable }) => ($reachable ? 'pointer' : 'default')};
  ${({ $terrain }) => $terrain === 'wall' && wallPattern}
  ${({ $terrain }) => $terrain === 'river' && riverPattern}
  ${({ $sunlit }) => $sunlit && sunlitPattern}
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

// 見ている妖怪の、次の3手分の位置。左下に、何手先かの数字を薄く出す
const TrailMark = styled.span`
  position: absolute;
  bottom: 0;
  left: 0;
  padding: 0 3px;
  border: 1px dotted ${COLORS.kinari};
  background: ${COLORS.shikkoku};
  color: ${COLORS.kinari};
  font-size: 0.75rem;
  line-height: 1.2;
  opacity: 0.75;
  z-index: 2;
`;

const DangerMark = styled.span`
  ${cornerMark}
  right: 0;
  color: ${COLORS.shu};
`;

// 目印の文字はマスの中央に置き、駒が来たら駒の下に隠れる
const TerrainMark = styled.span`
  position: absolute;
  inset: 0;
  display: flex;
  align-items: center;
  justify-content: center;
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

// プレイヤーと同じマスにいる妖怪（足もとについた送り狼）は、右下に小さく出す
const underfoot = css`
  position: absolute;
  right: 0;
  bottom: 0;
  width: 46%;
  height: 46%;
  font-size: 16px;
  z-index: 2;
`;

// 行列の妖怪は角丸の枠、辻の妖怪は四角い枠にして、形で見分ける
const YokaiPiece = styled.span<{ $kind: YokaiKind; $underfoot: boolean }>`
  ${pieceBase}
  border: 2px solid ${COLORS.kinari};
  border-radius: ${({ $kind }) => ($kind === 'tsuji' ? '0' : '8px')};
  ${({ $underfoot }) => $underfoot && underfoot}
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
  /** このマスにいる妖怪（送り狼を含む） */
  readonly yokai: ReadonlyArray<YokaiId>;
  readonly alerted: ReadonlyArray<YokaiId>;
  readonly isNextDanger: boolean;
  readonly isSunlit: boolean;
  /** 見ている妖怪の、次の手の危険範囲に入っているか */
  readonly rangeOf: YokaiId | undefined;
  /** 見ている妖怪が、何手先にこのマスへ来るか（1〜3。来なければ空） */
  readonly trail: ReadonlyArray<number>;
  readonly moveDirection: Direction | undefined;
};

const toKeySet = (cells: ReadonlyArray<Position>): ReadonlySet<string> => new Set(cells.map(toPositionKey));

// いまの配置。送り狼は、プレイヤーの動きから位置が決まる
const yokaiByCell = (board: HourBoard, state: GameState): ReadonlyMap<string, ReadonlyArray<YokaiId>> => {
  const okami = okamiPositionOf(board, state);
  const placed = [
    ...placementsAt(board, state.step).map(({ yokai, position }) => ({ yokai, position })),
    ...(okami ? [{ yokai: 'okami' as const, position: okami }] : []),
  ];
  return placed.reduce((cells, { yokai, position }) => {
    const key = toPositionKey(position);
    return new Map([...cells, [key, [...(cells.get(key) ?? []), yokai]]]);
  }, new Map<string, ReadonlyArray<YokaiId>>());
};

const focusedRangeKeys = (board: HourBoard, state: GameState, focused: YokaiId | undefined): ReadonlySet<string> =>
  toKeySet(focused ? yokaiDangerCellsAt(board, focused, state.step + 1, state.alerted.includes(focused)) : []);

/** 見ている妖怪の位置を、何手先まで出すか */
export const TRAIL_STEPS = 3;

// 見ている妖怪の、次の3手分の位置（マス → 何手先か）。送り狼はプレイヤーの動きで位置が決まるので、出さない
const focusedTrail = (board: HourBoard, state: GameState, focused: YokaiId | undefined): ReadonlyMap<string, ReadonlyArray<number>> =>
  Array.from({ length: TRAIL_STEPS }, (_, index) => index + 1)
    .filter((ahead) => focused !== undefined && state.step + ahead <= board.turnLimit)
    .reduce((cells, ahead) => {
      const placement = placementsAt(board, state.step + ahead).find(({ yokai }) => yokai === focused);
      if (placement === undefined) return cells;
      const key = toPositionKey(placement.position);
      return new Map([...cells, [key, [...(cells.get(key) ?? []), ahead]]]);
    }, new Map<string, ReadonlyArray<number>>());

const toCellViews = (board: HourBoard, state: GameState, focused: YokaiId | undefined): ReadonlyArray<CellView> => {
  const isPlaying = state.status === 'playing';
  const nextDangerKeys = toKeySet(isPlaying ? nextDangerCellsOf(board, state) : []);
  const rangeKeys = focusedRangeKeys(board, state, isPlaying ? focused : undefined);
  const yokaiCells = yokaiByCell(board, state);
  const trail = focusedTrail(board, state, isPlaying ? focused : undefined);

  return ALL_CELLS.map((position) => {
    const key = toPositionKey(position);
    const yokai = yokaiCells.get(key) ?? [];
    return {
      position,
      terrain: board.terrainAt(position),
      hasPlayer: isSamePosition(position, state.player),
      yokai,
      // 送り狼は見覚えられても気づかない
      alerted: yokai.filter((one) => one !== 'okami' && state.alerted.includes(one)),
      isNextDanger: nextDangerKeys.has(key),
      isSunlit: isSunlitAt(board, state.step, position),
      rangeOf: rangeKeys.has(key) ? focused : undefined,
      trail: trail.get(key) ?? [],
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
    ...view.yokai.map((yokai) => YOKAI_FUDA[yokai]),
    view.alerted.length > 0 ? '気づかれている' : '',
    view.isSunlit ? '朝日' : '',
    view.isNextDanger ? '次の手で危険' : '',
    ...view.trail.map((ahead) => `見ている妖怪の${ahead}手先`),
  ]
    .filter((part) => part !== '')
    .join('、');

export const Board: React.FC<BoardProps> = ({ board, state, focus, onMove }) => {
  const swipe = useSwipe(onMove);
  return (
    <Grid
      role="group"
      aria-label="辻の盤面"
      // 手ごとに作り直して、身代わりが続いても、そのたびに火が消えるようにする
      key={state.guarded ? `guarded-${state.step}` : 'board'}
      data-guarded={state.guarded ? 'true' : undefined}
      $guarded={state.guarded}
      {...swipe}
    >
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
            data-trail={view.trail.length > 0 ? view.trail.join(' ') : undefined}
            $danger={view.isNextDanger}
            $terrain={view.terrain}
            $reachable={moveDirection !== undefined}
            data-sunlit={view.isSunlit ? 'true' : undefined}
            $inRange={view.rangeOf !== undefined}
            $sunlit={view.isSunlit}
            onClick={moveDirection ? () => onMove(moveDirection) : undefined}
          >
            {TERRAIN_MARKS[view.terrain] && <TerrainMark aria-hidden="true">{TERRAIN_MARKS[view.terrain]}</TerrainMark>}
            {view.yokai.map((yokai) => {
              const isAlerted = view.alerted.includes(yokai);
              return (
                <YokaiPiece
                  key={yokai}
                  data-piece="yokai"
                  data-yokai={yokai}
                  data-kind={yokaiKindOf(yokai)}
                  data-alerted={isAlerted ? 'true' : undefined}
                  aria-hidden="true"
                  $kind={yokaiKindOf(yokai)}
                  $underfoot={view.hasPlayer}
                  {...focus.handlersFor(yokai)}
                >
                  {YOKAI_FUDA[yokai]}
                  {isAlerted && <AlertMark>!</AlertMark>}
                </YokaiPiece>
              );
            })}
            {view.hasPlayer && (
              <PlayerPiece data-piece="player" aria-hidden="true">
                童
              </PlayerPiece>
            )}
            {view.isNextDanger && <DangerMark aria-hidden="true">×</DangerMark>}
            {view.trail.length > 0 && <TrailMark aria-hidden="true">{view.trail.join('')}</TrailMark>}
          </Cell>
        );
      })}
    </Grid>
  );
};
