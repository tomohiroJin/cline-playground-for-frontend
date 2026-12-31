/**
 * 決まった数の点光源を、近くの光る物へ割り当てる純粋モジュール。
 * 光る物1つに点光源1つを付けると、数に比例してすべての画素の計算が重くなる
 */
export interface LightSource {
  readonly id: string;
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly color: string;
  readonly intensity: number;
  readonly distance: number;
  /** 大きいほど、遠くても選ばれやすい */
  readonly priority: number;
}

/** 使っている灯りを続けて選ぶための、距離の割引 */
const KEEP_BONUS = 0.8;

/** 灯りごとに、照らす物の id を返す。current は今の割り当て */
export const chooseLights = (
  sources: readonly LightSource[],
  viewer: { readonly x: number; readonly z: number },
  current: readonly (string | null)[]
): (string | null)[] => {
  const cost = (s: LightSource) =>
    (Math.hypot(s.x - viewer.x, s.z - viewer.z) / s.priority) * (current.includes(s.id) ? KEEP_BONUS : 1);
  const chosen = [...sources].sort((a, b) => cost(a) - cost(b)).slice(0, current.length).map(s => s.id);
  const kept = current.map(id => (id !== null && chosen.includes(id) ? id : null));
  const added = chosen.filter(id => !kept.includes(id));
  return kept.map(id => id ?? added.shift() ?? null);
};
