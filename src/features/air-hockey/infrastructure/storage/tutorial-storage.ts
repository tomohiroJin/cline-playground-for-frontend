/**
 * チュートリアル完了の保存・読み込み
 */
const TUTORIAL_KEY = 'air_hockey_tutorial_completed';

export const isTutorialCompleted = (): boolean => {
  return localStorage.getItem(TUTORIAL_KEY) === 'true';
};

export const markTutorialCompleted = (): void => {
  localStorage.setItem(TUTORIAL_KEY, 'true');
};
