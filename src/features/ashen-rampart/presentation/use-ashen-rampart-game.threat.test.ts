/**
 * 敵の射程のセル（反復7 段階2・設計書 §4.3 #5）
 *
 * 守り手の札を選んでいる間だけ、そのステージの台本から求めたセルを返す
 * （画面の寸法の設計書 §3.5.1 決まったこと1。射程攻撃を受けるのは守り手だけ）。
 */
import { renderHook, act } from '@testing-library/react';
import { useAshenRampartGame } from './use-ashen-rampart-game';
import { PLAINS_MAP } from '../domain/board/stage-map';
import { enemyReachCells } from '../domain/combat/enemy-reach';
import { getCardDefinition, PRESET_DECKS } from '../domain/cards/card-pool';
import { placementKindOf } from '../domain/cards/card-definition';
import type { CellPos } from '../domain/board/stage-map';
import { offPathCells } from '../domain/board/stage-map';
import { createCombatState, type CombatState, type PlacedUnit } from '../domain/combat/combat-state';
import { STAGES } from '../domain/expedition/stage-pool';
import type { PlayLogPort } from '../application/ports/play-log-port';

const silentLog: PlayLogPort = { record: () => undefined, exportAll: () => ({ version: 8, events: [] }) };

describe('threatenedCells', () => {
  it('カードを選ぶ前は空で、守り手の札を選ぶと台本から求めた射程のセルになる', () => {
    const { result } = renderHook(() =>
      useAshenRampartGame({ cards: [...PRESET_DECKS.swift!.cards], seed: 1, playLog: silentLog })
    );
    expect(result.current.threatenedCells).toEqual([]);
    const index = result.current.state.deck.hand.findIndex(
      (id) => placementKindOf(getCardDefinition(id)) === 'unit'
    );
    expect(index).toBeGreaterThanOrEqual(0);

    act(() => result.current.selectCard(index));

    expect(result.current.threatenedCells).toEqual(enemyReachCells(PLAINS_MAP, result.current.state.waves));
    expect(result.current.threatenedCells.length).toBeGreaterThan(0);
  });

  it('一時停止中は出さない（置けるセルも出ないため）', () => {
    const { result } = renderHook(() =>
      useAshenRampartGame({ cards: [...PRESET_DECKS.swift!.cards], seed: 1, playLog: silentLog })
    );
    const index = result.current.state.deck.hand.findIndex(
      (id) => placementKindOf(getCardDefinition(id)) === 'unit'
    );
    expect(index).toBeGreaterThanOrEqual(0);
    act(() => result.current.selectCard(index));
    // 空虚にしないため、一時停止の前は射程のセルが返っていることを先に表明する
    expect(result.current.threatenedCells.length).toBeGreaterThan(0);
    act(() => result.current.togglePause());

    expect(result.current.threatenedCells).toEqual([]);
  });
});

/**
 * 涸れ沢。射程持ちの敵（北の雑兵）がいて射程のセルがある
 * （段階3 で暫定の涸れ沢（PLAINS_MAP）から本番の涸れ沢（DRY_CREEK_MAP）に移した）
 */
const dryRavine = STAGES.find((stage) => stage.id === 'dry-creek')!;
const ravineMap = dryRavine.map;
const reachOf = (): CellPos[] => enemyReachCells(ravineMap, dryRavine.waves);
const sameCell = (a: CellPos, b: CellPos): boolean => a.x === b.x && a.y === b.y;

/** 置いた守り手（PlacedUnit）を作る。HP はカード定義の値 */
const placedUnit = (cardId: string, pos: CellPos): PlacedUnit => {
  const hp = getCardDefinition(cardId).tower!.hp;
  return { cardId, pos, hp, maxHp: hp, cooldownLeft: 0 };
};

/** 涸れ沢の台本で、手札と設置物を指定した状態 */
const ravineState = (hand: string[], placed: Partial<Pick<CombatState, 'units' | 'reactors'>> = {}): CombatState => ({
  ...createCombatState({ drawPile: ['ballista', 'ballista'], hand, graveyard: [] }, dryRavine.waves),
  ...placed,
});

const renderRavine = (initialState: CombatState) =>
  renderHook(() =>
    useAshenRampartGame({ cards: [...PRESET_DECKS.swift!.cards], seed: 1, playLog: silentLog, map: ravineMap, initialState })
  );

describe('射程のセルを返す札（画面の寸法の設計書 §3.5.1 決まったこと1・§3.5.2）', () => {
  it('魔力炉・罠・燠火を選んでいる間は射程のセルを返さない（射程攻撃を受けるのは守り手だけ。§3.5.1 未決1）', () => {
    expect(reachOf().length).toBeGreaterThan(0);
    const { result } = renderRavine(ravineState(['reactor', 'spike-trap', 'ember-blast', 'ballista']));
    (['reactor', 'spike-trap', 'ember-blast'] as const).forEach((cardId) => {
      const index = result.current.state.deck.hand.indexOf(cardId);
      expect(index).toBeGreaterThanOrEqual(0);
      act(() => result.current.selectCard(index));
      expect(result.current.selectedIndex).toBe(index);
      expect(result.current.threatenedCells).toEqual([]);
      act(() => result.current.selectCard(index));
      expect(result.current.selectedIndex).toBeNull();
    });
    // 空虚にしないため、同じ状態で守り手（弩砲）を選ぶと射程のセルが返ることも表明する
    act(() => result.current.selectCard(result.current.state.deck.hand.indexOf('ballista')));
    expect(result.current.threatenedCells.length).toBeGreaterThan(0);
  });
});

describe('inspectedPlateInReach（画面の寸法の設計書 §3.5.1 の A の一部）', () => {
  it('射程内の経路外に置いた守り手を、札を選ばずに開くと true', () => {
    const target = reachOf()[0]!;
    const { result } = renderRavine(ravineState(['ballista', 'reactor'], { units: [placedUnit('ballista', target)] }));
    act(() => result.current.interactCell(target));
    expect(result.current.inspectedPlate?.cardId).toBe('ballista');
    expect(result.current.inspectedPlateInReach).toBe(true);

    // 札を選んで外すと能力表示は閉じる（selectCard が setInspectedKey(null)）ので、もう一度開く。
    // 選択の有無で値が変わらないこと（reachCells から判定している）を確かめる
    const ballistaIndex = result.current.state.deck.hand.indexOf('ballista');
    act(() => result.current.selectCard(ballistaIndex));
    act(() => result.current.selectCard(ballistaIndex));
    expect(result.current.selectedIndex).toBeNull();
    act(() => result.current.interactCell(target));
    expect(result.current.inspectedPlate?.cardId).toBe('ballista');
    expect(result.current.inspectedPlateInReach).toBe(true);
  });

  it('inspectedPlateInReach: 射程外の経路外に置いた守り手を開くと false', () => {
    const reach = reachOf();
    const outside = offPathCells(ravineMap).find((cell) => !reach.some((r) => sameCell(r, cell)));
    expect(outside).toBeDefined();
    const { result } = renderRavine(ravineState(['ballista'], { units: [placedUnit('ballista', outside!)] }));
    act(() => result.current.interactCell(outside!));
    expect(result.current.inspectedPlate?.cardId).toBe('ballista');
    expect(result.current.inspectedPlateInReach).toBe(false);
  });

  it('inspectedPlateInReach: 射程内のセルに置いた魔力炉を開くと false', () => {
    const target = reachOf()[0]!;
    const { result } = renderRavine(ravineState(['ballista'], { reactors: [{ cardId: 'reactor', pos: target, ticksToMana: 10 }] }));
    act(() => result.current.interactCell(target));
    expect(result.current.inspectedPlate?.cardId).toBe('reactor');
    expect(result.current.inspectedPlateInReach).toBe(false);
  });

  it('inspectedPlateInReach: 能力表示を開いていなければ false', () => {
    const target = reachOf()[0]!;
    const { result } = renderRavine(ravineState(['ballista'], { units: [placedUnit('ballista', target)] }));
    expect(result.current.inspectedPlate).toBeUndefined();
    expect(result.current.inspectedPlateInReach).toBe(false);
  });
});

describe('placingCardId（乗せたマスの影の札。画面の寸法の設計書 §3.5.2）', () => {
  it('札を選ぶ前は undefined、弩砲を選ぶと ballista、一時停止で undefined', () => {
    const { result } = renderRavine(ravineState(['ballista', 'reactor']));
    expect(result.current.placingCardId).toBeUndefined();

    act(() => result.current.selectCard(result.current.state.deck.hand.indexOf('ballista')));
    expect(result.current.placingCardId).toBe('ballista');

    act(() => result.current.togglePause());
    expect(result.current.placingCardId).toBeUndefined();
  });

  it('魔力炉を選ぶと reactor（配置待ちでも id は返す。影は置けるセルが空なので出ない）', () => {
    const { result } = renderRavine(ravineState(['ballista', 'reactor']));
    act(() => result.current.selectCard(result.current.state.deck.hand.indexOf('reactor')));
    expect(result.current.placingCardId).toBe('reactor');
  });
});
