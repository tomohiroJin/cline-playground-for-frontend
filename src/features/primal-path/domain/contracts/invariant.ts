/**
 * 契約（Design by Contract）の土台
 */

/** 不変条件アサーション */
export function invariant(cond: unknown, msg: string): asserts cond {
  if (!cond) throw new Error(`[PrimalPath] ${msg}`);
}
