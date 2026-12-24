/**
 * KEYS & ARMS — デバッグ用アサーション
 */
export const DEBUG = false;
export const assert = (cond: boolean, msg = 'Assertion failed'): void => { if (DEBUG && !cond) throw new Error(msg); };
