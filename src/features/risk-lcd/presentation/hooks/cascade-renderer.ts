import type { SegState } from './use-game-engine';
import { ROWS, LANES } from '../../domain/game-config';
import { isFakeRevealed, type FakeSign } from '../../domain/cycle-helpers';
import { createSegments, createSegTexts } from './segment-helpers';

/** カスケードフレーム描画のパラメータ */
export interface CascadeFrameParams {
  /** 現在の行インデックス */
  row: number;
  /** 障害物レーン配列 */
  obstacles: readonly number[];
  /** 「SAFE?」の表示（出さないサイクルは null） */
  fake: FakeSign | null;
  /** レーンごとの bf（予告開始行）を計算する関数 */
  calcBf: (lane: number) => number;
  /** 避難所レーン配列 */
  shelterLanes: readonly number[];
}

/** カスケードフレームの描画結果 */
export interface CascadeFrameResult {
  segs: (SegState | null)[][];
  texts: string[][];
  /** 接近中の危険レーン */
  dangerLanes: number[];
}

/**
 * カスケードアニメーションの1フレームを描画する純粋関数
 *
 * 各行（row）ごとに障害物の表示状態を計算する。
 */
export function renderCascadeFrame(params: CascadeFrameParams): CascadeFrameResult {
  const { row, obstacles, fake, calcBf, shelterLanes } = params;
  const segs = createSegments(shelterLanes);
  const texts = createSegTexts(shelterLanes);

  // 避難所のレーンは落ちてきても安全なので、「SAFE?」は出さない
  const sign = fake && !shelterLanes.includes(fake.lane) ? fake : null;
  const hidden = sign !== null && !isFakeRevealed(row, calcBf(sign.lane));

  if (sign && (hidden || !sign.falls)) {
    const { lane } = sign;
    for (let r = calcBf(lane); r <= row; r++) {
      const head = r === row;
      segs[lane][r] = hidden ? (head ? 'fake' : 'fakeTrail') : 'fakeSafe';
      texts[lane][r] = hidden ? (head ? 'SAFE?' : '?') : head ? '─SAFE─' : '・';
    }
  }

  obstacles.forEach((l) => {
    if (hidden && l === sign?.lane) return;
    const bf = calcBf(l);
    const shl = shelterLanes.includes(l);

    // 現在行に障害物セグメントを描画
    if (row >= bf) {
      if (shl) {
        segs[l][row] = 'shieldWarn';
        texts[l][row] = '╳';
      } else {
        segs[l][row] = 'warn';
        texts[l][row] = '╳';
      }
    }
    // 過去行を danger に更新
    for (let pr = bf; pr < row; pr++) {
      if (segs[l][pr] !== 'danger') {
        segs[l][pr] = shl ? 'shield' : 'danger';
        texts[l][pr] = shl ? '─' : '╳';
      }
    }
  });

  // 接近時の危険レーン判定
  const dangerLanes =
    row >= ROWS - 3
      ? obstacles.filter((l) => !shelterLanes.includes(l) && row >= calcBf(l) && !(hidden && l === sign?.lane))
      : [];

  return { segs, texts, dangerLanes };
}

/** ファイナルフレーム描画のパラメータ */
export interface FinalFrameParams {
  obstacles: readonly number[];
  /** 避難所レーン配列 */
  shelterLanes: readonly number[];
  /** 制限レーン配列 */
  restrictedLanes: readonly number[];
}

/** ファイナルフレームの描画結果 */
export interface FinalFrameResult {
  segs: (SegState | null)[][];
  texts: string[][];
}

/**
 * サイクル最終フレーム（判定直前）の表示を描画する純粋関数
 */
export function renderFinalFrame(params: FinalFrameParams): FinalFrameResult {
  const { obstacles, shelterLanes, restrictedLanes } = params;
  const segs = createSegments(shelterLanes);
  const texts = createSegTexts(shelterLanes);

  // 障害物レーンを全行 danger / impact で埋める
  obstacles.forEach((l) => {
    const shl = shelterLanes.includes(l);
    for (let r = 0; r < ROWS; r++) {
      segs[l][r] = shl ? 'shield' : 'danger';
      texts[l][r] = shl ? '─' : '╳';
    }
    if (!shl) {
      segs[l][ROWS - 1] = 'impact';
      texts[l][ROWS - 1] = '╳';
    }
  });

  // 安全レーン表示
  const mid = Math.floor(ROWS / 2);
  LANES.filter(
    (l) => (!obstacles.includes(l) && !restrictedLanes.includes(l)) || shelterLanes.includes(l),
  ).forEach((l) => {
    const isShl = shelterLanes.includes(l);
    segs[l][mid] = 'safe';
    texts[l][mid] = isShl ? 'SHELTER' : '─SAFE─';
  });

  return { segs, texts };
}
