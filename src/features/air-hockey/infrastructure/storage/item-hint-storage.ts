/**
 * 物の受け取り方の案内（初回だけ出す）を、見せたかどうかの保存・読み込み
 */
const STORAGE_KEY = 'ah_item_hint_seen';

/** 読めない環境では、毎試合出し続けないよう、見せたことにする */
export const isItemHintSeen = (): boolean => {
  try {
    return localStorage.getItem(STORAGE_KEY) === 'true';
  } catch {
    return true;
  }
};

/** 試合中に呼ぶので、保存に失敗しても試合は続ける */
export const markItemHintSeen = (): void => {
  try {
    localStorage.setItem(STORAGE_KEY, 'true');
  } catch {
    // 保存できなければ、次の試合でもう一度出るだけ
  }
};
