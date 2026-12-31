/**
 * KEYS & ARMS — Canvas描画ユーティリティ
 * LCD風描画ヘルパー関数群。
 */
import { ON, BG, GH } from './palette';
import { TAU } from '../../domain/math';
import type { DrawingAPI } from './drawing-api';
import type { SpriteData } from './sprite-data';

/**
 * 左右の矢印。配信される Press Start 2P に ↑↓ はあるが ←→ は無く、
 * 端末ごとに違う書体で小さく潰れるため、図形で描く
 */
const SIDE_ARROW = /([←→])/;

/**
 * 描画ヘルパーモジュールを生成する
 * @param $ CanvasRenderingContext2D
 */
export function createRendering($: CanvasRenderingContext2D): DrawingAPI {
  /** LCD on/off カラー */
  const lcdFg = (on: boolean): string => on ? ON : GH;
  const lcdBg = (on: boolean): string => on ? BG : 'rgba(176,188,152,0.3)';

  /** 塗りつぶし円 */
  function circle(x: number, y: number, r: number): void {
    $.beginPath(); $.arc(x, y, r, 0, TAU); $.fill();
  }

  /** ストローク円 */
  function circleS(x: number, y: number, r: number): void {
    $.beginPath(); $.arc(x, y, r, 0, TAU); $.stroke();
  }

  /** ON色フィル（アルファ指定） */
  function onFill(alpha: number): void { $.fillStyle = ON; $.globalAlpha = alpha; }

  /** ON色ストローク（アルファ・線幅指定） */
  function onStroke(alpha: number, lw: number = 1): void { $.strokeStyle = ON; $.lineWidth = lw; $.globalAlpha = alpha; }

  /** LCD矩形描画 */
  function rect(a: number, b: number, w: number, h: number, on: boolean): void { $.fillStyle = lcdFg(on); $.fillRect(Math.round(a), Math.round(b), w, h); }

  /** 左右の矢印。(a, b) を左上とする1文字分のますに描く。小さくてもにじまないよう、縦1列ずつ点の単位で塗る */
  function sideArrow(toRight: boolean, a: number, b: number, sz: number): void {
    const length = Math.round(sz * .8), headHalf = Math.floor((sz - 1) / 2), shaftHalf = sz >= 8 ? 1 : 0;
    for (let i = 0; i < length; i++) {
      const half = i <= headHalf ? i : shaftHalf; // i は先端からの距離
      const x = toRight ? length - 1 - i : i;
      $.fillRect(Math.round(a) + x, b + headHalf - half, 1, half * 2 + 1);
    }
  }

  /** 左右の矢印を含むテキスト。矢印のところで区切り、左から順に並べる */
  function txtWithSideArrows(s: string, a: number, b: number, sz: number, centered: boolean): void {
    const parts = s.split(SIDE_ARROW).filter(part => part !== '');
    const widths = parts.map(part => SIDE_ARROW.test(part) ? sz : $.measureText(part).width);
    let x = centered ? a - widths.reduce((sum, w) => sum + w, 0) / 2 : a;
    $.textAlign = 'left';
    parts.forEach((part, i) => {
      if (SIDE_ARROW.test(part)) sideArrow(part === '→', x, b, sz);
      else $.fillText(part, x, b);
      x += widths[i];
    });
  }

  /** テキスト描画 */
  function txt(s: string, a: number, b: number, sz?: number, on?: boolean, al?: CanvasTextAlign): void {
    $.fillStyle = lcdFg(on === undefined || on);
    $.font = (sz || 8) + 'px "Press Start 2P"'; $.textAlign = al || 'left'; $.textBaseline = 'top';
    if (SIDE_ARROW.test(s)) txtWithSideArrows(s, Math.round(a), Math.round(b), sz || 8, al === 'center');
    else $.fillText(s, Math.round(a), Math.round(b));
  }

  /** 中央揃えテキスト */
  function txtC(s: string, a: number, b: number, sz?: number, on?: boolean): void { txt(s, a, b, sz, on, 'center'); }

  /** スプライトピクセル描画。flip=trueで左右反転 */
  function px(data: SpriteData, dx: number, dy: number, s: number, on: boolean, flip?: boolean): void {
    const w = data[0].length;
    for (let r = 0; r < data.length; r++) for (let c = 0; c < w; c++) {
      const v = data[r][flip ? w - 1 - c : c];
      if (v === 1) { $.fillStyle = lcdFg(on); $.fillRect(dx + c * s, dy + r * s, s, s); }
      if (v === 2) { $.fillStyle = lcdBg(on); $.fillRect(dx + c * s, dy + r * s, s, s); }
    }
  }

  function drawK(spr: SpriteData, x: number, y: number, s: number, on: boolean, dir: number): void { px(spr, x, y, s, on, dir < 0); }

  /* ============ アイコン描画関数 ============ */
  function iHeart(a: number, b: number, on: boolean): void {
    $.fillStyle = lcdFg(on); $.beginPath(); $.arc(a + 4, b + 4, 4, 0, TAU); $.arc(a + 12, b + 4, 4, 0, TAU); $.fill();
    $.beginPath(); $.moveTo(a, b + 6); $.lineTo(a + 8, b + 14); $.lineTo(a + 16, b + 6); $.fill();
  }
  function iGem(a: number, b: number, on: boolean): void {
    $.fillStyle = lcdFg(on); $.beginPath(); $.moveTo(a + 8, b); $.lineTo(a + 16, b + 9); $.lineTo(a + 8, b + 18);
    $.lineTo(a, b + 9); $.closePath(); $.fill();
    if (on) { $.fillStyle = BG; $.fillRect(a + 5, b + 5, 4, 4); }
  }
  function iSlime(a: number, b: number, on: boolean): void {
    $.fillStyle = lcdFg(on); $.beginPath(); $.ellipse(a + 10, b + 12, 10, 8, 0, 0, TAU); $.fill();
    $.fillStyle = on ? BG : GH; $.fillRect(a + 4, b + 9, 4, 3); $.fillRect(a + 12, b + 9, 4, 3);
  }
  function iGoblin(a: number, b: number, on: boolean): void {
    $.fillStyle = lcdFg(on); $.fillRect(a + 3, b, 14, 10); $.fillRect(a - 1, b + 3, 5, 4); $.fillRect(a + 16, b + 3, 5, 4);
    $.fillRect(a + 2, b + 11, 16, 10); $.fillRect(a + 4, b + 22, 5, 5); $.fillRect(a + 11, b + 22, 5, 5);
    $.fillStyle = on ? BG : GH; $.fillRect(a + 5, b + 3, 4, 3); $.fillRect(a + 11, b + 3, 4, 3);
  }
  function iSkel(a: number, b: number, on: boolean): void {
    $.fillStyle = lcdFg(on); $.fillRect(a + 3, b, 14, 10); $.fillRect(a + 8, b + 10, 4, 12);
    $.fillRect(a + 2, b + 12, 16, 2); $.fillRect(a + 2, b + 16, 16, 2); $.fillRect(a + 4, b + 22, 5, 6); $.fillRect(a + 11, b + 22, 5, 6);
    $.fillStyle = on ? BG : GH; $.fillRect(a + 5, b + 2, 4, 4); $.fillRect(a + 11, b + 2, 4, 4); $.fillRect(a + 7, b + 7, 6, 2);
  }
  function iBoss(a: number, b: number, on: boolean): void {
    $.fillStyle = lcdFg(on); circle(a, b, 24); $.fillStyle = lcdBg(on); circle(a, b, 18);
    $.fillStyle = lcdFg(on); circle(a, b - 2, 12);
    $.fillStyle = on ? BG : GH; $.fillRect(a - 9, b - 6, 4, 4); $.fillRect(a - 2, b - 6, 4, 4); $.fillRect(a + 5, b - 6, 4, 4);
    $.fillRect(a - 4, b + 3, 8, 3); $.fillStyle = lcdFg(on);
    $.beginPath(); $.moveTo(a - 11, b - 12); $.lineTo(a - 7, b - 22); $.lineTo(a - 3, b - 12); $.fill();
    $.beginPath(); $.moveTo(a + 3, b - 12); $.lineTo(a + 7, b - 22); $.lineTo(a + 11, b - 12); $.fill();
  }
  function iArmDown(a: number, b: number, on: boolean): void {
    $.fillStyle = lcdFg(on); $.fillRect(a + 2, b, 6, 28); $.fillRect(a - 2, b + 26, 5, 5);
    $.fillRect(a + 7, b + 26, 5, 5); $.fillRect(a, b + 30, 10, 3);
  }
  function iArmUp(a: number, b: number, on: boolean): void {
    $.fillStyle = lcdFg(on); $.fillRect(a + 2, b, 6, 12); $.fillRect(a, b + 10, 10, 4);
  }

  /** globalAlpha をセットし、fn 実行後に 1.0 にリセットする */
  function withAlpha(alpha: number, fn: () => void): void {
    $.globalAlpha = alpha;
    fn();
    $.globalAlpha = 1;
  }

  return {
    $, lcdFg, lcdBg,
    circle, circleS, onFill, onStroke,
    rect, txt, txtC, px, drawK,
    iHeart, iGem, iSlime, iGoblin, iSkel, iBoss, iArmDown, iArmUp,
    withAlpha
  };
}
