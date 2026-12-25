/**
 * 保存キー hyakki-yoi:v1 の中身（1つの JSON オブジェクト）の読み書き。
 * 進行（progress）と判定用のログ（playLog）が、このキーの配下に並ぶ。
 */
export const STORAGE_KEY = 'hyakki-yoi:v1';

export type Json = Readonly<Record<string, unknown>>;

export const isObject = (value: unknown): value is Json =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

/** 保存キーの中身を読む。無い・壊れているときは空のオブジェクトにする */
export const readRoot = (storage: Storage): Json => {
  try {
    const parsed: unknown = JSON.parse(storage.getItem(STORAGE_KEY) ?? '{}');
    return isObject(parsed) ? parsed : {};
  } catch {
    // JSON として読めない内容は、保存が無いものとして扱う
    return {};
  }
};

/** 保存キーの配下の1項目を書き替える。ほかの項目は残す */
export const writeRootEntry = (storage: Storage, name: string, value: unknown): void => {
  try {
    storage.setItem(STORAGE_KEY, JSON.stringify({ ...readRoot(storage), [name]: value }));
  } catch {
    // 容量切れや保存の禁止で書けなくても、遊びは止めない（保存されないだけ）
  }
};
