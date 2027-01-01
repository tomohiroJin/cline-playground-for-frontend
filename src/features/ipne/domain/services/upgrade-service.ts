/**
 * レベルアップの強化（能力値と特性）の抽選と適用
 */
import { GAME_BALANCE } from '../config/game-balance';
import { hasPerk, processLevelUp } from '../entities/player';
import { RandomProvider } from '../ports/random-provider';
import {
  PerkType,
  PerkTypeValue,
  Player,
  PlayerClass,
  PlayerClassValue,
  UpgradeId,
} from '../types/player';
import { canChooseStat, LEVEL_UP_CHOICES } from './progression-service';

const { perks, combo } = GAME_BALANCE;

export interface Perk {
  id: PerkTypeValue;
  name: string;
  description: string;
  /** この職業だけに出る（省略時は全職業） */
  exclusiveTo?: PlayerClassValue;
}

/** 特性（能力値の +1 ではない強化。1つの挑戦で1回だけ選べる） */
export const PERKS: readonly Perk[] = [
  {
    id: PerkType.KILL_HEAL,
    name: '戦利の活力',
    description: `敵を倒すたびに HP が${perks.killHealAmount}回復`,
  },
  {
    id: PerkType.TRAP_WARD,
    name: '罠よけ',
    description: 'ダメージ罠と減速罠が効かない（転移罠は効く）',
  },
  {
    id: PerkType.LINGERING_FOCUS,
    name: '残心',
    description: `見切りの後に攻められる時間が${perks.lingeringFocusMs / 1000}秒延びる`,
  },
  {
    id: PerkType.LIGHT_STEP,
    name: '軽業',
    description: `次に回避できるまでの時間が${Math.round((1 - perks.lightStepCooldownRatio) * 100)}%短くなる`,
  },
  {
    id: PerkType.INNER_FIRE,
    name: '練気',
    description: `技の気力が${perks.innerFireGaugeMultiplier}倍たまる`,
  },
  {
    id: PerkType.HEAVY_BLOW,
    name: '剛撃',
    description: `攻撃で敵を${perks.heavyBlowDistance}マス弾き飛ばす`,
    exclusiveTo: PlayerClass.WARRIOR,
  },
  {
    id: PerkType.LAST_STAND,
    name: '背水',
    description: `HP が${perks.lastStandHpRatio * 100}%以下の間、攻撃力+${perks.lastStandAttackBonus}`,
    exclusiveTo: PlayerClass.WARRIOR,
  },
  {
    id: PerkType.AMBUSH,
    name: '不意打ち',
    description: `気づかれていない敵へのダメージが${perks.ambushMultiplier}倍`,
    exclusiveTo: PlayerClass.THIEF,
  },
  {
    id: PerkType.AFTERIMAGE,
    name: '残影',
    description: `被弾後の無敵時間が${perks.afterimageInvincibleMultiplier}倍`,
    exclusiveTo: PlayerClass.THIEF,
  },
];

export const findPerk = (id: UpgradeId): Perk | undefined => PERKS.find(perk => perk.id === id);

/** その職業だけの特性 */
export const getClassPerks = (playerClass: PlayerClassValue): Perk[] =>
  PERKS.filter(perk => perk.exclusiveTo === playerClass);

/** いま提示されうる強化（上限の能力値・習得済みの特性・他職業の特性を除く） */
export const getUpgradePool = (player: Player): UpgradeId[] => [
  ...LEVEL_UP_CHOICES.map(({ stat }) => stat).filter(stat => canChooseStat(player.stats, stat)),
  ...PERKS
    .filter(({ id, exclusiveTo }) => !hasPerk(player, id) && (!exclusiveTo || exclusiveTo === player.playerClass))
    .map(({ id }) => id),
];

/** 強化の候補を引く。前回と同じ組は、ほかに候補がある限り出さない */
export const drawUpgradeOffer = (
  player: Player,
  previous: readonly UpgradeId[],
  random: RandomProvider
): UpgradeId[] => {
  const shuffled = random.shuffle(getUpgradePool(player));
  const size = GAME_BALANCE.player.upgradeOfferSize;
  const offer = shuffled.slice(0, size);
  const isSame = offer.length === previous.length && offer.every(id => previous.includes(id));
  return isSame && shuffled.length > size ? [...offer.slice(0, -1), shuffled[size]] : offer;
};

/** 提示中の候補を返す。まだ無いか、選べないものが混じっていれば引き直す */
export const ensureUpgradeOffer = (
  player: Player,
  offer: readonly UpgradeId[],
  random: RandomProvider
): readonly UpgradeId[] => {
  const pool = getUpgradePool(player);
  const isValid = offer.length > 0 && offer.every(id => pool.includes(id));
  return isValid ? offer : drawUpgradeOffer(player, offer, random);
};

/** 選んだ強化を適用してレベルを1つ上げる */
export const applyUpgrade = (player: Player, id: UpgradeId): Player => {
  const perk = findPerk(id);
  if (perk) return { ...player, level: player.level + 1, perks: [...player.perks, perk.id] };
  const choice = LEVEL_UP_CHOICES.find(({ stat }) => stat === id);
  return choice ? processLevelUp(player, choice.stat) : player;
};

/** ヘルプに出す、コンボの実利の説明 */
export const COMBO_BONUS_TEXT =
  `${combo.windowMs / 1000}秒以内に続けて倒すとコンボになり、${combo.healDropMinCombo}コンボ以上の撃破では敵が回復薬を落とすことがあります。`;
