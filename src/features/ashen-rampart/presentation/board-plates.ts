/**
 * 灰燼の城壁 - 盤面の台座モデル（純粋）
 *
 * CombatState を描画用の配列へ変換する。状態バーは常に1本で、
 * 意味は役割が決める（設計書 §5.1）。UnitPlate / PlacedStatusBar は
 * この結果を描くだけにし、意味の判断をここへ集約する。
 */
import type { CellPos, StageMap } from '../domain/board/stage-map';
import { isHighGround } from '../domain/board/stage-map';
import type { CombatState } from '../domain/combat/combat-state';
import { effectiveRange, towerDamageBreakdown } from '../domain/combat/unit-stats';
import { getCardDefinition } from '../domain/cards/card-pool';
import { getUnitVisual, type UnitVisual } from './unit-visual';

/**
 * 攻撃塔の実効値（反復7 段階2・設計書 §4.3 #3。持ち越し3回目）
 *
 * 盤面は MAX_CELL_MARKS を使い切っているので、盤面外（BoardInfoSlot の能力表示）に出す。
 * 計算は戦闘と同じ domain の関数（towerDamageBreakdown / effectiveRange）に委ね、
 * 画面の数値と実際のダメージがずれないようにする。
 */
export interface TowerEffective {
  /** オーラ・高台を含む実効の攻撃力 */
  damage: number;
  /** オーラを含む実効の射程（表示用に小数1桁へ丸める） */
  range: number;
  /** 隣接の支援による攻撃力の加算（高台の分は含まない） */
  auraDamageBonus: number;
  /** 隣接の支援による射程の加算 */
  auraRangeBonus: number;
  isHighGround: boolean;
}

export type StatusKind = 'hp' | 'uses' | 'progress';

export interface PlateModel {
  /** React の key。1マスに設置物は1つまでなので座標で一意 */
  key: string;
  cardId: string;
  pos: CellPos;
  visual: UnitVisual;
  /** 状態バーの現在値。statusMax が 0 のときバーは描かない */
  statusNow: number;
  statusMax: number;
  /** 状態バーの意味（aria-label に使う） */
  statusLabel: string;
  /** 状態バーの種類。hp=守り手の残HP（残量で色分け）、uses=罠の残り回数、progress=炉・燠火の進捗 */
  statusKind: StatusKind;
  /** この tick に撃ったか（台座を脈動させる）。`shot` イベントから引く */
  isFiring: boolean;
  /**
   * プレイヤーの操作を今すぐ待っているか（合図の対象は燠火のみ）。
   *
   * 炉のバーも100%まで満ちるが、それは「マナが生まれる」合図であって
   * 「操作しろ」という合図ではない。isReady を「バーが満タンか」という
   * 汎用判定にすると炉まで光ってしまい、本当に押してほしい燠の合図が
   * ノイズに埋もれる。だからこの値は種別ごとに個別に立てる
   * （バーの充填率からの逆算はしない）。
   */
  isReady: boolean;
  /** 攻撃塔の実効値。buildPlates に盤面を渡したときだけ載る（反復7 段階2） */
  effective?: TowerEffective;
}

export const plateKeyOf = (pos: CellPos): string => `${pos.x},${pos.y}`;

const plateOf = (
  cardId: string,
  pos: CellPos,
  status: { now: number; max: number; suffix: string; kind: StatusKind },
  flags: { isFiring?: boolean; isReady?: boolean; effective?: TowerEffective } = {}
): PlateModel => {
  const visual = getUnitVisual(cardId);
  return {
    key: plateKeyOf(pos),
    cardId,
    pos,
    visual,
    statusNow: status.now,
    statusMax: status.max,
    statusLabel: `${visual.name} ${status.suffix}`,
    statusKind: status.kind,
    isFiring: flags.isFiring ?? false,
    isReady: flags.isReady ?? false,
    ...(flags.effective ? { effective: flags.effective } : {}),
  };
};

/**
 * この tick に撃った守り手の index を集める
 *
 * cooldownLeft からの逆算はしない。stepTick は発射時に
 * `Math.max(0, cooldownTicks - 1)` を入れるため「cooldownTicks と等しい」は
 * 決して成り立たず、さらに内部実装が変われば静かに壊れる。`shot` イベントは
 * 発射そのものを表す一次情報であり、設計書 §5.3 の「shot エフェクトに同期」
 * とも一致する。
 */
const firingUnitIndicesOf = (state: CombatState): Set<number> => {
  const indices = new Set<number>();
  state.events.forEach((event) => {
    if (event.kind === 'shot') indices.add(event.unitIndex);
  });
  return indices;
};

/** 表示用の小数の桁（射程 1.6 + 0.6 = 2.2000000000000002 を 2.2 にする） */
const DISPLAY_DECIMALS = 1;
const roundForDisplay = (value: number): number => Number(value.toFixed(DISPLAY_DECIMALS));

/** 攻撃塔の実効値。支援塔・壁（攻撃しない）には無い */
const towerEffectiveOf = (
  state: CombatState,
  unitIndex: number,
  map: StageMap
): TowerEffective | undefined => {
  const unit = state.units[unitIndex];
  const spec = unit ? getCardDefinition(unit.cardId).tower : undefined;
  if (!unit || !spec || spec.aura || spec.damage === 0) return undefined;
  const { total, auraBonus } = towerDamageBreakdown(state, unitIndex, map);
  const range = effectiveRange(state, unitIndex, map);
  return {
    damage: total,
    range: roundForDisplay(range),
    auraDamageBonus: auraBonus,
    auraRangeBonus: roundForDisplay(range - spec.range),
    isHighGround: isHighGround(map, unit.pos),
  };
};

/** 設置物すべてを台座モデルへ変換する */
export const buildPlates = (state: CombatState, map?: StageMap): PlateModel[] => {
  const plates: PlateModel[] = [];
  const firingIndices = firingUnitIndicesOf(state);

  state.units.forEach((unit, index) => {
    plates.push(
      plateOf(
        unit.cardId,
        unit.pos,
        { now: unit.hp, max: unit.maxHp, suffix: 'の耐久', kind: 'hp' },
        {
          isFiring: firingIndices.has(index),
          ...(map ? { effective: towerEffectiveOf(state, index, map) } : {}),
        }
      )
    );
  });

  state.traps.forEach((trap) => {
    const uses = getCardDefinition(trap.cardId).trap?.uses ?? 0;
    plates.push(
      plateOf(trap.cardId, trap.pos, { now: trap.usesLeft, max: uses, suffix: 'の残り回数', kind: 'uses' })
    );
  });

  state.reactors.forEach((reactor) => {
    const interval = getCardDefinition(reactor.cardId).reactor?.intervalTicks ?? 0;
    plates.push(
      plateOf(reactor.cardId, reactor.pos, {
        now: interval - reactor.ticksToMana,
        max: interval,
        suffix: 'のマナ生成',
        kind: 'progress',
      })
    );
  });

  state.embers.forEach((ember) => {
    const cooldown = getCardDefinition(ember.cardId).ember?.cooldownTicks ?? 0;
    plates.push(
      plateOf(
        ember.cardId,
        ember.pos,
        {
          now: cooldown - ember.cooldownLeft,
          max: cooldown,
          suffix: 'の再点火',
          kind: 'progress',
        },
        // use-ashen-rampart-game.ts の interactCell と同じ条件（cooldownLeft === 0）。
        // ここがずれると「今押せる」という合図が嘘をつく。
        { isReady: ember.cooldownLeft === 0 }
      )
    );
  });

  return plates;
};

/**
 * 乗せたマスに重ねる札の影の台座（画面の寸法の設計書 §3.5.2）
 *
 * まだ置いていない札なので状態バーは持たない（statusMax: 0）。見た目は置いた後の台座と同じ。
 * 盤面を渡すと、そこに置いた後の実効値も載せる。射程の輪を置いた後と同じ大きさで
 * 下見するため、隣の支援塔の加算も戦闘と同じ関数で求める（Issue #460）。
 */
export const ghostPlateOf = (
  cardId: string,
  pos: CellPos,
  board?: { state: CombatState; map: StageMap }
): PlateModel => {
  const hp = getCardDefinition(cardId).tower?.hp;
  const effective =
    board && hp !== undefined
      ? towerEffectiveOf(
          { ...board.state, units: [...board.state.units, { cardId, pos, hp, maxHp: hp, cooldownLeft: 0 }] },
          board.state.units.length,
          board.map
        )
      : undefined;
  return plateOf(cardId, pos, { now: 0, max: 0, suffix: '', kind: 'progress' }, { effective });
};

/** 台座の射程（セル）。実効値があればそれを使う。攻撃塔でなければ 0 */
export const plateRangeOf = (plate: PlateModel): number =>
  plate.effective?.range ?? getCardDefinition(plate.cardId).tower?.range ?? 0;
