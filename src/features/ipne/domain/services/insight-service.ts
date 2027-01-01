/**
 * 調査の成果（調査を終えるたびに1つ選べる、レベルとは別の強化）
 *
 * レベルアップでは手に入らないので、調査の寄り道をする理由になる。
 */
import { GAME_BALANCE } from '../config/game-balance';
import { RandomProvider } from '../ports/random-provider';
import { InsightType, InsightTypeValue, Player } from '../types/player';

const { insights, focus, dash } = GAME_BALANCE;

export interface Insight {
  id: InsightTypeValue;
  name: string;
  description: string;
  /** 重ねて選べる回数 */
  max: number;
}

const toPercent = (ratio: number): number => Math.round(ratio * 100);

/** 全部の回数を足すと、1回の挑戦で調べられる15か所と同じになる */
export const INSIGHTS: readonly Insight[] = [
  {
    id: InsightType.FOCUS_EDGE, name: '見切りの刃', max: 2,
    description: `見切った後の攻撃の倍率が+${insights.focusMultiplier}`,
  },
  {
    id: InsightType.EARLY_SIGN, name: '先読み', max: 2,
    description: `見切りやすくなる（+${insights.focusWindowMs / 1000}秒）`,
  },
  {
    id: InsightType.VITALITY, name: '生還の意志', max: 4,
    description: `最大HP+${insights.maxHp}、その分だけ回復`,
  },
  {
    id: InsightType.LONG_STRIDE, name: '長い踏み込み', max: 1,
    description: `回避で進む距離が${insights.dashDistance}マス伸びる`,
  },
  {
    id: InsightType.SKILL_MASTERY, name: '奥義', max: 2,
    description: `職業の技の威力が+${toPercent(insights.skillPower)}%`,
  },
  {
    id: InsightType.SWIFT_HAND, name: '速記', max: 3,
    description: `調査が${toPercent(insights.surveySpeed)}%速く進む`,
  },
  {
    id: InsightType.QUIET_HAND, name: '静かな手', max: 1,
    description: `警報で現れる敵が${insights.quietAlarm}体減る`,
  },
];

export const findInsight = (id: InsightTypeValue): Insight | undefined => INSIGHTS.find(insight => insight.id === id);

export const countInsight = (player: Player, id: InsightTypeValue): number =>
  player.insights.filter(owned => owned === id).length;

const canChoose = (player: Player, { id, max }: Insight): boolean => countInsight(player, id) < max;

/** 候補を引く。まだ有効な前回の候補があれば、そのまま返す（閉じて開き直しても変わらない） */
export const ensureInsightOffer = (
  player: Player, previous: readonly InsightTypeValue[], random: RandomProvider
): readonly InsightTypeValue[] => {
  const pool = INSIGHTS.filter(insight => canChoose(player, insight)).map(({ id }) => id);
  const isValid = previous.length > 0 && previous.every(id => pool.includes(id));
  return isValid ? previous : random.shuffle(pool).slice(0, insights.offerSize);
};

/** 選んだ成果を受け取る。選べる回数が残っていなければ何も変わらない */
export const applyInsight = (player: Player, id: InsightTypeValue): Player => {
  const insight = findInsight(id);
  if (!insight || player.pendingInsights <= 0 || !canChoose(player, insight)) return player;
  const gained = id === InsightType.VITALITY ? insights.maxHp : 0;
  return {
    ...player,
    insights: [...player.insights, id],
    pendingInsights: player.pendingInsights - 1,
    maxHp: player.maxHp + gained,
    hp: player.hp + gained,
  };
};

/** 選んだ成果の名前。重ねたものは「×2」とまとめる */
export const listInsightNames = (player: Player): string[] =>
  INSIGHTS.flatMap(({ id, name }) => {
    const count = countInsight(player, id);
    return count === 0 ? [] : [count > 1 ? `${name}×${count}` : name];
  });

/** 見切った後の攻撃の倍率 */
export const getFocusMultiplier = (player: Player): number =>
  focus.damageMultiplier[player.playerClass] + countInsight(player, InsightType.FOCUS_EDGE) * insights.focusMultiplier;

/** 見切りになる間の延長（ms） */
export const getFocusWindowBonus = (player: Player): number =>
  countInsight(player, InsightType.EARLY_SIGN) * insights.focusWindowMs;

/** 回避で進む距離（マス） */
export const getDashDistance = (player: Player): number =>
  dash.distance[player.playerClass] + countInsight(player, InsightType.LONG_STRIDE) * insights.dashDistance;

/** 技の威力の倍率 */
export const getSkillPower = (player: Player): number =>
  1 + countInsight(player, InsightType.SKILL_MASTERY) * insights.skillPower;

/** 調査の速さの倍率 */
export const getSurveySpeed = (player: Player): number =>
  1 + countInsight(player, InsightType.SWIFT_HAND) * insights.surveySpeed;

/** 警報で現れる敵の減る数 */
export const getAlarmReduction = (player: Player): number =>
  countInsight(player, InsightType.QUIET_HAND) * insights.quietAlarm;
