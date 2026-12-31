import { CONFIG } from '../config';
import { SPEED_RANK } from '../constants';
import { speedDomain } from './speed-service';

/** コンボ管理ドメインサービス */
export const comboDomain = {
  /** コンボが発動可能かどうか判定する */
  shouldActivate: (speed: number, min: number = CONFIG.combo.minSpeed): boolean => speed >= min,
  /** 坂を1つ下りたときのコンボを決める。上限を超えている分（HIGH で伸ばした分）は、1段ごとに1つずつ減る */
  increment: (combo: number, timer: number, speed: number) => {
    const max = speedDomain.getRank(speed) === SPEED_RANK.HIGH ? CONFIG.combo.maxHigh : CONFIG.combo.maxMid;
    const next = combo < max ? combo + 1 : Math.max(max, combo - 1);
    return { combo: timer > 0 ? next : 1, timer: CONFIG.combo.timeout };
  },
  /** コンボをリセットする */
  reset: () => ({ combo: 0, timer: 0 }),
  /** コンボタイマーを1フレーム進める */
  tick: (timer: number) => Math.max(0, timer - 1),
} as const;
