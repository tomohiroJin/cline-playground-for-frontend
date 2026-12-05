/**
 * 灰燼の城壁 - 設置物の台座
 *
 * 札の絵（個体）×サイズ（コスト）で描く（見た目の作り直しの設計書 §6）。
 * 敵マーカーが「動く小さな絵」なのに対し、台座は「固定された大きな絵」で
 * 図と地を分ける。クリックは下のセルボタンが受けるため pointer-events を持たない。
 *
 * z 順序: 台座(0) < エフェクト(1) < 状態バー(2) < 敵マーカー(3)。
 * 台座はセルの地であり、攻撃エフェクトを隠してはならない。
 *
 * 以前の「形（clip-path）＋漢字1字」は札の絵1つに置き換えた。絵は clip-path で
 * 切らず、Plate いっぱいに描く。
 *
 * 強化した札（`<基の id>+`）は絵の上に金の縁と星（UpgradeMark）を重ねる。
 * 台座は position: absolute なので、印はそのまま台座の箱に重なる。
 *
 * **再点火可能な燠火（isReady）は絵の周りに好機色の光を足す。** 状態バーが
 * 100%になるだけでは合図として弱く、手札もマナも尽きた終盤に唯一操作できる
 * 燠火の押し逃しがランを失わせる（実プレイ判定で判明した回帰）。光は輪郭の
 * 外側を太らせるため、色だけでなく形の大きさの変化としても読める。
 */
import React from 'react';
import styled, { css, keyframes } from 'styled-components';
import type { PlateModel } from './board-plates';
import { roleLabelOf } from './unit-visual';
import { ArtIcon } from './art/ArtIcon';
import { cardArtOf } from './art/card-art';
import { UpgradeMark } from './art/UpgradeMark';
import { isUpgradedId } from '../domain/cards/card-upgrade';
import { COLORS } from './theme';

/** 配置された瞬間だけ小さく現れる。置けたことのフィードバック */
const popIn = keyframes`
  from { transform: translate(-50%, -50%) scale(0.7); opacity: 0; }
  to { transform: translate(-50%, -50%) scale(1); opacity: 1; }
`;

/** 撃った瞬間だけ脈動させる。装飾ではなく「今起きたこと」の合図 */
const firePulse = keyframes`
  from { opacity: 0.95; }
  to { opacity: 0.45; }
`;

/** 台座の影。草原の上で絵を浮かせる */
const PLATE_SHADOW = 'drop-shadow(0 0.4cqw 0.3cqw rgba(0, 0, 0, 0.5))';

/** 石壁の横長プレート。セル辺に対する幅・高さの割合（%） */
const WIDE_WIDTH_PCT = 90;
const WIDE_HEIGHT_PCT = 45;

/**
 * 台座の枠。位置・大きさ・動きだけを持ち、clip-path は持たない
 *
 * 動きをここに置くのは、絵と影が一体で現れ・脈動するようにするため。
 */
const Plate = styled.div<{
  $left: number;
  $top: number;
  $widthCqw: number;
  $heightCqw: number;
  $firing: boolean;
  $ready: boolean;
}>`
  position: absolute;
  left: ${({ $left }) => $left}%;
  top: ${({ $top }) => $top}%;
  transform: translate(-50%, -50%);
  width: ${({ $widthCqw }) => $widthCqw}cqw;
  height: ${({ $heightCqw }) => $heightCqw}cqw;
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 0;
  /* 台座の影。燠火が操作を待っているときは好機色の光を重ねる */
  filter: ${({ $ready }) =>
    $ready
      ? `${PLATE_SHADOW} drop-shadow(0 0 0.8cqw ${COLORS.opportunity})`
      : PLATE_SHADOW};
  pointer-events: none;
  animation: ${popIn} 200ms ease-out;

  ${({ $firing }) =>
    $firing
      ? css`
          /*
            発射時は脈動を加える。

            【重要】popIn は $firing の両分岐で animation-name のリストに含め続けること。
            CSS Animations 仕様では、animation-name 計算値が変わるとき、
            名前が一度リストから消えて再登場すると「新たに追加された」扱いになり、
            アニメーションが再生し直される。

            もし $firing 分岐から popIn を外すと、$firing が false に戻ったとき
            popIn が再度リストに現れ、敵に当たるたびに台座が拡大縮小して
            現れ直す（ポップインが何度もリピート）という欠陥が発生する。

            これを防ぐには、animation-name がリストから一度も消えないよう、
            両分岐に popIn を含める（= 名前の継続性を保つ）。

            実時間: popIn 200ms + firePulse 300ms (150ms × alternate 2)
            の並行実行で 300ms（全体制約内）。
          */
          animation: ${popIn} 200ms ease-out, ${firePulse} 150ms ease-out alternate 2;
        `
      : ''}

  @media (prefers-reduced-motion: reduce) {
    animation: none;
  }
`;

interface Props {
  plate: PlateModel;
  /** 盤面のセル数 */
  columns: number;
  rows: number;
}

export const UnitPlate: React.FC<Props> = ({ plate, columns, rows }) => {
  const { visual, pos } = plate;
  // sizePct は「セル辺に対する割合」だが、cqw は「盤面幅に対する割合」。
  // セル辺は盤面幅の 1/columns なので、両者を掛けて cqw へ換算する。
  // 単位を混ぜると横長プレートだけ縮尺が狂うため、ここで一度に確定させる。
  const cellCqw = 100 / columns;
  const widthCqw = ((visual.isWide ? WIDE_WIDTH_PCT : visual.sizePct) / 100) * cellCqw;
  const heightCqw = ((visual.isWide ? WIDE_HEIGHT_PCT : visual.sizePct) / 100) * cellCqw;
  return (
    <Plate
      data-testid={`unit-plate-${pos.x}-${pos.y}`}
      data-role={visual.role}
      aria-label={`${roleLabelOf(visual.role)} ${visual.name}`}
      $left={((pos.x + 0.5) / columns) * 100}
      $top={((pos.y + 0.44) / rows) * 100}
      $widthCqw={widthCqw}
      $heightCqw={heightCqw}
      $firing={plate.isFiring}
      $ready={plate.isReady}
      data-ready={plate.isReady ? 'true' : undefined}
      data-upgraded={isUpgradedId(plate.cardId) ? 'true' : undefined}
    >
      <ArtIcon art={cardArtOf(plate.cardId)} artId={plate.cardId} data-mark="art" />
      {isUpgradedId(plate.cardId) && <UpgradeMark />}
    </Plate>
  );
};
