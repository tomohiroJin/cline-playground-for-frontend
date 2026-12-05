/**
 * 灰燼の城壁 - 獲得の3択に出す「強化前 → 強化後」（純粋。反復7・強化の設計書 §5・§7）
 *
 * 基の札と強化した札（`<基の id>+`）の定義を比べ、**変わった値だけ**を
 * 表示用の文字列で返す。3択の画面には説明文を出さない（強化前の数値が
 * 残るため）ので、強化で何が上がるかはこの行だけで伝える。
 *
 * tick の値は `toSeconds`（切り上げ）で秒に直す。生の値が変わっていれば、
 * 秒に丸めた結果が同じでも行を出す（変わったことを隠さない）。
 */
import { getCardDefinition } from '../domain/cards/card-pool';
import { upgradedIdOf } from '../domain/cards/card-upgrade';
import { toSeconds } from './card-text';

export interface UpgradeDiffRow {
  label: string;
  before: string;
  after: string;
}

/** 比べる値1つ。値が無い（その札が持たない）ときは undefined */
interface Field {
  label: string;
  before: number | undefined;
  after: number | undefined;
  format: (value: number) => string;
}

const plain = (value: number): string => `${value}`;
const seconds = (ticks: number): string => `${toSeconds(ticks)}秒`;
const times = (value: number): string => `${value}回`;
/** 支援塔の攻撃の強化は整数の％（篝火 0.375 → +38%） */
const percent = (value: number): string => `+${Math.round(value * 100)}%`;
/** 支援塔の射程の強化はマスの数のまま（小数を残す） */
const signed = (value: number): string => `+${value}`;

/** 基の札の id から、強化で変わった値の行を返す */
export const upgradeDiffOf = (baseId: string): UpgradeDiffRow[] => {
  const base = getCardDefinition(baseId);
  const upgraded = getCardDefinition(upgradedIdOf(baseId));
  const fields: Field[] = [
    { label: '攻撃', before: base.tower?.damage, after: upgraded.tower?.damage, format: plain },
    {
      label: '強化（攻撃）',
      before: base.tower?.aura?.towerDamageBonus,
      after: upgraded.tower?.aura?.towerDamageBonus,
      format: percent,
    },
    {
      label: '強化（射程）',
      before: base.tower?.aura?.towerRangeBonus,
      after: upgraded.tower?.aura?.towerRangeBonus,
      format: signed,
    },
    { label: 'HP', before: base.tower?.hp, after: upgraded.tower?.hp, format: plain },
    {
      label: 'マナの間隔',
      before: base.reactor?.intervalTicks,
      after: upgraded.reactor?.intervalTicks,
      format: seconds,
    },
    { label: 'ダメージ', before: base.trap?.damage, after: upgraded.trap?.damage, format: plain },
    { label: '回数', before: base.trap?.uses, after: upgraded.trap?.uses, format: times },
    {
      label: '地上化',
      before: base.trap?.groundedTicks,
      after: upgraded.trap?.groundedTicks,
      format: seconds,
    },
    { label: 'ダメージ', before: base.ember?.damage, after: upgraded.ember?.damage, format: plain },
    {
      label: 'クールダウン',
      before: base.ember?.cooldownTicks,
      after: upgraded.ember?.cooldownTicks,
      format: seconds,
    },
    {
      label: '効果',
      before: base.spell?.durationTicks,
      after: upgraded.spell?.durationTicks,
      format: seconds,
    },
  ];
  return fields.flatMap(({ label, before, after, format }) =>
    before !== undefined && after !== undefined && before !== after
      ? [{ label, before: format(before), after: format(after) }]
      : []
  );
};
