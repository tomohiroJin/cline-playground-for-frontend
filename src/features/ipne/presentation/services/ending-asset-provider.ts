/**
 * エンディングアセットプロバイダー
 * domain層から分離したアセット参照を管理する
 */
import { Rating, RatingValue } from '../../domain/types/game-state';

import gameOverImage from '../../assets/images/ipne_game_over.webp';
import endingVideoS from '../../assets/videos/ipne_ending_s.mp4';

// ゲームオーバー画像パス（importでWebpackにバンドルされる）
const GAME_OVER_IMAGE = gameOverImage;

/**
 * ゲームオーバー画像パスを取得する
 * @returns 画像パス
 */
export function getGameOverImage(): string {
  return GAME_OVER_IMAGE;
}

/**
 * 評価に応じたエンディング動画パスを取得する
 * Sランクのみ動画が存在し、他のランクはnullを返す
 * @param rating 評価ランク
 * @returns 動画パス（Sランク以外はnull）
 */
export function getEndingVideo(rating: RatingValue): string | null {
  if (rating === Rating.S) {
    return endingVideoS;
  }
  return null;
}
