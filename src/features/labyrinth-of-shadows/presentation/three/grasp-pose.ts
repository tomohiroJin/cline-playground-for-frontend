/** 捕まった瞬間に迫る影の、位置の計算 */
export interface GraspPose {
  /** 目からの距離（セル） */
  readonly distance: number;
  /** 足元を、目の高さからどれだけ下げるか */
  readonly drop: number;
  readonly scale: number;
}

/** 影の顔の高さ。目の高さにそろえる */
const FACE_HEIGHT = 1.93;
/** 傷の乱れがここまで収まったら、影は消える */
const FADE_AT = 0.25;

/** 目の前の影が見えている間か */
export const isGrasping = (hurt: number): boolean => hurt > FADE_AT;

/** 迫る影と二重に見えないよう、本物の影を隠す距離（セル） */
const DOUBLE_RANGE = 2.5;
/** 体が重なって、画面が真っ黒になる距離（セル） */
const OVERLAP_RANGE = 0.6;

/** 本物の影を描いてよいか。捕まった直後は、近くの影を描かない */
export const canShowEnemy = (distance: number, hurt: number, isInvincible: boolean): boolean =>
  distance > (isGrasping(hurt) ? DOUBLE_RANGE : isInvincible ? OVERLAP_RANGE : 0);

/** hurt は傷の乱れ（受けた瞬間が 1、0 へ戻る）。迫ってから、闇へ退いていく */
export const graspPose = (hurt: number): GraspPose | null => {
  if (!isGrasping(hurt)) return null;
  const t = (1 - hurt) / (1 - FADE_AT);
  const lunge = Math.min(1, t / 0.18);
  const retreat = Math.max(0, (t - 0.45) / 0.55) ** 2;
  return { distance: 1.35 - lunge * 0.55 + retreat * 2.6, drop: FACE_HEIGHT + retreat * 0.15, scale: 1 };
};
