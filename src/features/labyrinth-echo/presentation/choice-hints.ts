/**
 * 迷宮の残響 - 選択肢の手がかり
 *
 * 情報値が高いほど、選択肢の条件が段階的に見えてくる。
 */
import { evalCondCompat } from '../domain/events/condition';
import type { Choice, Outcome } from '../domain/events/event-utils';
import type { Player } from '../domain/models/player';
import type { FxState } from '../domain/models/unlock';

/** 手がかりが1段ずつ詳しくなる情報値 */
const HINT_INFO = { exists: 20, kind: 35, detail: 50 } as const;

/** 今の自分が条件を満たすかの印 */
export interface ConditionMark {
  readonly met: boolean;
  readonly label: string;
}

/** 選択肢1つ分の手がかり */
export interface ChoiceHint {
  readonly icon: string | null;
  readonly text: string;
  readonly categories: readonly string[];
  readonly mark: ConditionMark | null;
}

/** 条件の種類ごとの見せ方（条件文字列の先頭で引く） */
const KINDS: readonly { readonly prefix: string; readonly icon: string; readonly vague: string }[] = [
  { prefix: 'hp', icon: '❤', vague: '身体の状態が関係するかもしれない…' },
  { prefix: 'mn', icon: '◈', vague: '心の状態が影響するようだ…' },
  { prefix: 'inf', icon: '📖', vague: '知識の量が鍵を握る…' },
  { prefix: 'status', icon: '●', vague: '何かの状態が作用している…' },
];

/** 情報50以上で見える、条件の中身 */
const DETAILS: readonly (readonly [RegExp, string])[] = [
  [/^hp%?>/, '体力に余裕があるなら…'],
  [/^hp%?</, '体力が低い時に…'],
  [/^mn%?>/, '精神力に余裕があるなら…'],
  [/^mn%?</, '精神が弱っている時に…'],
  [/^inf>/, '情報が十分あれば…'],
  [/^inf</, '情報が少ない時に…'],
];

const describeDetail = (condition: string): string =>
  condition.startsWith('status:')
    ? `「${condition.slice('status:'.length)}」の影響で…`
    : DETAILS.find(([pattern]) => pattern.test(condition))?.[1] ?? '';

/** 「高ければ」の条件は足りるかどうか、「低い時」や状態異常の条件は当てはまるかどうかで伝える */
const markOf = (condition: string, player: Player, fx: FxState): ConditionMark => {
  const met = evalCondCompat(condition, player, fx);
  const [yes, no] = condition.includes('>') ? ['今なら通る', '今は足りない'] : ['今の自分に当てはまる', '今は当てはまらない'];
  return { met, label: met ? yes : no };
};

/** 起こりうる結果の種類 */
const classifyOutcomes = (outcomes: readonly Outcome[]): string[] => {
  const some = (test: (o: Outcome) => boolean, name: string) => (outcomes.some(test) ? [name] : []);
  return [
    ...some(o => (o.hp ?? 0) > 0 || (o.mn ?? 0) > 0, 'recovery'),
    ...some(o => (o.hp ?? 0) < 0 || (o.mn ?? 0) < 0, 'damage'),
    ...some(o => (o.inf ?? 0) > 0, 'info'),
    ...some(o => !!o.fl, 'flag'),
  ];
};

/** 今の情報値で見える手がかりを求める。条件が複数ある時は、最初の（最も良い時の）条件を示す */
export const computeChoiceHint = (choice: Choice, player: Player, fx: FxState): ChoiceHint => {
  const condition = choice.o.find(o => o.c !== 'default')?.c;
  const detailed = player.inf >= HINT_INFO.detail;
  const categories = detailed ? classifyOutcomes(choice.o) : [];
  if (!condition || player.inf < HINT_INFO.exists) return { icon: null, text: '', categories, mark: null };
  if (player.inf < HINT_INFO.kind) return { icon: '?', text: '', categories, mark: null };
  const kind = KINDS.find(k => condition.startsWith(k.prefix));
  return {
    icon: kind?.icon ?? null,
    text: detailed ? describeDetail(condition) : kind?.vague ?? '',
    categories,
    mark: detailed ? markOf(condition, player, fx) : null,
  };
};
