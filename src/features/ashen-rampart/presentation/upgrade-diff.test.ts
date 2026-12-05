/**
 * 獲得の3択に出す「強化前 → 強化後」のテスト
 *
 * 期待値は札の定義から計算する（規則の数値を書き写すと、規則を見直したときに
 * テストだけが古いまま残るため）。
 */
import { getCardDefinition } from '../domain/cards/card-pool';
import { toSeconds } from './card-text';
import { upgradeDiffOf } from './upgrade-diff';

const towerOf = (id: string) => {
  const tower = getCardDefinition(id).tower;
  if (!tower) throw new Error(`塔ではない: ${id}`);
  return tower;
};

describe('upgradeDiffOf', () => {
  it('弩砲は攻撃と HP の2行', () => {
    const before = towerOf('ballista');
    const after = towerOf('ballista+');
    expect(upgradeDiffOf('ballista')).toEqual([
      { label: '攻撃', before: `${before.damage}`, after: `${after.damage}` },
      { label: 'HP', before: `${before.hp}`, after: `${after.hp}` },
    ]);
    // 変わった値だけを出す前提が成り立っていること
    expect(after.damage).toBeGreaterThan(before.damage);
  });

  it('石壁は HP の1行だけ', () => {
    expect(upgradeDiffOf('stone-wall')).toEqual([
      { label: 'HP', before: `${towerOf('stone-wall').hp}`, after: `${towerOf('stone-wall+').hp}` },
    ]);
  });

  it('魔力炉はマナの間隔の1行（秒）', () => {
    const before = getCardDefinition('reactor').reactor!;
    const after = getCardDefinition('reactor+').reactor!;
    expect(upgradeDiffOf('reactor')).toEqual([
      {
        label: 'マナの間隔',
        before: `${toSeconds(before.intervalTicks)}秒`,
        after: `${toSeconds(after.intervalTicks)}秒`,
      },
    ]);
  });

  it('篝火は強化（攻撃）を整数の％で出す（+25% → +38%）と HP', () => {
    expect(upgradeDiffOf('beacon')).toEqual([
      { label: '強化（攻撃）', before: '+25%', after: '+38%' },
      { label: 'HP', before: `${towerOf('beacon').hp}`, after: `${towerOf('beacon+').hp}` },
    ]);
  });

  it('鍛冶場は強化（射程）と HP', () => {
    const before = towerOf('forge').aura!.towerRangeBonus!;
    const after = towerOf('forge+').aura!.towerRangeBonus!;
    expect(upgradeDiffOf('forge')).toEqual([
      { label: '強化（射程）', before: `+${before}`, after: `+${after}` },
      { label: 'HP', before: `${towerOf('forge').hp}`, after: `${towerOf('forge+').hp}` },
    ]);
  });

  it('落網は回数と地上化（秒）。ダメージ 0 は変わらないので出さない', () => {
    const before = getCardDefinition('snare-net').trap!;
    const after = getCardDefinition('snare-net+').trap!;
    expect(upgradeDiffOf('snare-net')).toEqual([
      { label: '回数', before: `${before.uses}回`, after: `${after.uses}回` },
      {
        label: '地上化',
        before: `${toSeconds(before.groundedTicks!)}秒`,
        after: `${toSeconds(after.groundedTicks!)}秒`,
      },
    ]);
  });

  it('棘罠はダメージと回数', () => {
    expect(upgradeDiffOf('spike-trap').map((row) => row.label)).toEqual(['ダメージ', '回数']);
  });

  it('業火はダメージとクールダウン（秒）', () => {
    expect(upgradeDiffOf('ember-blast').map((row) => row.label)).toEqual(['ダメージ', 'クールダウン']);
  });

  it('時泥は効果（秒）の1行', () => {
    const before = getCardDefinition('mud-time').spell!;
    const after = getCardDefinition('mud-time+').spell!;
    expect(upgradeDiffOf('mud-time')).toEqual([
      {
        label: '効果',
        before: `${toSeconds(before.durationTicks)}秒`,
        after: `${toSeconds(after.durationTicks)}秒`,
      },
    ]);
  });
});
