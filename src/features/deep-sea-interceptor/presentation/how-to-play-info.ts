// ============================================================================
// Deep Sea Interceptor - 遊び方の文言
// ============================================================================

import {
  COMBO_TIMEOUT_MS, COMBO_MULTIPLIER_INCREMENT, CONFIG, GRAZE_SCORE, MAX_COMBO_MULTIPLIER,
} from '../domain/constants';
import type { ItemType } from '../domain/types';

/** 操作の一覧（README の操作表と同じ内容にする） */
export const CONTROLS: readonly { action: string; keyboard: string; touch: string }[] = [
  { action: '移動', keyboard: '矢印キー / W A S D', touch: '左下のスティック' },
  { action: 'ショット', keyboard: 'Z（押し続けると連射）', touch: 'SHOT（押し続けると連射）' },
  { action: 'チャージ', keyboard: 'X を押し続けて離す', touch: 'CHARGE を押し続けて離す' },
  { action: 'ポーズ・再開', keyboard: 'P / Esc', touch: '左上の Ⅱ' },
];

/** スコアを伸ばすしくみの説明 */
export const SCORING_TIPS: readonly { name: string; text: string }[] = [
  {
    name: 'コンボ',
    text: `${COMBO_TIMEOUT_MS / 1000}秒以内に続けて倒すとつながる。1つごとに得点の倍率が +${COMBO_MULTIPLIER_INCREMENT}（最大 ${MAX_COMBO_MULTIPLIER} 倍）。被弾すると切れる`,
  },
  {
    name: 'グレイズ',
    text: `敵弾をぎりぎりでかわすと ${GRAZE_SCORE} 点 × コンボの倍率。コンボの残り時間も延びる`,
  },
];

/** アイテムの効果の説明 */
export const ITEM_EFFECTS: Record<ItemType, string> = {
  power: `ショットが強くなる（最大 ${CONFIG.player.maxPower}）`,
  speed: `自機が速くなる（${CONFIG.player.maxSpeedLevel} 段階まで）`,
  shield: `${CONFIG.timing.shield / 1000}秒間、ダメージを受けない`,
  spread: `${CONFIG.timing.spread / 1000}秒間、トーピードは3方向、ソナーウェーブは全方向へ撃つ（バイオミサイルは変わらない）`,
  bomb: 'ボス以外の敵と、敵弾をすべて消す',
  life: `ライフを1つ回復（最大 ${CONFIG.player.maxLives}）`,
};
