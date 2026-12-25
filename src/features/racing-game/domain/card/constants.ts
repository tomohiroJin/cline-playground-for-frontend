// Card ドメイン定数

/** 数値の倍率だけでは表せないカード効果の強さ */
export const SPECIAL_EFFECT = Object.freeze({
  /** スリップストリームが働く車間距離 */
  SLIPSTREAM_DIST: 80,
  /** スリップストリームが働く、相手の真後ろからの角度 */
  SLIPSTREAM_HALF_ANGLE: Math.PI / 4,
  /** ドリフトマスター: ドリフト最低速度条件 -20% */
  DRIFT_MASTER_MIN_SPEED_MUL: 0.8,
  /** エアロパーツ: コーナリング中の減速 -30% */
  AERO_DECEL_MUL: 0.7,
});
