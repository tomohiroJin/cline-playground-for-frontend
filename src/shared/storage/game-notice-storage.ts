/**
 * ゲームの注意書きを受諾したかどうかの保存・読み込み
 *
 * 保存できない環境での例外は、呼び出し側へそのまま投げる。
 */

/** localStorage のキー接頭辞 */
const NOTICE_ACCEPTED_PREFIX = 'game-notice-accepted:';

export const isGameNoticeAccepted = (pathname: string): boolean =>
  localStorage.getItem(`${NOTICE_ACCEPTED_PREFIX}${pathname}`) === 'true';

export const acceptGameNotice = (pathname: string): void =>
  localStorage.setItem(`${NOTICE_ACCEPTED_PREFIX}${pathname}`, 'true');
