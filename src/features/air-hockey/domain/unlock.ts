/**
 * フィールド/アイテムアンロックシステム
 * 勝利数やアチーブメントで新しいフィールド・アイテムを解放する
 */
import { DIFFICULTY_LABELS, FIELDS, ITEMS } from './config';
import { Difficulty } from './types';

/** 試合に出すアイテムの定義 */
export type MatchItem = (typeof ITEMS)[number];

/** アンロック状態 */
export type UnlockState = {
  unlockedFields: string[];
  unlockedItems: string[];
  totalWins: number;
  /** Normal以上での勝利数。この値を数える前の保存データには無い */
  normalWins?: number;
};

/** アンロック判定に使うコンテキスト */
export type UnlockContext = {
  isWin: boolean;
  difficulty: Difficulty;
  fieldId: string;
};

/** アンロック条件の定義 */
export type UnlockCondition = {
  id: string;
  type: 'field' | 'item';
  targetId: string;
  description: string;
  check: (state: UnlockState, ctx: UnlockContext) => boolean;
  /** 解放までの残りの勝利数（勝利数で決まる条件だけが持つ） */
  remainingWins?: (state: UnlockState) => number;
};

/** まだ出ないアイテムの案内 */
export type LockedItemGuide = { id: string; name: string; condition: string };

/** 初期状態で利用可能なフィールド */
const INITIAL_FIELDS = ['classic', 'wide'];

/** 初期状態で利用可能なアイテム */
const INITIAL_ITEMS = ['split', 'speed', 'invisible'];

/** Normal以上での勝利数（古い保存データは難易度が分からないため、それまでの勝ちをすべて数える） */
const countNormalWins = (state: UnlockState): number => state.normalWins ?? state.totalWins;

/** 勝利数で決まる条件 */
const winsAtLeast = (
  required: number,
  countWins: (state: UnlockState) => number = state => state.totalWins
): Required<Pick<UnlockCondition, 'check' | 'remainingWins'>> => ({
  check: state => countWins(state) >= required,
  remainingWins: state => Math.max(0, required - countWins(state)),
});

/** アンロック条件一覧 */
export const UNLOCK_CONDITIONS: UnlockCondition[] = [
  // フィールドアンロック
  {
    id: 'unlock_pillars',
    type: 'field',
    targetId: 'pillars',
    description: '3勝でアンロック',
    ...winsAtLeast(3),
  },
  {
    id: 'unlock_zigzag',
    type: 'field',
    targetId: 'zigzag',
    description: '5勝でアンロック',
    ...winsAtLeast(5),
  },
  {
    id: 'unlock_fortress',
    type: 'field',
    targetId: 'fortress',
    description: '8勝でアンロック',
    ...winsAtLeast(8),
  },
  {
    id: 'unlock_bastion',
    type: 'field',
    targetId: 'bastion',
    description: '12勝でアンロック',
    ...winsAtLeast(12),
  },
  // アイテムアンロック
  {
    id: 'unlock_shield',
    type: 'item',
    targetId: 'shield',
    description: `${DIFFICULTY_LABELS.normal}以上で3勝`,
    ...winsAtLeast(3, countNormalWins),
  },
  {
    id: 'unlock_magnet',
    type: 'item',
    targetId: 'magnet',
    description: `${DIFFICULTY_LABELS.hard}で勝利`,
    check: (_state, ctx) => ctx.isWin && ctx.difficulty === 'hard',
  },
  {
    id: 'unlock_big',
    type: 'item',
    targetId: 'big',
    description: '10勝でアンロック',
    ...winsAtLeast(10),
  },
];

/** 初期アンロック状態を生成 */
export function createInitialUnlockState(): UnlockState {
  return {
    unlockedFields: [...INITIAL_FIELDS],
    unlockedItems: [...INITIAL_ITEMS],
    totalWins: 0,
  };
}

/** フィールドがアンロック済みか確認する */
export function isFieldUnlocked(state: UnlockState, fieldId: string): boolean {
  return state.unlockedFields.includes(fieldId);
}

/** アイテムがアンロック済みか確認する */
export function isItemUnlocked(state: UnlockState, itemId: string): boolean {
  return state.unlockedItems.includes(itemId);
}

/** 試合に出すアイテムを選ぶ（デイリーチャレンジは全員同じ条件にするため、解放に関係なく全種類） */
export function selectMatchItems(state: UnlockState, isDaily: boolean): MatchItem[] {
  return ITEMS.filter(item => isDaily || INITIAL_ITEMS.includes(item.id) || isItemUnlocked(state, item.id));
}

/** まだ出ないアイテムの条件と、分かるものは残りの勝利数を返す */
export function getLockedItemGuides(state: UnlockState): LockedItemGuide[] {
  const available = selectMatchItems(state, false);
  return ITEMS.filter(item => !available.includes(item)).flatMap(item => {
    const cond = UNLOCK_CONDITIONS.find(c => c.type === 'item' && c.targetId === item.id);
    if (!cond) return [];
    const progress = cond.remainingWins ? `（あと${cond.remainingWins(state)}勝）` : '';
    return [{ id: item.id, name: item.name, condition: `${cond.description}${progress}` }];
  });
}

/** 試合の前後で新しく解放したものを、画面に出す名前で返す */
export function describeNewUnlocks(prev: UnlockState, next: UnlockState): string[] {
  const fields = FIELDS.filter(f => isFieldUnlocked(next, f.id) && !isFieldUnlocked(prev, f.id));
  const items = ITEMS.filter(i => isItemUnlocked(next, i.id) && !isItemUnlocked(prev, i.id));
  return [
    ...fields.map(f => `フィールド「${f.name}」`),
    ...items.map(i => `アイテム「${i.icon} ${i.name}」`),
  ];
}

/**
 * 試合結果に基づいてアンロック状態を更新する
 * 新しいアンロックが発生した場合は更新後の状態を返す
 */
export function checkUnlocks(state: UnlockState, ctx: UnlockContext): UnlockState {
  const newState: UnlockState = {
    unlockedFields: [...state.unlockedFields],
    unlockedItems: [...state.unlockedItems],
    totalWins: state.totalWins + (ctx.isWin ? 1 : 0),
    normalWins: countNormalWins(state) + (ctx.isWin && ctx.difficulty !== 'easy' ? 1 : 0),
  };

  for (const cond of UNLOCK_CONDITIONS) {
    const alreadyUnlocked = cond.type === 'field'
      ? newState.unlockedFields.includes(cond.targetId)
      : newState.unlockedItems.includes(cond.targetId);

    if (alreadyUnlocked) continue;

    if (cond.check(newState, ctx)) {
      if (cond.type === 'field') {
        newState.unlockedFields.push(cond.targetId);
      } else {
        newState.unlockedItems.push(cond.targetId);
      }
    }
  }

  return newState;
}
