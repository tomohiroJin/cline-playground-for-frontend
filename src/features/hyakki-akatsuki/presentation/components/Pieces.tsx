/**
 * 盤面の駒（童と、妖怪の札）。
 *  - 駒の置き場所（外側の枠）は、手を打った瞬間に新しいマスへ移る。押す・触れる・長押しの判定は、いつもここで受ける
 *  - 見た目（内側の面）だけが、前のマスから短く滑ってくる。面は指やマウスを素通しするので、滑っている途中でも次の手を打てる
 *  - 今夜見覚えた妖怪の札は、墨絵に変わる。漢字は右下の隅に残す
 *  - 動きを減らす設定では、滑らせず、光らせず、絵だけを変える
 */
import React from 'react';
import styled, { css, keyframes } from 'styled-components';
import type { Position } from '../../domain/position';
import { yokaiKindOf } from '../../domain/yokai';
import type { YokaiId, YokaiKind } from '../../domain/yokai';
import { COLORS } from '../colors';
import type { YokaiFocus } from '../hooks/use-yokai-focus';
import { SHAPE_ART } from '../story-art';
import { MINCHO, YOKAI_FUDA } from '../yokai-fuda';

/** 駒が滑る長さ（ミリ秒） */
export const SLIDE_MS = 120;

/** 危険のすぐ隣で無事に終えたとき、童の縁が光る長さ（ミリ秒） */
export const GLOW_MS = 480;

/** 札が墨絵に変わる長さ（ミリ秒） */
export const INK_MS = 360;

const slide = keyframes`
  from { transform: translate(var(--slide-x), var(--slide-y)); }
  to { transform: none; }
`;

const glow = keyframes`
  0% { box-shadow: 0 0 0 0 ${COLORS.oudo}; }
  35% { box-shadow: 0 0 0 3px ${COLORS.oudo}, 0 0 12px 5px ${COLORS.oudo}; }
  100% { box-shadow: 0 0 0 0 transparent; }
`;

const inkIn = keyframes`
  from { opacity: 0; }
  to { opacity: 1; }
`;

const still = css`
  @media (prefers-reduced-motion: reduce) {
    animation: none;
  }
`;

const placeBase = css`
  position: relative;
  width: 80%;
  height: 80%;
  font-family: ${MINCHO};
  z-index: 1;
`;

// プレイヤーと同じマスにいる妖怪（足もとについた送り狼）は、右下に小さく出す
const underfoot = css`
  position: absolute;
  right: 0;
  bottom: 0;
  width: 46%;
  height: 46%;
  z-index: 2;
`;

const Place = styled.span<{ $underfoot: boolean }>`
  ${placeBase}
  ${({ $underfoot }) => $underfoot && underfoot}
`;

// 童は、同じマスへ滑りこんでくる妖怪より上に置く
const PlayerPlace = styled.span`
  ${placeBase}
  pointer-events: none;
`;

const faceBase = css`
  position: absolute;
  inset: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  box-sizing: border-box;
  background: ${COLORS.shikkoku};
  color: ${COLORS.kinari};
  line-height: 1;
  pointer-events: none;
`;

// 行列の妖怪は角丸の枠、辻の妖怪は四角い枠にして、形で見分ける
const YokaiFace = styled.span<{ $kind: YokaiKind; $underfoot: boolean; $slides: boolean }>`
  ${faceBase}
  border: 2px solid ${COLORS.kinari};
  border-radius: ${({ $kind }) => ($kind === 'tsuji' ? '0' : '8px')};
  font-size: ${({ $underfoot }) => ($underfoot ? '16px' : '28px')};
  ${({ $slides }) =>
    $slides &&
    css`
      animation: ${slide} ${SLIDE_MS}ms ease-out 1;
    `}
  ${still}
`;

// プレイヤーは丸い枠を二重にして、妖怪の札と形で見分ける
const PlayerFace = styled.span<{ $slides: boolean; $glows: boolean }>`
  ${faceBase}
  border: 4px double ${COLORS.kinari};
  border-radius: 50%;
  font-size: 22px;
  ${({ $slides, $glows }) =>
    $slides &&
    !$glows &&
    css`
      animation: ${slide} ${SLIDE_MS}ms ease-out 1;
    `}
  ${({ $slides, $glows }) =>
    $glows &&
    !$slides &&
    css`
      animation: ${glow} ${GLOW_MS}ms ease-out 1;
    `}
  ${({ $slides, $glows }) =>
    $glows &&
    $slides &&
    css`
      animation:
        ${slide} ${SLIDE_MS}ms ease-out 1,
        ${glow} ${GLOW_MS}ms ease-out 1;
    `}
  ${still}
`;

const Ink = styled.img<{ $kind: YokaiKind; $isNew: boolean }>`
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  border-radius: ${({ $kind }) => ($kind === 'tsuji' ? '0' : '6px')};
  object-fit: cover;
  /* 小さな札でも形が見えるよう、暗い墨絵を少し明るくする */
  filter: brightness(1.8);
  ${({ $isNew }) =>
    $isNew &&
    css`
      animation: ${inkIn} ${INK_MS}ms ease-in 1;
    `}
  ${still}
`;

// 墨絵の札の漢字。絵の明暗によらず読めるよう、漆黒の地を敷く
const CornerFuda = styled.span<{ $underfoot: boolean }>`
  position: absolute;
  right: -1px;
  bottom: -1px;
  padding: 1px;
  border-radius: 4px 0 0 0;
  background: ${COLORS.shikkoku};
  font-size: ${({ $underfoot }) => ($underfoot ? '12px' : '20px')};
`;

// 気づかれた印。札の左上に重ねる
const AlertMark = styled.span`
  position: absolute;
  top: -8px;
  left: -8px;
  padding: 0 3px;
  border: 1px solid ${COLORS.oudo};
  border-radius: 50%;
  background: ${COLORS.shikkoku};
  color: ${COLORS.oudo};
  font-family: sans-serif;
  font-size: 0.8rem;
  font-weight: 700;
  line-height: 1.2;
`;

/** マス1つぶんの動きが、面の大きさの何%か（面はマスの80%、足もとの札は46%。罫線のぶんを足す） */
const CELL_PERCENT = { normal: 130, underfoot: 226 } as const;

type SlideStyle = React.CSSProperties & Readonly<Record<'--slide-x' | '--slide-y', string>>;

const slideStyleOf = (from: Position | undefined, to: Position, isUnderfoot = false): SlideStyle | undefined => {
  if (from === undefined) return undefined;
  const unit = CELL_PERCENT[isUnderfoot ? 'underfoot' : 'normal'];
  return { '--slide-x': `${(from.x - to.x) * unit}%`, '--slide-y': `${(from.y - to.y) * unit}%` };
};

const describeFrom = (from: Position | undefined): string | undefined => from && `${from.x},${from.y}`;

type YokaiPieceProps = {
  readonly yokai: YokaiId;
  readonly position: Position;
  /** 滑ってくる元のマス。動いていなければ undefined */
  readonly slideFrom: Position | undefined;
  readonly isAlerted: boolean;
  /** 今夜見覚えたか（墨絵にする） */
  readonly isMemorized: boolean;
  /** 直前の手で見覚えたか（墨がにじむように出す） */
  readonly isNew: boolean;
  /** 童と同じマスにいるか */
  readonly isUnderfoot: boolean;
  readonly handlers: ReturnType<YokaiFocus['handlersFor']>;
};

export const YokaiPiece: React.FC<YokaiPieceProps> = ({
  yokai,
  position,
  slideFrom,
  isAlerted,
  isMemorized,
  isNew,
  isUnderfoot,
  handlers,
}) => {
  const kind = yokaiKindOf(yokai);
  return (
    <Place
      data-piece="yokai"
      data-yokai={yokai}
      data-kind={kind}
      data-alerted={isAlerted ? 'true' : undefined}
      data-ink={isMemorized ? 'true' : undefined}
      data-slide-from={describeFrom(slideFrom)}
      aria-hidden="true"
      $underfoot={isUnderfoot}
      {...handlers}
    >
      <YokaiFace $kind={kind} $underfoot={isUnderfoot} $slides={slideFrom !== undefined} style={slideStyleOf(slideFrom, position, isUnderfoot)}>
        {isMemorized ? (
          <>
            <Ink
              src={SHAPE_ART[yokai].src}
              alt=""
              style={{ objectPosition: `${SHAPE_ART[yokai].focusX}% 50%` }}
              draggable={false}
              $kind={kind}
              $isNew={isNew}
            />
            <CornerFuda $underfoot={isUnderfoot}>{YOKAI_FUDA[yokai]}</CornerFuda>
          </>
        ) : (
          YOKAI_FUDA[yokai]
        )}
        {isAlerted && <AlertMark>!</AlertMark>}
      </YokaiFace>
    </Place>
  );
};

type PlayerPieceProps = {
  readonly position: Position;
  readonly slideFrom: Position | undefined;
  /** 危険のすぐ隣で、無事に手を終えたか（縁を1度だけ光らせる） */
  readonly isCloseCall: boolean;
  readonly step: number;
};

export const PlayerPiece: React.FC<PlayerPieceProps> = ({ position, slideFrom, isCloseCall, step }) => (
  <PlayerPlace
    data-piece="player"
    data-slide-from={describeFrom(slideFrom)}
    data-close-call={isCloseCall ? 'true' : undefined}
    aria-hidden="true"
  >
    {/* その場で休んだ手でも光らせ直すため、手ごとに作り直す */}
    <PlayerFace key={step} $slides={slideFrom !== undefined} $glows={isCloseCall} style={slideStyleOf(slideFrom, position)}>
      童
    </PlayerFace>
  </PlayerPlace>
);
