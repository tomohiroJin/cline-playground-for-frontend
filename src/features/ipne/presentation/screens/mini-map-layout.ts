/**
 * 小地図の置き場所
 *
 * 戦場に重ねると敵や自分が隠れるので、画面の空いている所（戦場の下の帯・操作ボタンの右）から
 * 広く取れるほうを選ぶ。操作ボタンを出さない広い画面では、戦場の右の欄の下端に置く。
 */

interface Box {
  left: number;
  top: number;
  width: number;
  height: number;
}

/** ゲーム画面の大きさと、中にある戦場・操作ボタンの位置（px） */
export interface MiniMapSpace {
  width: number;
  height: number;
  field: Box;
  controls: Box;
}

export interface MiniMapLayout {
  left: number;
  top: number;
  size: number;
  /** 空いている所がなく、戦場に重なるか */
  coversField: boolean;
}

const MAX_SIZE = 200;
/** これより小さいと、部屋の形も印も読み取れない */
const MIN_SIZE = 96;
const MARGIN = 8;
/** 右の欄に置くときの上限。操作の列と能力値の一覧の下に収める */
const DESK_MAX_SIZE = 220;
const DESK_HEIGHT_RATIO = 0.4;
const DESK_MARGIN = 12;

const fitSize = (width: number, height: number): number =>
  Math.floor(Math.min(MAX_SIZE, width - MARGIN * 2, height - MARGIN * 2));

export const calculateMiniMapLayout = ({ width, height, field, controls }: MiniMapSpace): MiniMapLayout => {
  const fieldBottom = field.top + field.height;
  if (controls.width === 0) {
    const gutterLeft = field.left + field.width;
    const size = Math.min(DESK_MAX_SIZE, Math.floor(width - gutterLeft - MARGIN - DESK_MARGIN), Math.floor(height * DESK_HEIGHT_RATIO));
    if (size >= MIN_SIZE) {
      return { left: width - size - DESK_MARGIN, top: height - size - DESK_MARGIN, size, coversField: false };
    }
  }
  const bandHeight = controls.top - fieldBottom;
  const bandSize = fitSize(width, bandHeight);

  const controlsRight = controls.left + controls.width;
  const sideTop = Math.max(fieldBottom, controls.top - MARGIN);
  const sideSize = fitSize(width - controlsRight, height - sideTop);

  if (Math.max(bandSize, sideSize) < MIN_SIZE) {
    const size = Math.max(MIN_SIZE, Math.floor(field.height * 0.45));
    return {
      left: field.left + field.width - size - MARGIN, top: fieldBottom - size - MARGIN, size, coversField: true,
    };
  }
  if (bandSize >= sideSize) {
    return {
      left: Math.round((width - bandSize) / 2),
      top: Math.round(fieldBottom + (bandHeight - bandSize) / 2),
      size: bandSize,
      coversField: false,
    };
  }
  return { left: width - sideSize - MARGIN, top: height - sideSize - MARGIN, size: sideSize, coversField: false };
};
