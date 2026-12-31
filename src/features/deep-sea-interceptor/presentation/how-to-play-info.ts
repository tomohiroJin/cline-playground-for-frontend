// ============================================================================
// Deep Sea Interceptor - 遊び方の文言
// ============================================================================

import {
  BOMB_SCORE_BONUS, COMBO_TIMEOUT_MS, COMBO_MULTIPLIER_INCREMENT, CONFIG, GRAZE_SCORE, MAX_COMBO_MULTIPLIER,
  MAX_POWER_SCORE_BONUS, STAGGER_DAMAGE_MULTIPLIER, STAGGER_DURATION_MS,
} from '../domain/constants';
import type { ItemType } from '../domain/types';

/** 操作の一覧（README の操作表と同じ内容にする） */
export const CONTROLS: readonly { action: string; keyboard: string; touch: string }[] = [
  { action: '移動', keyboard: '矢印キー / W A S D', touch: '左下のスティック' },
  { action: 'ショット', keyboard: 'Z（押し続けると連射）', touch: 'SHOT（押し続けると連射）' },
  { action: 'チャージ', keyboard: 'X を押し続けて離す', touch: 'CHARGE を押し続けて離す' },
  { action: 'ポーズ・再開', keyboard: 'P / Esc', touch: '左上の Ⅱ' },
];

/** チャージの使いどころの説明 */
export const CHARGE_TIP = `溜めている間は連射が止まる。ボスに当てると${STAGGER_DURATION_MS / 1000}秒ひるみ、その間は連射が${STAGGER_DAMAGE_MULTIPLIER}倍効く`;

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
  {
    name: 'ランク',
    text: '全ステージをクリアすると、被弾の少なさ・最大コンボ・グレイズの数で S・A・B に分かれる。難易度と得点は影響しない',
  },
];

/** アイテムの効果の説明 */
export const ITEM_EFFECTS: Record<ItemType, string> = {
  power: `ショットが強くなる（最大 ${CONFIG.player.maxPower}。被弾すると1つ下がる）。最大のときは ${MAX_POWER_SCORE_BONUS} 点`,
  speed: `自機が速くなる（${CONFIG.player.maxSpeedLevel} 段階まで）`,
  shield: `${CONFIG.timing.shield / 1000}秒間、ダメージを受けない`,
  spread: `${CONFIG.timing.spread / 1000}秒間、トーピードは左右に1発ずつ増え、ソナーウェーブは全方向へ撃つ（バイオミサイルは変わらない）`,
  bomb: `ボス以外の敵と敵弾をすべて消し、${BOMB_SCORE_BONUS} 点`,
  life: `ライフを1つ回復（最大 ${CONFIG.player.maxLives}）`,
};
