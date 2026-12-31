/** 画面全体の演出の強さ。毎フレーム書き換えて、3Dの部品と仕上げの効果が読む */
export interface SceneFx {
  /** 影の近さ。0〜1 */
  danger: number;
  /** 傷を受けた直後の乱れ。1 から 0 へ戻る */
  hurt: number;
  /** 隠れている度合い。0〜1 */
  hide: number;
  /** ランタンの明るさの倍率。影が近いほど下がる */
  lantern: number;
}

export const createSceneFx = (): SceneFx => ({ danger: 0, hurt: 0, hide: 0, lantern: 1 });

/** 影が見え始める距離（セル） */
const DANGER_RANGE = 7;
/** 影が目の前にいるときの、ランタンの明るさ */
const LANTERN_AT_CLOSEST = 0.45;
/** 傷の乱れが収まるまでの時間（ms） */
const HURT_DURATION = 900;

/** 値を目標へなめらかに寄せる。speed は1秒で詰める強さで、フレームの間隔に左右されない */
export const approach = (value: number, target: number, speed: number, dtMs: number): number =>
  target + (value - target) * Math.exp((-speed * dtMs) / 1000);

export interface FxInput {
  readonly closestEnemy: number;
  readonly hiding: boolean;
  readonly wasHurt: boolean;
  readonly dtMs: number;
}

export const updateSceneFx = (fx: SceneFx, { closestEnemy, hiding, wasHurt, dtMs }: FxInput): void => {
  fx.danger = approach(fx.danger, Math.max(0, 1 - closestEnemy / DANGER_RANGE), 5, dtMs);
  fx.hurt = wasHurt ? 1 : Math.max(0, fx.hurt - dtMs / HURT_DURATION);
  fx.hide = approach(fx.hide, hiding ? 1 : 0, 9, dtMs);
  // 隠れている間は、灯りを布で覆って絞る
  fx.lantern = (1 - (1 - LANTERN_AT_CLOSEST) * fx.danger ** 2) * (1 - 0.72 * fx.hide);
};
