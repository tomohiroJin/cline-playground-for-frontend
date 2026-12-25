// ============================================================================
// Deep Sea Interceptor - 実績の定義と判定
// ============================================================================

import type { Achievement, PlayStats, SavedAchievementData } from './types';

/** 実績定義（10個） */
export const ACHIEVEMENT_LIST: Achievement[] = [
  {
    id: 'first_sortie',
    name: '初陣',
    description: '初めてゲームをプレイした',
    condition: () => true,
  },
  {
    id: 'mission_complete',
    name: '任務完了',
    description: '全5ステージをクリアした',
    condition: (s) => s.stagesCleared >= 5,
  },
  {
    id: 'combo_master',
    name: 'コンボマスター',
    description: '最大コンボ30以上を達成した',
    condition: (s) => s.maxCombo >= 30,
  },
  {
    id: 'graze_expert',
    name: 'グレイズの達人',
    description: 'グレイズを50回以上成功した',
    condition: (s) => s.grazeCount >= 50,
  },
  {
    id: 'no_damage',
    name: '無傷の深海兵',
    description: 'ライフを一度も失わずにクリアした',
    condition: (s) => s.livesLost === 0 && s.stagesCleared >= 5,
  },
  {
    id: 'score_hunter',
    name: 'スコアハンター',
    description: '300,000点以上を獲得した',
    condition: (s) => s.score >= 300_000,
  },
  {
    id: 'speed_runner',
    name: 'スピードランナー',
    description: '15分以内にクリアした',
    condition: (s) => s.stagesCleared >= 5 && s.playTime <= 15 * 60 * 1000,
  },
  {
    id: 'abyss_survivor',
    name: '深淵の生還者',
    description: 'ABYSS難易度でクリアした',
    condition: (s) => s.difficulty === 'abyss' && s.stagesCleared >= 5,
  },
  {
    id: 'weapon_master',
    name: 'ウェポンマスター',
    description: 'バイオミサイルでクリアした',
    condition: (s) => s.weaponType === 'bioMissile' && s.stagesCleared >= 5,
  },
  {
    id: 'rank_s',
    name: 'Sランク達成',
    description: 'ランクSを獲得した',
    condition: (s) => s.rank === 'S',
  },
];

/** 新規解除実績をチェック */
export function checkNewAchievements(
  stats: PlayStats,
  saved: SavedAchievementData
): Achievement[] {
  return ACHIEVEMENT_LIST.filter(
    a => !saved.unlockedIds.includes(a.id) && a.condition(stats)
  );
}
