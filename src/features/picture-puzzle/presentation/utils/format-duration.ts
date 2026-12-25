/**
 * 目安の時間を、読みやすい長さの言葉にする（例: 15秒、2分30秒、5時間30分）
 *
 * @param seconds 秒数
 */
export const formatDuration = (seconds: number): string => {
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  const rest = seconds % 60;
  return [
    hours > 0 ? `${hours}時間` : '',
    minutes > 0 ? `${minutes}分` : '',
    rest > 0 ? `${rest}秒` : '',
  ].join('') || '0秒';
};
