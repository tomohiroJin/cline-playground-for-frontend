/** 画面上部の表示に渡す値 */
export interface HUDData {
  keys: number;
  req: number;
  /** 最後の鍵を取り、扉へ逃げているか */
  escaping: boolean;
  maxL: number;
  lives: number;
  stamina: number;
  time: number;
  score: number;
  eNear: number;
  hide: boolean;
  /** 隠れ場所の中にいるか */
  canHide: boolean;
  energy: number;
  highScore: number;
  /** 石の所持数 */
  stones: number;
  sprinting: boolean;
  /** 加速チャージの所持数 */
  speedCharges: number;
  /** 加速効果中か（ボタン点灯表示に使う） */
  boostActive: boolean;
}
