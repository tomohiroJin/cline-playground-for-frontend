/**
 * StageView（反復7 段階1）: 1ステージの戦闘と決着パネル
 */
import React from 'react';
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { StageView, SETTLE_TO_OFFER_LABEL, SETTLE_TO_SUMMARY_LABEL } from './StageView';
import { PLAINS_MAP, laneOf, type StageMap } from '../domain/board/stage-map';
import { currentStage } from '../domain/expedition/expedition-state';
import { PRESET_DECKS, getCardDefinition } from '../domain/cards/card-pool';
import { placementKindOf } from '../domain/cards/card-definition';
import type { ActiveEnemy, CombatState } from '../domain/combat/combat-state';
import { startExpedition, startStage } from '../application/use-cases/start-expedition';
import { createSeededRandom } from '../infrastructure/random/seeded-random';
import { TICK_INTERVAL_MS } from './use-ashen-rampart-game';
import { createCombatState } from '../domain/combat/combat-state';
import { STAGES } from '../domain/expedition/stage-pool';
import { enemyReachCells } from '../domain/combat/enemy-reach';
import { offPathCells, type CellPos } from '../domain/board/stage-map';
import { appliedValueOf } from './applied-css';

const expedition = startExpedition([...PRESET_DECKS.swift!.cards], 42, createSeededRandom);
const initial = startStage(expedition, createSeededRandom);
/** シード 42 で引いた層1 のステージのマップ（段階3 まではどのステージも PLAINS_MAP だった） */
const expeditionMap = currentStage(expedition)!.map;

/**
 * 「地図と初手を見る時間」を終えて、時間を動かす（Issue #460）
 *
 * 決着済みの状態で開いたときは、開始の操作そのものが無い。
 */
const beginStage = (): void => {
  const start = screen.queryByRole('button', { name: '開始' });
  if (start) fireEvent.click(start);
};

/** 盤面の既定は遠征が引いたステージのマップ。台本を別のステージから取るテストは、そのステージのマップを渡す（段階3） */
const renderStage = (initialState: CombatState, isFinalStage: boolean, map: StageMap = expeditionMap) => {
  const onSettled = jest.fn();
  render(
    <StageView
      cards={expedition.deckCards}
      seed={42}
      map={map}
      initialState={initialState}
      expeditionId="exp-test"
      stageIndex={0}
      isFinalStage={isFinalStage}
      banner={<p>帯のテスト</p>}
      onSettled={onSettled}
    />
  );
  beginStage();
  return onSettled;
};

/** 勝って決着した状態。ゲームループは outcome !== 'playing' では回らないので、開いた時点で決着パネルが出る */
const wonState: CombatState = { ...initial, outcome: 'won' };

/** 1 tick 進めれば決着するよう、ライフ0・進行中の状態を作る（stepTick が敗北を確定させる） */
const aboutToLose = (): CombatState => ({ ...initial, life: 0 });

/**
 * jsdom は window.scrollTo を実装しておらず、StageView のマウント時の先頭戻しで
 * 「Not implemented」を出す。setupTests.ts は全テストに効くので触らず、ここで止める
 */
let scrollToSpy: jest.SpyInstance;
beforeEach(() => {
  scrollToSpy = jest.spyOn(window, 'scrollTo').mockImplementation(() => undefined);
});
afterEach(() => scrollToSpy.mockRestore());

describe('StageView', () => {
  beforeEach(() => {
    jest.useFakeTimers();
    localStorage.clear();
  });
  afterEach(() => jest.useRealTimers());

  it('帯・盤面・手札が出て、決着パネルはまだ出ない', () => {
    renderStage(initial, false);

    expect(screen.getByText('帯のテスト')).toBeInTheDocument();
    expect(screen.getByRole('group', { name: '手札' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: SETTLE_TO_SUMMARY_LABEL })).not.toBeInTheDocument();
  });

  it('敗北すると「遠征の結果へ」だけが出て、押すと残ライフつきで onSettled が呼ばれる', () => {
    const onSettled = renderStage(aboutToLose(), false);
    act(() => {
      jest.advanceTimersByTime(TICK_INTERVAL_MS);
    });

    expect(screen.getByText('城壁は灰燼に帰した')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: SETTLE_TO_OFFER_LABEL })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: SETTLE_TO_SUMMARY_LABEL }));
    expect(onSettled).toHaveBeenCalledWith({ won: false, lifeLeft: 0, enemiesDefeated: 0, leaks: [] });
  });

  it('決着ボタンは押すと無効になり、もう一度押しても onSettled は再度呼ばれない（PR #211 Fix B）', () => {
    // 二重クリックで settleStage が再描画前に2回呼ばれる経路をUI側でも塞ぐ
    const onSettled = renderStage(aboutToLose(), false);
    act(() => {
      jest.advanceTimersByTime(TICK_INTERVAL_MS);
    });

    const settleButton = screen.getByRole('button', { name: SETTLE_TO_SUMMARY_LABEL });
    fireEvent.click(settleButton);
    expect(settleButton).toBeDisabled();

    fireEvent.click(settleButton);
    expect(onSettled).toHaveBeenCalledTimes(1);
  });

  it('決着パネルには勝敗理由の記録欄・再挑戦・ログコピーを出さない（遠征の結果画面へ移した）', () => {
    renderStage(aboutToLose(), false);
    act(() => {
      jest.advanceTimersByTime(TICK_INTERVAL_MS);
    });

    expect(screen.queryByLabelText(/勝敗の理由を記録する/)).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'デッキを組み直す' })).not.toBeInTheDocument();
  });

  it('最終ステージでなければ、勝って決着した状態で開くと「獲得へ進む」が出て、押すと残ライフつきで onSettled が呼ばれる（Minor 1）', () => {
    // outcome を最初から 'won' にしておく（wonState）。ゲームループは outcome !== 'playing' では
    // 回らない（use-ashen-rampart-game.ts）ため、tick を進めずとも決着パネルが即座に出る
    const onSettled = renderStage(wonState, false);

    expect(screen.getByRole('button', { name: SETTLE_TO_OFFER_LABEL })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: SETTLE_TO_OFFER_LABEL }));
    expect(onSettled).toHaveBeenCalledWith({ won: true, lifeLeft: wonState.life, enemiesDefeated: 0, leaks: [] });
  });

  it('決着を伝えるとき、砦に通した敵の内訳を付ける（Issue #460）', () => {
    const lost: ActiveEnemy = {
      id: 1, enemyId: 'swarm', hp: 8, maxHp: 8, progress: 9, spawnTick: 0,
      laneIndex: 0, alive: false, leaked: true, groundedUntilTick: 0,
    };
    const onSettled = renderStage({ ...wonState, enemies: [lost, { ...lost, id: 2 }] }, false);
    fireEvent.click(screen.getByRole('button', { name: SETTLE_TO_OFFER_LABEL }));
    expect(onSettled).toHaveBeenCalledWith(
      expect.objectContaining({ leaks: [{ laneIndex: 0, enemyId: 'swarm', count: 2 }] })
    );
  });

  it('最終ステージで勝って決着した状態で開くと「遠征の結果へ」が出る（Minor 1）', () => {
    renderStage(wonState, true);

    expect(screen.getByRole('button', { name: SETTLE_TO_SUMMARY_LABEL })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: SETTLE_TO_OFFER_LABEL })).not.toBeInTheDocument();
  });
});

describe('戦闘画面の骨組み（画面の寸法の設計書 §3.2）', () => {
  beforeEach(() => {
    jest.useFakeTimers();
    localStorage.clear();
  });
  afterEach(() => jest.useRealTimers());

  it('上の帯・盤面の側・情報の列・手札の帯の順に並ぶ', () => {
    renderStage(initial, false);
    const screenEl = screen.getByTestId('ashen-rampart-layout');
    const order = Array.from(screenEl.querySelectorAll('[data-testid]'))
      .map((el) => el.getAttribute('data-testid'))
      .filter((id) => ['battle-top-band', 'board-side', 'info-column', 'hand-band'].includes(id ?? ''));
    expect(order).toEqual(['battle-top-band', 'board-side', 'info-column', 'hand-band']);
  });

  it('遠征の帯は上の帯の中に描かれる', () => {
    renderStage(initial, false);
    expect(within(screen.getByTestId('battle-top-band')).getByText('帯のテスト')).toBeInTheDocument();
  });

  it('情報の列は DOM で 予告 → 敵 → 続き → 理由 → 拒否理由 の順', () => {
    renderStage(initial, false);
    const column = screen.getByTestId('info-column');
    const ids = Array.from(column.children).map((el) => el.getAttribute('data-testid'));
    expect(ids).toEqual(['info-preview', 'info-enemies', 'info-more-below', 'life-loss-reason-slot', 'board-info-slot']);
  });

  it('このステージの敵の一覧は敵の欄の中にある', () => {
    renderStage(initial, false);
    expect(
      within(screen.getByTestId('info-enemies')).getByRole('list', { name: 'このステージの敵' })
    ).toBeInTheDocument();
  });

  it('決着の表示は盤面の枠の子として描かれる', () => {
    renderStage(wonState, false);
    const wrapper = screen.getByTestId('board-wrapper');
    expect(within(wrapper).getByRole('button', { name: /獲得へ進む|遠征の結果へ/ })).toBeInTheDocument();
  });

  it('マウント時に文書の先頭へ戻す（デッキ構成のスクロール位置を持ち越さない）', () => {
    const scrollTo = jest.spyOn(window, 'scrollTo').mockImplementation(() => undefined);
    renderStage(initial, false);
    expect(scrollTo).toHaveBeenCalledWith(0, 0);
    scrollTo.mockRestore();
  });

  it('低い画面の案内を2種類とも持つ（出し分けは CSS。E2E で測る）', () => {
    renderStage(initial, false);
    const hint = screen.getByTestId('low-screen-hint');
    expect(hint).toHaveTextContent('画面を縦にすると盤面と手札を同時に見られます');
    expect(hint).toHaveTextContent('ウィンドウの高さを 500px 以上にすると盤面と手札を同時に見られます');
  });
});

describe('敵の能力表示の結線（反復7 段階2・§4.3 #4）', () => {
  beforeEach(() => {
    jest.useFakeTimers();
    localStorage.clear();
  });
  afterEach(() => jest.useRealTimers());

  it('札を選ばずに盾衛のいるセルをタップすると、盤面の下の枠に盾衛の能力表示が出て、もう一度タップすると閉じる', () => {
    // 凡例のボタンは無くした（画面の寸法の設計書 §3.3）。敵の能力表示の入口は盤面の敵セルだけ。
    // 平原（PLAINS_MAP）の北レーンは y=2 を x=0→8 へ進む。progress 2.2 はセル (2,2)（enemy-at-cell.test.ts）。
    // 段階3 で遠征の引くステージが平原でなくなったので、盤面を平原に固定する
    const warden: ActiveEnemy = {
      id: 1, enemyId: 'warden', hp: 45, maxHp: 45, progress: 2.2, spawnTick: 0,
      laneIndex: 0, alive: true, leaked: false, groundedUntilTick: 0,
    };
    renderStage({ ...initial, enemies: [warden] }, false, PLAINS_MAP);
    const cell = screen.getByTestId('cell-2-2');

    fireEvent.click(cell);

    const slot = screen.getByTestId('board-info-slot');
    expect(slot).toHaveTextContent('敵 盾衛');
    expect(slot).toHaveTextContent('装甲4');

    fireEvent.click(cell);

    expect(screen.queryByTestId('enemy-inspect-panel')).not.toBeInTheDocument();
  });

  it('このステージの敵の一覧が出て、凡例のボタンは無い', () => {
    renderStage(initial, false);

    expect(screen.getByRole('list', { name: 'このステージの敵' })).toBeInTheDocument();
    expect(screen.queryByRole('list', { name: '敵の凡例' })).not.toBeInTheDocument();
    expect(screen.queryAllByRole('button', { name: /の能力を見る/ })).toHaveLength(0);
  });

  it('札を選んだまま再点火できる燠火をタップしても、能力表示に「クリックで再点火」は出ない（isDuringCardSelection の配線）', () => {
    // 選択中はタップが能力表示に回り再点火は起きない（interactCell の分岐）。BoardInfoSlot へ
    // isDuringCardSelection を渡す配線（StageView.tsx）が外れると、この能力表示に
    // 「クリックで再点火」が出てしまう（選択中はタップしても再点火しないので嘘になる）。
    // コントローラの指摘どおり、この配線だけを検査する（この配線を一時的に外すと本テストは赤になる）。
    const emberPos = { x: 1, y: 1 };
    const stateWithEmber: CombatState = {
      ...initial,
      embers: [{ cardId: 'ember-blast', pos: emberPos, cooldownLeft: 0 }],
    };
    renderStage(stateWithEmber, false);

    // 配置が要る札（placementKindOf が 'none' ではない）を、払えるものの中から選ぶ。
    // 'none' の札（呪文・徴発）は選んだ瞬間に即座に使われて選択が外れ、次のセルタップは
    // 「選択なし」の経路（再点火が優先）に落ちる。その経路では能力表示自体が開かないため、
    // 「クリックで再点火が無い」が isDuringCardSelection の配線を経由せずに空虚に成立してしまう
    // （修正ラウンド1・レビュー Minor 1）。選択を保つ札で検査することでこれを避ける。
    const placeableIndex = stateWithEmber.deck.hand.findIndex(
      (cardId) =>
        placementKindOf(getCardDefinition(cardId)) !== 'none' &&
        getCardDefinition(cardId).cost <= stateWithEmber.mana
    );
    expect(placeableIndex).toBeGreaterThanOrEqual(0);
    const cardButtons = screen.getAllByRole('button', { name: /コスト/ });
    const target = cardButtons[placeableIndex]!;
    expect(target).not.toBeDisabled();
    fireEvent.click(target);

    fireEvent.click(screen.getByTestId(`cell-${emberPos.x}-${emberPos.y}`));

    // 選択が保たれたまま能力表示が実際に開いたことを確かめる。開いていなければ
    // 「クリックで再点火が無い」は選択が外れて再点火経路に落ちただけの空虚な成功になる
    const slot = screen.getByTestId('board-info-slot');
    expect(within(slot).getByTestId('inspect-panel')).toBeInTheDocument();
    expect(within(slot).queryByText('クリックで再点火')).not.toBeInTheDocument();
  });
});

describe('置けないセルの結線（画面の寸法の設計書 §3.5）', () => {
  beforeEach(() => {
    jest.useFakeTimers();
    localStorage.clear();
  });
  afterEach(() => jest.useRealTimers());

  it('魔力炉の配置待ちの間は、描画で「ここに置ける」が0個になり、砦以外のセルすべてに網目が付く', () => {
    // visiblePlaceableCells / blockedCells の配線（StageView.tsx）が game.placeableCells に戻る・
    // 渡し忘れると、このテストは赤になる
    // 段階3 で暫定の城下（PLAINS_MAP）から本番の城下（3レーン）に移した
    const castleTown = STAGES.find((stage) => stage.id === 'castle-town')!;
    const state = createCombatState(
      { drawPile: ['ballista', 'ballista'], hand: ['reactor', 'reactor', 'ballista'], graveyard: [] },
      castleTown.waves
    );
    renderStage(state, false, castleTown.map);
    const selectReactor = () => fireEvent.click(screen.getAllByRole('button', { name: /コスト/ })[0]!);
    const blockedCount = () => document.querySelectorAll('[data-blocked="true"]').length;
    const openCells = () => screen.queryAllByRole('button', { name: /ここに置ける/ });

    // 配置待ちになる前: 置けるセルも網目もある（空虚にしない）
    selectReactor();
    expect(openCells().length).toBeGreaterThan(0);
    expect(blockedCount()).toBeGreaterThan(0);

    fireEvent.click(openCells()[0]!);
    act(() => {
      jest.advanceTimersByTime(TICK_INTERVAL_MS);
    });
    selectReactor();

    expect(openCells()).toHaveLength(0);
    expect(blockedCount()).toBe(castleTown.map.width * castleTown.map.height - 1);
  });
});

describe('乗せたマスの影と射程の知らせの結線（§3.5.2）', () => {
  beforeEach(() => {
    jest.useFakeTimers();
    localStorage.clear();
  });
  afterEach(() => jest.useRealTimers());

  /**
   * 涸れ沢。射程持ちの敵（北の雑兵）がいて、射程の届く経路外がある
   * （段階3 で暫定の涸れ沢（PLAINS_MAP）から本番の涸れ沢（DRY_CREEK_MAP）に移した）
   */
  const dryRavine = STAGES.find((stage) => stage.id === 'dry-creek')!;
  const ravineMap = dryRavine.map;
  const reach = (): CellPos[] => enemyReachCells(ravineMap, dryRavine.waves);
  const ravineState = (hand: string[], placed: Partial<Pick<CombatState, 'units' | 'reactors'>> = {}): CombatState => ({
    ...createCombatState({ drawPile: ['ballista', 'ballista'], hand, graveyard: [] }, dryRavine.waves),
    ...placed,
  });
  const ballistaAt = (pos: CellPos) => {
    const hp = getCardDefinition('ballista').tower!.hp;
    return { cardId: 'ballista', pos, hp, maxHp: hp, cooldownLeft: 0 };
  };
  /** 手札の index 番目の札のボタン（手札の並び順） */
  const cardButton = (index: number) => screen.getAllByRole('button', { name: /コスト/ })[index]!;
  const cellAt = (pos: CellPos) => screen.getByTestId(`cell-${pos.x}-${pos.y}`);
  const ghosts = () => screen.queryAllByTestId('placement-ghost');
  const hints = () => screen.queryAllByTestId('placement-reach-hint');
  const outsideReach = (): CellPos => {
    const outside = offPathCells(ravineMap).find((cell) => !reach().some((r) => r.x === cell.x && r.y === cell.y));
    if (!outside) throw new Error('前提が壊れています: 射程外の経路外がありません');
    return outside;
  };
  const fort: CellPos = { x: 8, y: 3 };

  it('前提: 涸れ沢には射程の届く経路外がある', () => {
    expect(reach().length).toBeGreaterThan(0);
  });

  it('弩砲を選んで射程内の経路外に乗せると影と知らせ、射程外の経路外では影だけ、砦ではどちらも無い', () => {
    renderStage(ravineState(['ballista', 'reactor']), false, ravineMap);
    fireEvent.click(cardButton(0));

    fireEvent.pointerEnter(cellAt(reach()[0]!));
    expect(ghosts()).toHaveLength(1);
    expect(hints()).toHaveLength(1);
    fireEvent.pointerLeave(cellAt(reach()[0]!));

    fireEvent.pointerEnter(cellAt(outsideReach()));
    expect(ghosts()).toHaveLength(1);
    expect(hints()).toHaveLength(0);
    fireEvent.pointerLeave(cellAt(outsideReach()));

    fireEvent.pointerEnter(cellAt(fort));
    expect(ghosts()).toHaveLength(0);
    expect(hints()).toHaveLength(0);
  });

  it('弩砲を選んで道のマスに乗せても、白い点線の枠と札の絵が出る（道に置けることを伝える）', () => {
    renderStage(ravineState(['ballista', 'reactor']), false, ravineMap);
    fireEvent.click(cardButton(0));
    const road = cellAt(laneOf(ravineMap, 0)[1]!);
    expect(road).toHaveAttribute('data-path', 'true');

    fireEvent.pointerEnter(road);
    expect(ghosts()).toHaveLength(1);
    expect(screen.getAllByTestId('placement-frame')).toHaveLength(1);
    expect(screen.getByTestId('placement-art').querySelector('svg[data-art="ballista"]')).not.toBeNull();
  });

  it('魔力炉を選んで射程内の経路外に乗せると、影は出るが知らせは出ない（知らせは守り手だけ）', () => {
    renderStage(ravineState(['ballista', 'reactor']), false, ravineMap);
    fireEvent.click(cardButton(1));

    fireEvent.pointerEnter(cellAt(reach()[0]!));
    expect(ghosts()).toHaveLength(1);
    expect(hints()).toHaveLength(0);
  });

  it('選択を外すと乗せても影は出ない。選び直して一時停止しても影は出ない', () => {
    renderStage(ravineState(['ballista', 'reactor']), false, ravineMap);
    const target = cellAt(outsideReach());

    fireEvent.click(cardButton(0));
    fireEvent.pointerEnter(target);
    // 空虚にしないため、選択中は影が出ていることを先に表明する
    expect(ghosts()).toHaveLength(1);
    fireEvent.pointerLeave(target);

    fireEvent.click(cardButton(0));
    fireEvent.pointerEnter(target);
    expect(ghosts()).toHaveLength(0);
    fireEvent.pointerLeave(target);

    fireEvent.click(cardButton(0));
    fireEvent.click(screen.getByRole('button', { name: '一時停止' }));
    fireEvent.pointerEnter(target);
    expect(ghosts()).toHaveLength(0);
  });

  it('弩砲を選んでも盤面のどのセルにも斜線が無く、盤面の下の枠には選んだ札の説明が出る', () => {
    renderStage(ravineState(['ballista', 'reactor']), false, ravineMap);
    fireEvent.click(cardButton(0));

    // 空虚にしないため、射程のセルが「敵の射程内」と読まれている（選択が効いている）ことを先に表明する
    expect(cellAt(reach()[0]!)).toHaveAttribute('data-threatened', 'true');
    const cells = Array.from(document.querySelectorAll('[data-testid^="cell-"]'));
    expect(cells.length).toBe(ravineMap.width * ravineMap.height);
    cells.forEach((cell) => {
      expect(appliedValueOf(cell, 'background') ?? '').not.toContain('repeating-linear-gradient');
    });
    expect(within(screen.getByTestId('board-info-slot')).getByTestId('card-info-panel')).toHaveTextContent('弩砲');
    expect(screen.queryByTestId('stripe-legend')).not.toBeInTheDocument();
  });

  it('射程内の経路外に置いた弩砲を、札を選ばずにタップすると能力表示に「敵の射程内」が出る。選んで外した後も、もう一度タップすれば出る', () => {
    const target = reach()[0]!;
    renderStage(ravineState(['ballista', 'reactor'], { units: [ballistaAt(target)] }), false, ravineMap);
    const slot = () => screen.getByTestId('board-info-slot');

    fireEvent.click(screen.getByTestId(`cell-${target.x}-${target.y}`));
    expect(within(slot()).getByTestId('inspect-panel')).toBeInTheDocument();
    expect(within(slot()).getByText('敵の射程内')).toBeInTheDocument();

    // 弩砲を選んで外すと能力表示は閉じる（selectCard）ので、そのセルをもう一度タップする
    fireEvent.click(cardButton(0));
    fireEvent.click(cardButton(0));
    expect(screen.queryByTestId('inspect-panel')).not.toBeInTheDocument();
    fireEvent.click(screen.getByTestId(`cell-${target.x}-${target.y}`));
    expect(within(slot()).getByTestId('inspect-panel')).toBeInTheDocument();
    expect(within(slot()).getByText('敵の射程内')).toBeInTheDocument();
  });

  it('射程外の経路外に置いた弩砲・射程内のセルに置いた魔力炉をタップすると、能力表示は開くが「敵の射程内」は出ない', () => {
    const inside = reach()[0]!;
    const outside = offPathCells(ravineMap).find((cell) => !reach().some((r) => r.x === cell.x && r.y === cell.y));
    expect(outside).toBeDefined();
    renderStage(
      ravineState(['ballista'], { units: [ballistaAt(outside!)], reactors: [{ cardId: 'reactor', pos: inside, ticksToMana: 10 }] }),
      false,
      ravineMap
    );
    const slot = () => screen.getByTestId('board-info-slot');

    fireEvent.click(screen.getByTestId(`cell-${outside!.x}-${outside!.y}`));
    expect(within(slot()).getByTestId('inspect-panel')).toHaveTextContent('弩砲');
    expect(within(slot()).queryByText('敵の射程内')).not.toBeInTheDocument();

    fireEvent.click(screen.getByTestId(`cell-${inside.x}-${inside.y}`));
    expect(within(slot()).getByTestId('inspect-panel')).toHaveTextContent('魔力炉');
    expect(within(slot()).queryByText('敵の射程内')).not.toBeInTheDocument();
  });

  describe('遠征をやめる（Issue #219 候補3）', () => {
    const renderQuittable = (initialState: CombatState = initial) => {
      const onQuit = jest.fn();
      render(
        <StageView
          cards={expedition.deckCards}
          seed={42}
          map={expeditionMap}
          initialState={initialState}
          expeditionId="exp-test"
          stageIndex={0}
          isFinalStage={false}
          onSettled={jest.fn()}
          onQuit={onQuit}
        />
      );
      beginStage();
      return onQuit;
    };
    const QUIT_DIALOG = { name: '遠征をやめる確認' };

    it('進行中はやめるボタンが無く、一時停止すると出る', () => {
      renderQuittable();
      expect(screen.queryByRole('button', { name: 'やめる' })).not.toBeInTheDocument();

      fireEvent.click(screen.getByRole('button', { name: '一時停止' }));

      expect(screen.getByRole('button', { name: 'やめる' })).toBeInTheDocument();
    });

    it('やめるを押しただけでは終わらず、確認で「遠征をやめる」を押すと onQuit が1回呼ばれる', () => {
      const onQuit = renderQuittable();
      fireEvent.click(screen.getByRole('button', { name: '一時停止' }));
      fireEvent.click(screen.getByRole('button', { name: 'やめる' }));

      expect(onQuit).not.toHaveBeenCalled();
      const dialog = screen.getByRole('alertdialog', QUIT_DIALOG);
      expect(dialog).toHaveTextContent('この遠征をやめますか');

      const confirm = within(dialog).getByRole('button', { name: '遠征をやめる' });
      fireEvent.click(confirm);
      fireEvent.click(confirm);

      expect(onQuit).toHaveBeenCalledTimes(1);
    });

    it('確認で「続ける」を押すと確認が閉じ、onQuit は呼ばれず、一時停止のまま', () => {
      const onQuit = renderQuittable();
      fireEvent.click(screen.getByRole('button', { name: '一時停止' }));
      fireEvent.click(screen.getByRole('button', { name: 'やめる' }));

      fireEvent.click(within(screen.getByRole('alertdialog', QUIT_DIALOG)).getByRole('button', { name: '続ける' }));

      expect(screen.queryByRole('alertdialog', QUIT_DIALOG)).not.toBeInTheDocument();
      expect(onQuit).not.toHaveBeenCalled();
      expect(screen.getByRole('button', { name: '再開' })).toBeInTheDocument();
    });

    it('確認を開いたまま再開すると確認は閉じ、もう一度止めても勝手に開かない', () => {
      renderQuittable();
      fireEvent.click(screen.getByRole('button', { name: '一時停止' }));
      fireEvent.click(screen.getByRole('button', { name: 'やめる' }));

      fireEvent.keyDown(window, { code: 'Space' });
      expect(screen.queryByRole('alertdialog', QUIT_DIALOG)).not.toBeInTheDocument();

      fireEvent.keyDown(window, { code: 'Space' });
      expect(screen.getByRole('button', { name: '再開' })).toBeInTheDocument();
      expect(screen.queryByRole('alertdialog', QUIT_DIALOG)).not.toBeInTheDocument();
    });

    it('決着した後は一時停止してもやめるボタンを出さない（決着ボタンで進む）', () => {
      renderQuittable(wonState);

      fireEvent.click(screen.getByRole('button', { name: '一時停止' }));

      expect(screen.queryByRole('button', { name: 'やめる' })).not.toBeInTheDocument();
    });

    it('onQuit を渡さなければ一時停止してもやめるボタンは出ない', () => {
      renderStage(initial, false);

      fireEvent.click(screen.getByRole('button', { name: '一時停止' }));

      expect(screen.queryByRole('button', { name: 'やめる' })).not.toBeInTheDocument();
    });
  });
});
