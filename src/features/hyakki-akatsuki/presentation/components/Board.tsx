/**
 * 7×7 の盤面。各マスに座標（data-x・data-y）、プレイヤーと妖怪に識別用の属性を付ける。
 * 「次の手で危険になるマス」は、朱の斜線の模様と「×」の角印で示す（色だけにしない）。
 * 妖怪の札にマウスを乗せるか長押しすると、その妖怪のぶんだけを破線の枠で囲み、次の3手分の位置に「1」「2」「3」を薄く出す。
 * 盤面の上で指を 30px 以上動かして離すと、その向きに1手動く（スワイプ）。
 * 見つかって終わったら、見つけた妖怪の危険範囲だけを、同じ朱の斜線と「×」に破線の枠を重ねて残す（data-danger="found"）。
 * 見覚えた手では、増えた得点の理由を、童のそばの札に出す（次の手で消える。GainLabel）。
 * 新しい形を見覚えた手では、その墨絵を大きく出して、盤面の上の扇へ吸い込ませる（次の手で消える。InkBloom）。
 * 襟の守りが身代わりになった手では、盤面の明かりが1度だけ、ふっと消えて戻る。
 * 手を打つと、駒が前のマスから短く滑る。今夜見覚えた妖怪の札は墨絵になる（どちらも Pieces.tsx）。
 * 行列の妖怪は角丸の枠、辻の妖怪は四角い枠（data-kind）。
 * 通行に関わる目印（川・橋・松）と、朝日の差す列（data-sunlit）も示す。
 * 見た目だけの目印: 大路と小路は地の濃淡（data-road）、子の刻の格子戸は盤面の外枠の飾り（data-lattice）。
 */
import React from 'react';
import type { RefObject } from 'react';
import styled, { css, keyframes } from 'styled-components';
import { isCloseCall } from '../../domain/close-call';
import { isSunlitAt, placementsAt, yokaiDangerCellsAt } from '../../domain/danger';
import type { HourBoard, Terrain } from '../../domain/hour-board';
import type { HourId } from '../../domain/rules';
import { BOARD_SIZE, isSamePosition, movePosition, toPositionKey } from '../../domain/position';
import type { Direction, Position } from '../../domain/position';
import type { ScoreGain } from '../../domain/score';
import { nextDangerCellsOf, okamiPositionOf } from '../../domain/turn';
import type { GameState } from '../../domain/turn';
import type { YokaiId } from '../../domain/yokai';
import { COLORS } from '../colors';
import { FLOOR_ART, FLOOR_BRIGHTNESS } from '../floor-art';
import { CALMED_SHU, floorCellLayers } from '../floor-style';
import type { CellGround } from '../floor-style';
import { chooseLabelSpot } from '../gain-label-spot';
import { useSwipe } from '../hooks/use-swipe';
import { ROAD_NAMES, hasLattice, hasRoads, roadKindAt } from '../landmarks';
import type { RoadKind } from '../landmarks';
import type { YokaiFocus } from '../hooks/use-yokai-focus';
import { GainLabel } from './GainLabel';
import { InkBloom } from './InkBloom';
import { PlayerPiece, YokaiPiece } from './Pieces';
import { SongRing } from './SongRing';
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

/** 格子戸の飾りが、盤面の外へはみ出す幅（px）。画面の左右の余白（16px）に収まる */
export const LATTICE_WIDTH_PX = 6;

/** 火が消えて戻るまでの長さ（ミリ秒） */
export const FIRE_OUT_MS = 900;

// 亥の刻の絵は、門の石段が上の1列（築地塀と門）の下に収まるよう、少し広げて下へ寄せる
const GATE_FIT = 'center bottom / 108%';

// 子の刻の、家々の格子戸。盤面の外枠にだけ出す（マスの中には描かない）
const latticeFrame = css`
  &::before {
    content: '';
    position: absolute;
    inset: -${LATTICE_WIDTH_PX + 2}px;
    z-index: -1;
    background-image:
      repeating-linear-gradient(90deg, ${COLORS.sumi} 0 2px, transparent 2px 7px),
      repeating-linear-gradient(0deg, ${COLORS.sumi} 0 2px, transparent 2px 7px);
    pointer-events: none;
  }
`;

// 盤の地の絵。格子戸の飾り（::before）より上、マスより下に敷く
const floorPicture = css<{ $floor: HourId | undefined }>`
  &::after {
    content: '';
    position: absolute;
    inset: 0;
    z-index: -1;
    background: ${COLORS.kuro} ${({ $floor }) => $floor && `url(${FLOOR_ART[$floor]})`} ${({ $floor }) => ($floor === 'boar' ? GATE_FIT : 'center / cover')} no-repeat;
    filter: brightness(${({ $floor }) => $floor && FLOOR_BRIGHTNESS[$floor]});
    pointer-events: none;
  }
`;

const Grid = styled.div<{ $guarded: boolean; $lattice: boolean; $floor: HourId | undefined }>`
  position: relative;
  /* 外枠の飾りを、盤面の地の下・画面の地の上に重ねるため */
  isolation: isolate;
  ${({ $lattice }) => $lattice && latticeFrame}
  ${({ $floor }) => $floor !== undefined && floorPicture}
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

// 危険と朝日の模様は、地の目印（道の濃淡）より優先する。地の模様の刻みを引き継がない
const dangerPattern = css`
  background-image: repeating-linear-gradient(45deg, ${COLORS.shu} 0 3px, transparent 3px 10px);
  background-size: auto;
`;

// 歌を構えているあいだは、次の1手で効かなくなる危険の印を、薄くする
const calmedPattern = css`
  background-image: repeating-linear-gradient(45deg, ${CALMED_SHU} 0 3px, transparent 3px 10px);
  background-size: auto;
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
  background-size: auto;
`;

// 道でない地面は、漆黒の細かい点を打って沈める（地の色は、黒と漆黒だけを使う）
const offRoadPattern = css`
  background-image: radial-gradient(${COLORS.shikkoku} 0.9px, transparent 1.4px);
  background-size: 6px 6px;
`;

// 小路は、マスのまんなか半分の幅だけを道（黒の地）にする
const kojiPattern = css`
  background-image:
    linear-gradient(0deg, transparent 0 25%, ${COLORS.kuro} 25% 75%, transparent 75% 100%),
    radial-gradient(${COLORS.shikkoku} 0.9px, transparent 1.4px);
  background-size:
    100% 100%,
    6px 6px;
`;

const rangeFrame = css`
  outline: 2px dashed ${COLORS.kinari};
  outline-offset: -4px;
`;

const Cell = styled.div<{
  $danger: boolean;
  $terrain: Terrain;
  $reachable: boolean;
  $inRange: boolean;
  $sunlit: boolean;
  $ground: CellGround;
  $calmed: boolean;
  /** 地の絵の上に重ねる層。絵の無い盤面では undefined */
  $layers: string | undefined;
}>`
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
  ${({ $ground }) => $ground === 'off-road' && offRoadPattern}
  ${({ $ground }) => $ground === 'koji' && kojiPattern}
  ${({ $terrain }) => $terrain === 'wall' && wallPattern}
  ${({ $terrain }) => $terrain === 'river' && riverPattern}
  ${({ $sunlit }) => $sunlit && sunlitPattern}
  ${({ $danger, $calmed }) => $danger && ($calmed ? calmedPattern : dangerPattern)}
  ${({ $layers }) =>
    $layers !== undefined &&
    css`
      background: ${$layers};
    `}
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

const DangerMark = styled.span<{ $calmed: boolean }>`
  ${cornerMark}
  right: 0;
  color: ${COLORS.shu};
  opacity: ${({ $calmed }) => ($calmed ? 0.35 : 1)};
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

type BoardProps = {
  readonly board: HourBoard;
  readonly state: GameState;
  /** 直前の手を打つ前の状態。刻の始めでは undefined */
  readonly before: GameState | undefined;
  /** 直前の手で、今夜はじめて見覚えた妖怪 */
  readonly newlyMemorized: ReadonlyArray<YokaiId>;
  /** 大きな墨絵をまだ出していないか（同じ手で2度は出さない） */
  readonly isBlooming: boolean;
  readonly onBloomEnd: () => void;
  /** 盤面の上の扇の列（大きな墨絵が飛んでいく先） */
  readonly fansRef: RefObject<HTMLElement | null>;
  readonly focus: YokaiFocus;
  /** 歌を構えているか（次の1手だけ危険が効かないので、危険の印を薄くする。印の場所は変えない） */
  readonly isSongArmed: boolean;
  /** 直前の手を、歌いながら打ったか（童から墨の輪を広げる） */
  readonly hasSung: boolean;
  /** 盤の地の絵を敷くか（絵を読み込めていれば） */
  readonly hasFloor: boolean;
  /** 直前の手で増えた得点の理由。空なら、何も出さない */
  readonly gains: ReadonlyArray<ScoreGain>;
  /** 見つかって終わったとき、見つけた妖怪の危険マス。それまでは空 */
  readonly foundCells: ReadonlyArray<Position>;
  readonly onMove: (direction: Direction) => void;
};

type CellView = {
  readonly position: Position;
  readonly terrain: Terrain;
  readonly hasPlayer: boolean;
  /** このマスにいる妖怪（送り狼を含む） */
  readonly yokai: ReadonlyArray<YokaiId>;
  readonly alerted: ReadonlyArray<YokaiId>;
  /** next: 次の手で危険。found: 見つかって終わったときの、見つけた妖怪の危険範囲 */
  readonly danger: 'next' | 'found' | undefined;
  readonly isSunlit: boolean;
  /** 見ている妖怪の、次の手の危険範囲に入っているか */
  readonly rangeOf: YokaiId | undefined;
  /** 見ている妖怪が、何手先にこのマスへ来るか（1〜3。来なければ空） */
  readonly trail: ReadonlyArray<number>;
  /** 見た目だけの目印。道（大路・小路）か、道のある刻の、道でない地面か */
  readonly road: RoadKind | undefined;
  readonly isOffRoad: boolean;
  readonly moveDirection: Direction | undefined;
};

const toKeySet = (cells: ReadonlyArray<Position>): ReadonlySet<string> => new Set(cells.map(toPositionKey));

// いまの配置。送り狼は、プレイヤーの動きから位置が決まる
const placedYokai = (board: HourBoard, state: GameState): ReadonlyArray<{ readonly yokai: YokaiId; readonly position: Position }> => {
  const okami = okamiPositionOf(board, state);
  return [
    ...placementsAt(board, state.step).map(({ yokai, position }) => ({ yokai, position })),
    ...(okami ? [{ yokai: 'okami' as const, position: okami }] : []),
  ];
};

const yokaiByCell = (board: HourBoard, state: GameState): ReadonlyMap<string, ReadonlyArray<YokaiId>> =>
  placedYokai(board, state).reduce((cells, { yokai, position }) => {
    const key = toPositionKey(position);
    return new Map([...cells, [key, [...(cells.get(key) ?? []), yokai]]]);
  }, new Map<string, ReadonlyArray<YokaiId>>());

// 滑ってくる元のマス。いなかったものと、動いていないものは undefined
const slideFromOf = (from: Position | undefined, to: Position): Position | undefined =>
  from !== undefined && !isSamePosition(from, to) ? from : undefined;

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

const toCellViews = (
  board: HourBoard,
  state: GameState,
  focused: YokaiId | undefined,
  foundCells: ReadonlyArray<Position>
): ReadonlyArray<CellView> => {
  const isPlaying = state.status === 'playing';
  const nextDangerKeys = toKeySet(isPlaying ? nextDangerCellsOf(board, state) : []);
  const foundKeys = toKeySet(foundCells);
  const rangeKeys = focusedRangeKeys(board, state, isPlaying ? focused : undefined);
  const yokaiCells = yokaiByCell(board, state);
  const trail = focusedTrail(board, state, isPlaying ? focused : undefined);

  return ALL_CELLS.map((position) => {
    const key = toPositionKey(position);
    const yokai = yokaiCells.get(key) ?? [];
    const terrain = board.terrainAt(position);
    // 道の目印は、入れる地面のマスにだけ描く
    const road = terrain === 'ground' ? roadKindAt(board.hour, position) : undefined;
    return {
      position,
      terrain,
      road,
      isOffRoad: terrain === 'ground' && road === undefined && hasRoads(board.hour),
      hasPlayer: isSamePosition(position, state.player),
      yokai,
      // 送り狼は見覚えられても気づかない
      alerted: yokai.filter((one) => one !== 'okami' && state.alerted.includes(one)),
      danger: nextDangerKeys.has(key) ? 'next' : foundKeys.has(key) ? 'found' : undefined,
      isSunlit: isSunlitAt(board, state.step, position),
      rangeOf: rangeKeys.has(key) ? focused : undefined,
      trail: trail.get(key) ?? [],
      moveDirection: isPlaying
        ? DIRECTIONS.find((direction) => isSamePosition(movePosition(state.player, direction), position))
        : undefined,
    };
  });
};

const DANGER_NAMES = { next: '次の手で危険', found: '見つけた妖怪の危険範囲' } as const;

const describeCell = (view: CellView, isCalmed: boolean): string =>
  [
    `東へ${view.position.x + 1}、南へ${view.position.y + 1}`,
    TERRAIN_NAMES[view.terrain],
    view.road ? ROAD_NAMES[view.road] : '',
    view.hasPlayer ? '自分' : '',
    ...view.yokai.map((yokai) => YOKAI_FUDA[yokai]),
    view.alerted.length > 0 ? '気づかれている' : '',
    view.isSunlit ? '朝日' : '',
    view.danger ? `${DANGER_NAMES[view.danger]}${isCalmed ? '（歌の1手だけ効かない）' : ''}` : '',
    ...view.trail.map((ahead) => `見ている妖怪の${ahead}手先`),
  ]
    .filter((part) => part !== '')
    .join('、');

export const Board: React.FC<BoardProps> = ({
  board,
  state,
  before,
  newlyMemorized,
  isBlooming,
  onBloomEnd,
  fansRef,
  focus,
  isSongArmed,
  hasSung,
  hasFloor,
  gains,
  foundCells,
  onMove,
}) => {
  const swipe = useSwipe(onMove);
  const views = toCellViews(board, state, focus.focused, foundCells);
  const previousYokai = before ? placedYokai(board, before) : [];
  const newShapes = isBlooming ? placedYokai(board, state).filter(({ yokai }) => newlyMemorized.includes(yokai)) : [];
  const cellsWhere = (matches: (view: CellView) => boolean): ReadonlyArray<Position> =>
    views.filter(matches).map(({ position }) => position);
  const labelSpot = chooseLabelSpot(state.player, {
    yokaiCells: cellsWhere(({ yokai }) => yokai.length > 0),
    dangerCells: cellsWhere(({ danger }) => danger !== undefined),
  });
  return (
    <Grid
      role="group"
      aria-label="辻の盤面"
      // 手ごとに作り直して、身代わりが続いても、そのたびに火が消えるようにする
      key={state.guarded ? `guarded-${state.step}` : 'board'}
      data-guarded={state.guarded ? 'true' : undefined}
      $guarded={state.guarded}
      data-lattice={hasLattice(board.hour) ? 'true' : undefined}
      $lattice={hasLattice(board.hour)}
      data-calmed={isSongArmed ? 'true' : undefined}
      data-floor={hasFloor ? board.hour : undefined}
      $floor={hasFloor ? board.hour : undefined}
      {...swipe}
    >
      {views.map((view) => {
        const { position, moveDirection } = view;
        const ground = view.road ?? (view.isOffRoad ? 'off-road' : 'plain');
        return (
          <Cell
            key={toPositionKey(position)}
            role="img"
            aria-label={describeCell(view, isSongArmed)}
            data-x={position.x}
            data-y={position.y}
            data-terrain={view.terrain}
            data-road={view.road}
            data-danger={view.danger}
            data-range={view.rangeOf}
            data-trail={view.trail.length > 0 ? view.trail.join(' ') : undefined}
            $danger={view.danger !== undefined}
            $terrain={view.terrain}
            $ground={ground}
            $calmed={isSongArmed}
            $layers={
              hasFloor
                ? floorCellLayers({ position, terrain: view.terrain, ground, isDanger: view.danger !== undefined, isCalmed: isSongArmed, isSunlit: view.isSunlit })
                : undefined
            }
            $reachable={moveDirection !== undefined}
            data-sunlit={view.isSunlit ? 'true' : undefined}
            $inRange={view.rangeOf !== undefined || view.danger === 'found'}
            $sunlit={view.isSunlit}
            onClick={moveDirection ? () => onMove(moveDirection) : undefined}
          >
            {TERRAIN_MARKS[view.terrain] && <TerrainMark aria-hidden="true">{TERRAIN_MARKS[view.terrain]}</TerrainMark>}
            {view.yokai.map((yokai) => (
              <YokaiPiece
                key={yokai}
                yokai={yokai}
                position={position}
                slideFrom={slideFromOf(previousYokai.find((one) => one.yokai === yokai)?.position, position)}
                isAlerted={view.alerted.includes(yokai)}
                isMemorized={state.memorized.includes(yokai)}
                isNew={newlyMemorized.includes(yokai)}
                isUnderfoot={view.hasPlayer}
                handlers={focus.handlersFor(yokai)}
              />
            ))}
            {view.hasPlayer && (
              <PlayerPiece
                position={position}
                slideFrom={slideFromOf(before?.player, position)}
                isCloseCall={before !== undefined && isCloseCall(board, before, state)}
                step={state.step}
              />
            )}
            {view.danger && <DangerMark aria-hidden="true" $calmed={isSongArmed}>×</DangerMark>}
            {view.trail.length > 0 && <TrailMark aria-hidden="true">{view.trail.join('')}</TrailMark>}
          </Cell>
        );
      })}
      {/* 手ごとに作り直して、続けて見覚えても、前の墨絵を残さない。得点の理由の札は、この上に重ねる */}
      <InkBloom
        key={`bloom-${state.step}`}
        shapes={newShapes}
        player={state.player}
        labelSpot={labelSpot}
        fansRef={fansRef}
        isPaused={focus.focused !== undefined}
        onEnd={onBloomEnd}
      />
      {hasSung && isBlooming && <SongRing key={`song-${state.step}`} player={state.player} />}
      {/* 妖怪の危険範囲を見ているあいだは、範囲と数字を隠さないよう、理由を引っこめる */}
      {gains.length > 0 && focus.focused === undefined && (
        <GainLabel gains={gains} spot={labelSpot} />
      )}
    </Grid>
  );
};
