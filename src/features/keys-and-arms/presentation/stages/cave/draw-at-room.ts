/**
 * 1周目の部屋の座標で描く絵を、その周の部屋へずらして描く
 */
import { POS } from '../../../domain/constants';

/**
 * @param home 絵の座標の基準になっている部屋（1周目の部屋）
 * @param room 描きたい部屋
 */
export function drawAtRoom($: CanvasRenderingContext2D, home: number, room: number, draw: () => void): void {
  $.save();
  $.translate(POS[room].x - POS[home].x, POS[room].y - POS[home].y);
  draw();
  $.restore();
}
