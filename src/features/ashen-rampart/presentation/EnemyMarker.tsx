/**
 * 灰燼の城壁 - 敵マーカー
 *
 * 敵ごとの絵（art/enemy-art.tsx）とサイズで敵種を示し、HPバーは最大HPの絶対スケールで描く。
 * 飛ぶ敵は絵を少し浮かせ、下に楕円の影を置く（見た目の作り直しの設計書 §6）。
 * 束ねた場合は体数バッジを添える
 * （PoC 設計書 2026-07-29-ashen-rampart-realtime-deck-poc-design.md §9.3）。
 *
 * **セル座標を絶対配置するだけで、重なりを避けるオフセットは持たない。**
 * 同種は enemy-stack.ts が束ねるが、異種が同一位置に来ると完全に重なる。
 */
import React from 'react';
import styled from 'styled-components';
import type { EnemyStack } from './enemy-stack';
import { getEnemyVisual, getHpBarWidthPct, HP_BAR_COLOR } from './enemy-visual';
import { getEnemySpec } from '../domain/combat/enemies';
import { ArtIcon } from './art/ArtIcon';
import { enemyArtOf } from './art/enemy-art';
import { COLORS } from './theme';
import { TEXT_OUTLINE_SHADOW, OUTLINE_TEXT_COLOR } from './text-outline';

/**
 * 敵マーカーの縁取り（反復7 段階2・設計書 §4.0 b）
 *
 * 経路を明るくしたため、重装（紫）等は経路の地との差が小さくなった。
 * 背景色で1px 縁取って輪郭を保つ。絵の輪郭にも沿うよう drop-shadow を4方向に重ねる。
 */
const ENEMY_OUTLINE_PX = 1;
const ENEMY_OUTLINE_FILTER = [
  [ENEMY_OUTLINE_PX, 0],
  [-ENEMY_OUTLINE_PX, 0],
  [0, ENEMY_OUTLINE_PX],
  [0, -ENEMY_OUTLINE_PX],
]
  .map(([x, y]) => `drop-shadow(${x}px ${y}px 0 ${COLORS.dominant})`)
  .join(' ');

const Wrapper = styled.div<{ $left: number; $top: number }>`
  position: absolute;
  left: ${({ $left }) => $left}%;
  top: ${({ $top }) => $top}%;
  transform: translate(-50%, -50%);
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 2px;
  pointer-events: none;
  /* z 順序: セル(0) < エフェクト(1) < 守り手のHPバー(2) < 敵マーカー(3)。
     反復3 で守り手のHPバーが z-index:2 に入ったため、敵マーカーは
     さらに上の 3 に押し上げる（エフェクト・守り手HPのどちらにも埋もれない） */
  z-index: 3;
  filter: ${ENEMY_OUTLINE_FILTER};
`;

/** 絵の大きさ＝ sizePct（盤面幅に対する%）の倍率。絵は形の塗りより余白が多いので大きくする */
const ART_SCALE = 1.4;
/** 絵の上限＝マスの幅に対する割合。重装（7.5×1.4＝10.5cqw）も隣のマスへはみ出さない */
const ART_MAX_CELL_RATIO = 0.9;
/** 飛ぶ敵を浮かせる高さ（cqw） */
const FLYING_LIFT_CQW = 0.8;

/**
 * sizePct / HPバー幅は「盤面幅に対する割合（%）」として定義されている。
 * Frame 側で container-type: inline-size を宣言しているため、cqw
 * （コンテナのインライン方向サイズの1%）を使えば px 換算なしにそのまま
 * 盤面幅に追従するサイズになる。盤面が 360px まで縮んでも符号の比率が
 * 崩れない（設計書 §9.7 最小対応幅 360px）。
 */
const Figure = styled.div<{ $sizeCqw: number }>`
  position: relative;
  width: ${({ $sizeCqw }) => $sizeCqw}cqw;
  height: ${({ $sizeCqw }) => $sizeCqw}cqw;
`;

/** 絵の入れ物。飛ぶ敵だけ上へずらす */
const ArtHolder = styled.div<{ $flying: boolean }>`
  position: absolute;
  inset: 0;
  ${({ $flying }) => ($flying ? `transform: translateY(-${FLYING_LIFT_CQW}cqw);` : '')}
`;

/** 飛ぶ敵の足もとの影。地に着いていないことを影との隙間で示す */
const FlyingShadow = styled.div`
  position: absolute;
  left: 20%;
  right: 20%;
  bottom: -6%;
  height: 16%;
  border-radius: 50%;
  background: rgba(0, 0, 0, 0.35);
`;

const BarTrack = styled.div<{ $widthPct: number }>`
  width: ${({ $widthPct }) => $widthPct}cqw;
  height: 3px;
  background: ${COLORS.grid};
`;

const BarFill = styled.div<{ $ratio: number }>`
  width: ${({ $ratio }) => Math.max(0, Math.min(1, $ratio)) * 100}%;
  height: 100%;
  background: ${HP_BAR_COLOR};
`;

/** 束ねた敵の数。地の箱の代わりに縁取り文字にする（見た目の作り直し設計書 §10） */
const Badge = styled.span`
  font-size: 11px;
  font-weight: 700;
  color: ${OUTLINE_TEXT_COLOR};
  text-shadow: ${TEXT_OUTLINE_SHADOW};
`;

interface Props {
  stack: EnemyStack;
  /** 盤面のセル数 */
  columns: number;
  rows: number;
}

export const EnemyMarker: React.FC<Props> = ({ stack, columns, rows }) => {
  const visual = getEnemyVisual(stack.enemyId);
  const barWidthPct = getHpBarWidthPct(stack.maxHp);
  const label =
    stack.count > 1 ? `${visual.name} ${stack.count}体` : visual.name;
  const flying = getEnemySpec(stack.enemyId).flying;
  const sizeCqw = Math.min(visual.sizePct * ART_SCALE, (100 / columns) * ART_MAX_CELL_RATIO);
  return (
    <Wrapper
      $left={((stack.pos.x + 0.5) / columns) * 100}
      $top={((stack.pos.y + 0.5) / rows) * 100}
      role="img"
      aria-label={label}
      data-flying={flying ? 'true' : undefined}
    >
      <Figure $sizeCqw={sizeCqw}>
        {flying && <FlyingShadow data-mark="flying-shadow" aria-hidden="true" />}
        <ArtHolder $flying={flying}>
          <ArtIcon art={enemyArtOf(stack.enemyId)} artId={stack.enemyId} />
        </ArtHolder>
      </Figure>
      <BarTrack $widthPct={barWidthPct}>
        <BarFill $ratio={stack.maxHp === 0 ? 0 : stack.hp / stack.maxHp} />
      </BarTrack>
      {stack.count > 1 && <Badge>×{stack.count}</Badge>}
    </Wrapper>
  );
};
