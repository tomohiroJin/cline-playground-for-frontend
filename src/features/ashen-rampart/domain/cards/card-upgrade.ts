/**
 * 灰燼の城壁 - 強化した札の定義（純粋・葉モジュール。反復7・強化の設計書 §5）
 *
 * 強化した札は別の id（`<基の id>+`）を持つ定義として、基の定義から規則で作る。
 * デッキは文字列の配列のままで、戦闘・山札・手札は id から定義を引くだけなので、
 * 強化した札もそのまま動く。
 *
 * **`card-pool` を import してはならない。** `card-pool` がこのモジュールを
 * import して `CARD_MAP` をトップレベルで組むため、循環すると起動順によっては
 * 定義が未初期化のまま評価される（`axis-of-card.ts` と同じ理由）。
 *
 * 数値は「種類ごとに上がるもの」だけを変える。コストは変えない。
 * 規則の値は段階4 の較正で見直す（設計書 §5）。
 */
import type { CardDefinition, TowerSpec } from './card-definition';

/** 強化した札の id の接尾辞 */
export const UPGRADE_SUFFIX = '+';

/** 強化した札の説明の後ろに足す文（3択の画面には説明文を出さず、差分の行で示す） */
const UPGRADED_DESCRIPTION_NOTE = '（強化済み。数値は能力表示で確かめる）';

/** 攻撃（塔・棘罠・業火）の倍率。切り上げる */
const DAMAGE_FACTOR = 1.4;
/** 攻撃塔・支援塔の HP の倍率。切り上げる */
const TOWER_HP_FACTOR = 1.3;
/** 石壁の HP の倍率。切り上げる */
const WALL_HP_FACTOR = 1.6;
/** 支援塔の強化の値の倍率。丸めない（篝火 0.25 → 0.375） */
const AURA_FACTOR = 1.5;
/** 魔力炉のマナを生む間隔の倍率（速くなる）。tick は四捨五入 */
const REACTOR_INTERVAL_FACTOR = 0.6;
/** 落網の地上化の時間の倍率。tick は四捨五入 */
const GROUNDED_FACTOR = 1.5;
/** 罠の回数の増分 */
const TRAP_USES_BONUS = 1;
/** 業火のクールダウンの倍率。tick は四捨五入 */
const EMBER_COOLDOWN_FACTOR = 0.8;
/** 時泥の効果の時間の倍率。tick は四捨五入 */
const SPELL_DURATION_FACTOR = 1.5;

/**
 * 掛け算の浮動小数の誤差を除く桁数
 *
 * `10 * 1.3` は `13.000000000000002` になり、そのまま切り上げると 14 になる
 * （投石機の HP）。整数や小数第3位までの値しか扱わないので、9桁で丸めてから
 * 切り上げ・四捨五入する。支援塔の 0.375 もこの桁数なら丸められない。
 */
const SCALE_PRECISION = 9;

const scale = (value: number, factor: number): number =>
  Number((value * factor).toFixed(SCALE_PRECISION));
const ceilScale = (value: number, factor: number): number => Math.ceil(scale(value, factor));
const roundScale = (value: number, factor: number): number => Math.round(scale(value, factor));

/** 強化した札の id か */
export const isUpgradedId = (id: string): boolean => id.endsWith(UPGRADE_SUFFIX);

/** 基の札の id から強化した札の id を作る。強化は1回までなので、既に `+` なら契約違反 */
export const upgradedIdOf = (id: string): string => {
  if (isUpgradedId(id)) {
    throw new Error(`既に強化した札の id です: ${id}`);
  }
  return `${id}${UPGRADE_SUFFIX}`;
};

/**
 * 強化した札の id から基の id を返す。`+` が無ければそのまま
 *
 * `knockout-cards.ts` の `baseIdOf`（ノックアウト変種の基）とは別の意味なので名前を分ける。
 */
export const upgradeBaseIdOf = (id: string): string =>
  isUpgradedId(id) ? id.slice(0, -UPGRADE_SUFFIX.length) : id;

/** 支援塔の強化の値を ×1.5 する（持っていない値は持たせない） */
const upgradeAura = (aura: NonNullable<TowerSpec['aura']>): NonNullable<TowerSpec['aura']> => ({
  ...aura,
  ...(aura.towerDamageBonus !== undefined && {
    towerDamageBonus: scale(aura.towerDamageBonus, AURA_FACTOR),
  }),
  ...(aura.towerRangeBonus !== undefined && {
    towerRangeBonus: scale(aura.towerRangeBonus, AURA_FACTOR),
  }),
});

/**
 * 塔を強化する
 *
 * - 支援塔（`aura` あり）: 強化の値 ×1.5・HP ×1.3
 * - 攻撃塔（`damage > 0`）: 攻撃 ×1.4・HP ×1.3
 * - 石壁（攻撃 0 で `aura` なし）: HP ×1.6
 */
const upgradeTower = (tower: TowerSpec): TowerSpec => {
  if (tower.aura) {
    return { ...tower, hp: ceilScale(tower.hp, TOWER_HP_FACTOR), aura: upgradeAura(tower.aura) };
  }
  if (tower.damage > 0) {
    return {
      ...tower,
      hp: ceilScale(tower.hp, TOWER_HP_FACTOR),
      damage: ceilScale(tower.damage, DAMAGE_FACTOR),
    };
  }
  return { ...tower, hp: ceilScale(tower.hp, WALL_HP_FACTOR) };
};

/** 種類ごとの性能を強化した部分だけを返す（基の定義に上書きする） */
const upgradedSpecsOf = (card: CardDefinition): Partial<CardDefinition> => {
  const { tower, trap, reactor, ember, spell } = card;
  return {
    ...(tower && { tower: upgradeTower(tower) }),
    ...(trap && {
      trap: {
        ...trap,
        damage: ceilScale(trap.damage, DAMAGE_FACTOR),
        uses: trap.uses + TRAP_USES_BONUS,
        ...(trap.groundedTicks !== undefined && {
          groundedTicks: roundScale(trap.groundedTicks, GROUNDED_FACTOR),
        }),
      },
    }),
    ...(reactor && {
      reactor: { ...reactor, intervalTicks: roundScale(reactor.intervalTicks, REACTOR_INTERVAL_FACTOR) },
    }),
    ...(ember && {
      ember: {
        ...ember,
        damage: ceilScale(ember.damage, DAMAGE_FACTOR),
        cooldownTicks: roundScale(ember.cooldownTicks, EMBER_COOLDOWN_FACTOR),
      },
    }),
    ...(spell && {
      spell: { ...spell, durationTicks: roundScale(spell.durationTicks, SPELL_DURATION_FACTOR) },
    }),
  };
};

/**
 * 基の札から強化した札の定義を作る（純粋。基の定義は書き換えない）
 *
 * `retired` の札を強化しないのは呼び出し側（`card-pool.ts`）の責務。
 * 徴発の `levy` は規則が無いので、渡されても性能は変わらない。
 */
export const upgradeCard = (card: CardDefinition): CardDefinition => ({
  ...card,
  ...upgradedSpecsOf(card),
  id: upgradedIdOf(card.id),
  name: `${card.name}${UPGRADE_SUFFIX}`,
  description: `${card.description}${UPGRADED_DESCRIPTION_NOTE}`,
});
