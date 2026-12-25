/** 日時を、利用者の地域の日付 'YYYYMMDD' にする */
export const toDateKey = (date: Date): string =>
  [
    String(date.getFullYear()),
    String(date.getMonth() + 1).padStart(2, '0'),
    String(date.getDate()).padStart(2, '0'),
  ].join('');

/** 'YYYYMMDD' を 'YYYY/MM/DD' と表す */
export const formatDateKey = (key: string): string =>
  `${key.slice(0, 4)}/${key.slice(4, 6)}/${key.slice(6, 8)}`;
