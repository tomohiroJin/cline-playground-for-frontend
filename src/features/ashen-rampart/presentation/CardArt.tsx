/**
 * 灰燼の城壁 - 手札・デッキ構成・獲得の3択で使う札の絵
 *
 * 盤面の台座（UnitPlate）と同じ cardArtOf(id) の絵を描く。手札の絵と盤面の絵が
 * 一致して初めて「自分が置いたものが何か」が繋がる（見た目の作り直しの設計書 §2 の2）。
 * 呪文と徴発は盤面に残らないため、この2種の絵は手札とデッキ構成・獲得にしか現れない。
 *
 * 強化した札（`<基の id>+`）は基の絵の上に金の縁と星（UpgradeMark）を重ねる。
 *
 * 大きさは本人の選択（2026-12-04）で約36px。手札の狭い画面での縮小は呼び出し側
 * （HandArea）が外側から上書きする。
 */
import React from 'react';
import styled from 'styled-components';
import { getUnitVisual } from './unit-visual';
import { ArtIcon } from './art/ArtIcon';
import { cardArtOf } from './art/card-art';
import { UpgradeMark } from './art/UpgradeMark';
import { isUpgradedId } from '../domain/cards/card-upgrade';

/** 札の絵の既定の大きさ（px） */
export const CARD_ART_SIZE_PX = 36;

const Frame = styled.span<{ $sizePx: number }>`
  /* 強化した札の印（UpgradeMark）を絵の箱に重ねる基準 */
  position: relative;
  display: inline-flex;
  flex: none;
  width: ${({ $sizePx }) => $sizePx}px;
  height: ${({ $sizePx }) => $sizePx}px;
  vertical-align: middle;
`;

interface Props {
  cardId: string;
  sizePx?: number;
}

export const CardArt: React.FC<Props> = ({ cardId, sizePx = CARD_ART_SIZE_PX }) => (
  <Frame
    data-testid={`card-art-${cardId}`}
    data-role={getUnitVisual(cardId).role}
    aria-hidden="true"
    data-upgraded={isUpgradedId(cardId) ? 'true' : undefined}
    $sizePx={sizePx}
  >
    <ArtIcon art={cardArtOf(cardId)} artId={cardId} />
    {isUpgradedId(cardId) && <UpgradeMark />}
  </Frame>
);
