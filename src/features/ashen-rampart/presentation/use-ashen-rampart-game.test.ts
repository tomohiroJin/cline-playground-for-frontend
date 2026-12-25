/**
 * ゲームループのテスト
 *
 * 時間を進めるのは setInterval だけで、ロジックは domain にある。
 * このフックが持つのは「入力の受け取り」「タイマー」「ログ」だけ。
 */
import React, { StrictMode } from 'react';
import { renderHook, act } from '@testing-library/react';
import { useAshenRampartGame, TICK_INTERVAL_MS } from './use-ashen-rampart-game';
import type { CellPos } from '../domain/board/stage-map';
import { PLAINS_MAP, fortressCell } from '../domain/board/stage-map';
import { getCardDefinition, PRESET_DECKS } from '../domain/cards/card-pool';
import { placementKindOf } from '../domain/cards/card-definition';
import { COUNTDOWN_TICKS, createCombatState } from '../domain/combat/combat-state';
import { STAGES } from '../domain/expedition/stage-pool';
import { PLAINS_WAVES } from '../domain/combat/waves';
import { enemyPosition } from '../domain/combat/enemy-position';
import type { PlayLogEventBody, PlayLogPort } from '../application/ports/play-log-port';

const createMockPlayLog = (): PlayLogPort & { events: PlayLogEventBody[] } => {
  const events: PlayLogEventBody[] = [];
  return {
    events,
    record: (e) => {
      events.push(e);
    },
    exportAll: () => ({ version: 3, events: events.map((e) => ({ ...e, at: 0 })) }),
  };
};

const swiftCards = (): string[] => [...PRESET_DECKS.swift!.cards];

/**
 * 燠火の再点火を検証するための専用デッキ（構築規則を満たす DECK_SIZE 枚）
 *
 * プリセットに業火が入っているかは較正のたびに変わる。検証したいのは
 * 「燠火のあるセルをクリックすると再点火される」というフックの振る舞いなので、
 * プリセットに依存させない。
 */
const emberDeckCards = (): string[] => [
  'ember-blast',
  'reactor',
  'reactor',
  'reactor',
  'reactor',
  'arrow-tower',
  'arrow-tower',
  'arrow-tower',
  'stone-wall',
  'stone-wall',
  'stone-wall',
  'cannon-tower',
  'cannon-tower',
  'cannon-tower',
  'ballista',
  'ballista',
  'ballista',
  'spike-trap',
  'spike-trap',
  'spike-trap',
];

/**
 * 燠火を2基置くための専用デッキ（反復6 最終レビュー指摘 I2 の再発防止用）
 *
 * emberIndex が定数0に固定されていないことを検査するには、2基目
 * （emberIndex: 1）を再点火する経路が要る。シード71 はこのデッキの
 * 初期手札が ['reactor', 'ember-blast', 'ember-blast'] になり、
 * 魔力炉と業火2枚をドローを待たずに揃えられるため採用した
 * （業火はコスト2で初期マナ2枚では1基しか置けず、2基目は魔力炉が
 * 生むマナを待つ必要がある。実測で確認済み）。
 */
const auraDeckCards = (): string[] => [
  'reactor',
  'reactor',
  'reactor',
  'reactor',
  'arrow-tower',
  'arrow-tower',
  'arrow-tower',
  'beacon',
  'beacon',
  'beacon',
  'stone-wall',
  'stone-wall',
  'stone-wall',
  'ballista',
  'ballista',
  'ballista',
  'cannon-tower',
  'cannon-tower',
  'cannon-tower',
  'spike-trap',
];

const twoEmberDeckCards = (): string[] => [
  'ember-blast',
  'ember-blast',
  'reactor',
  'reactor',
  'reactor',
  'reactor',
  'arrow-tower',
  'arrow-tower',
  'arrow-tower',
  'stone-wall',
  'stone-wall',
  'stone-wall',
  'cannon-tower',
  'cannon-tower',
  'cannon-tower',
  'ballista',
  'ballista',
  'ballista',
  'spike-trap',
  'spike-trap',
];

describe('useAshenRampartGame', () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  it('マウント時に run_started がシードとデッキ構成付きで1回記録される', () => {
    const log = createMockPlayLog();
    renderHook(() => useAshenRampartGame({ cards: swiftCards(), seed: 1, playLog: log }));
    const started = log.events.filter((e) => e.kind === 'run_started');
    expect(started).toHaveLength(1);
    expect(started[0]).toMatchObject({ seed: 1, iteration: 8 });
  });

  it('StrictMode 下でもカードを1枚配置できる（指摘1の回帰: updater 内の副作用で操作が握り潰されていた）', () => {
    const { result } = renderHook(() => useAshenRampartGame({ cards: swiftCards(), seed: 1 }), {
      wrapper: ({ children }) => React.createElement(StrictMode, null, children),
    });
    // 「盤面に置けて、いま払える」札を手札から探す。カード名の決め打ちだと
    // プリセット構成を変えたときに、置けない札や払えない札を選んで偽の赤になる
    const towerIndex = result.current.state.deck.hand.findIndex((id) => {
      const card = getCardDefinition(id);
      return placementKindOf(card) !== 'none' && card.cost <= result.current.state.mana;
    });
    expect(towerIndex).toBeGreaterThanOrEqual(0);
    act(() => result.current.selectCard(towerIndex));
    const pos = result.current.placeableCells[0];
    expect(pos).toBeDefined();
    act(() => result.current.clickCell(pos!));
    act(() => {
      jest.advanceTimersByTime(TICK_INTERVAL_MS);
    });
    const totalPlaced =
      result.current.state.units.length +
      result.current.state.reactors.length +
      result.current.state.traps.length +
      result.current.state.embers.length;
    // StrictMode の二重呼び出しで pendingRef が空のまま消費されると、この配置は握り潰されて0になる
    expect(totalPlaced).toBe(1);
  });

  it('時間経過で tick が進む', () => {
    const { result } = renderHook(() => useAshenRampartGame({ cards: swiftCards(), seed: 1 }));
    act(() => {
      jest.advanceTimersByTime(TICK_INTERVAL_MS * 10);
    });
    expect(result.current.state.tick).toBe(10);
  });

  it('一時停止すると tick が進まず paused が記録される', () => {
    const log = createMockPlayLog();
    const { result } = renderHook(() =>
      useAshenRampartGame({ cards: swiftCards(), seed: 1, playLog: log })
    );
    act(() => result.current.togglePause());
    const before = result.current.state.tick;
    act(() => {
      jest.advanceTimersByTime(TICK_INTERVAL_MS * 10);
    });
    expect(result.current.state.tick).toBe(before);
    expect(log.events.filter((e) => e.kind === 'paused')).toHaveLength(1);
  });

  it('再開すると resumed が記録され tick が再び進む', () => {
    const log = createMockPlayLog();
    const { result } = renderHook(() =>
      useAshenRampartGame({ cards: swiftCards(), seed: 1, playLog: log })
    );
    act(() => result.current.togglePause());
    act(() => result.current.togglePause());
    act(() => {
      jest.advanceTimersByTime(TICK_INTERVAL_MS * 5);
    });
    expect(log.events.filter((e) => e.kind === 'resumed')).toHaveLength(1);
    expect(result.current.state.tick).toBe(5);
  });

  it('カードを選ぶと置けるマスだけが返る（上限はカード種別で決まる）', () => {
    const { result } = renderHook(() => useAshenRampartGame({ cards: swiftCards(), seed: 1 }));
    // 反復3 で設置マスの規則を廃止したため、置ける上限はカード種別ごとに決まった
    // 定数になる（9×7=63マス・経路21マス・砦1マスの前提から導く。stage-map.ts 参照）:
    //   守り手（'unit'）  … 63 - 砦1               = 62
    //   魔力炉（'reactor'）… 63 - 経路21             = 42
    //   罠・燠火（'path'）… 経路21 - 砦1             = 20
    // 選ばれる先頭札はデッキのシャッフル順に依存するため、実際に選んだ札の種別に
    // 対応する上限を都度引く（特定の札が先頭に来ることを前提にしない）。
    const EXPECTED_MAX_BY_KIND: Record<'unit' | 'reactor' | 'path', number> = {
      unit: 62,
      reactor: 42,
      path: 20,
    };
    const towerIndex = result.current.state.deck.hand.findIndex(
      (id) => placementKindOf(getCardDefinition(id)) !== 'none'
    );
    expect(towerIndex).toBeGreaterThanOrEqual(0);
    const selectedCard = getCardDefinition(result.current.state.deck.hand[towerIndex]!);
    const kind = placementKindOf(selectedCard);
    expect(kind).not.toBe('none');

    act(() => result.current.selectCard(towerIndex));
    expect(result.current.placeableCells.length).toBeGreaterThan(0);
    expect(result.current.placeableCells.length).toBe(
      EXPECTED_MAX_BY_KIND[kind as 'unit' | 'reactor' | 'path']
    );
  });

  describe('置けないセル（画面の寸法の設計書 §3.5）', () => {
    it('配置の要る札を選ぶと、置けないセルが返り、置けるセルとは重ならない', () => {
      const { result } = renderHook(() => useAshenRampartGame({ cards: swiftCards(), seed: 1 }));
      const index = result.current.state.deck.hand.findIndex((id) => placementKindOf(getCardDefinition(id)) !== 'none');
      act(() => result.current.selectCard(index));
      const open = new Set(result.current.visiblePlaceableCells.map((c) => `${c.x},${c.y}`));
      expect(result.current.blockedCells.length).toBeGreaterThan(0);
      expect(result.current.blockedCells.some((c) => open.has(`${c.x},${c.y}`))).toBe(false);
    });

    it('札を選んでいないときは置けないセルが0個', () => {
      const { result } = renderHook(() => useAshenRampartGame({ cards: swiftCards(), seed: 1 }));
      expect(result.current.blockedCells).toEqual([]);
    });

    it('魔力炉の配置待ちの間は置けるセルを見せない。射程のセルは魔力炉の選択中は配置待ちの前も後も返さない', () => {
      // 手札に魔力炉2枚を直接入れた状態から始める（魔力炉は同名3枚までなので、
      // 12枚の魔力炉のデッキは validateDeck で落ちる。計画の検証 C4）。
      // 城下（castle-town）の台本には射程持ちの敵がいるので、守り手を選べば射程のセルは空にならない。
      // 段階3 で暫定の城下（PLAINS_MAP）から本番の城下（3レーンのマップ）に移した。
      // 射程のセルは守り手を選んでいる間だけ（画面の寸法の設計書 §3.5.1 決まったこと1）
      const castleTown = STAGES.find((stage) => stage.id === 'castle-town')!;
      const initialState = createCombatState(
        { drawPile: ['ballista', 'ballista'], hand: ['reactor', 'reactor', 'ballista'], graveyard: [] },
        castleTown.waves
      );
      const { result } = renderHook(() =>
        useAshenRampartGame({ cards: swiftCards(), seed: 1, map: castleTown.map, initialState })
      );
      const reactorIndex = () => result.current.state.deck.hand.findIndex((id) => id === 'reactor');
      act(() => result.current.selectCard(reactorIndex()));
      expect(result.current.threatenedCells).toEqual([]);
      const first = result.current.visiblePlaceableCells[0];
      expect(first).toBeDefined();
      act(() => result.current.clickCell(first!));
      act(() => {
        jest.advanceTimersByTime(TICK_INTERVAL_MS);
      });
      expect(result.current.state.placeCooldown).toBeGreaterThan(0);
      act(() => result.current.selectCard(reactorIndex()));
      expect(result.current.visiblePlaceableCells).toEqual([]);
      expect(result.current.blockedCells).toHaveLength(castleTown.map.width * castleTown.map.height - 1);
      expect(result.current.threatenedCells).toEqual([]);
      // 空虚にしないため、配置待ちのまま弩砲（守り手）を選ぶと射程のセルが返ることを表明する
      act(() => result.current.selectCard(result.current.state.deck.hand.indexOf('ballista')));
      expect(result.current.state.placeCooldown).toBeGreaterThan(0);
      expect(result.current.threatenedCells.length).toBeGreaterThan(0);
    });

    it('魔力炉の配置待ちの間でも、魔力炉以外（弩砲）を選ぶと置けるセルが見え、網目は設置物のあるセルを除いたものだけ', () => {
      const castleTown = STAGES.find((stage) => stage.id === 'castle-town')!;
      const initialState = createCombatState(
        { drawPile: ['ballista', 'ballista'], hand: ['reactor', 'reactor', 'ballista'], graveyard: [] },
        castleTown.waves
      );
      const { result } = renderHook(() =>
        useAshenRampartGame({ cards: swiftCards(), seed: 1, map: castleTown.map, initialState })
      );
      const indexOf = (id: string) => result.current.state.deck.hand.findIndex((c) => c === id);
      act(() => result.current.selectCard(indexOf('reactor')));
      act(() => result.current.clickCell(result.current.visiblePlaceableCells[0]!));
      act(() => {
        jest.advanceTimersByTime(TICK_INTERVAL_MS);
      });
      expect(result.current.state.placeCooldown).toBeGreaterThan(0);
      act(() => result.current.selectCard(indexOf('ballista')));
      expect(result.current.visiblePlaceableCells.length).toBeGreaterThan(0);
      // 網目は砦だけ（設置物のある魔力炉のセルは、台座が埋まりを示すので網目に含めない）
      expect(result.current.blockedCells).toEqual([fortressCell(castleTown.map)]);
    });
  });

  it('選択せずにセルを押しても何も起きない', () => {
    const { result } = renderHook(() => useAshenRampartGame({ cards: swiftCards(), seed: 1 }));
    act(() => result.current.clickCell({ x: 1, y: 2 }));
    expect(result.current.state.units).toHaveLength(0);
  });

  it('一時停止中は配置できない（戦術的優位を与えない）', () => {
    const { result } = renderHook(() => useAshenRampartGame({ cards: swiftCards(), seed: 1 }));
    act(() => result.current.togglePause());
    // 手札の中身に依存させない: 一時停止中は選択しても置ける場所が無く、
    // セルを押しても設置物が増えないことを検証する
    act(() => result.current.selectCard(0));
    expect(result.current.placeableCells).toEqual([]);
    act(() => result.current.clickCell({ x: 1, y: 2 }));
    expect(result.current.state.units).toHaveLength(0);
    expect(result.current.state.reactors).toHaveLength(0);
    expect(result.current.state.embers).toHaveLength(0);
    expect(result.current.state.traps).toHaveLength(0);
  });

  it('手札が溢れると失った札名が通知される', () => {
    const { result } = renderHook(() => useAshenRampartGame({ cards: swiftCards(), seed: 1 }));
    // 初期手札3枚・上限5枚・一度も出さないので、3回目のドロー（120 tick）で必ず溢れる
    act(() => {
      jest.advanceTimersByTime(TICK_INTERVAL_MS * 120);
    });
    expect(result.current.state.deck.hand).toHaveLength(5);
    expect(result.current.state.deck.graveyard).toHaveLength(1);
    const lost = result.current.state.deck.graveyard[0];
    expect(typeof lost).toBe('string');
    expect(result.current.overflowNotice).toBe(getCardDefinition(lost as string).name);
  });

  describe('lifeLossReason: ライフが減った理由の持続表示（反復5・修正ラウンド1）', () => {
    // state.events は毎 tick 置き換わるため、RunStatusBar が直接描くと発生した
    // 1 tick（100ms）しか見えない（実プレイで読めないという反証で発覚）。
    // useAshenRampartGame が複数 tick 保持することを検証する。
    it('溢れが起きた tick で理由が立つ', () => {
      const { result } = renderHook(() => useAshenRampartGame({ cards: swiftCards(), seed: 1 }));
      // 初期手札3枚・上限5枚・一度も出さないので、3回目のドロー（120 tick）で必ず溢れる
      act(() => {
        jest.advanceTimersByTime(TICK_INTERVAL_MS * 120);
      });
      expect(result.current.lifeLossReason).toBe('手札があふれました');
    });

    it('発生した tick を過ぎても、保持 tick 数のうちは理由が消えない（1 tick しか出ない、の再発防止）', () => {
      const { result } = renderHook(() => useAshenRampartGame({ cards: swiftCards(), seed: 1 }));
      act(() => {
        jest.advanceTimersByTime(TICK_INTERVAL_MS * 120);
      });
      expect(result.current.lifeLossReason).toBe('手札があふれました');
      // 次のドロー（160 tick）より前なので、この間に新たな溢れは起きない
      act(() => {
        jest.advanceTimersByTime(TICK_INTERVAL_MS * 5);
      });
      expect(result.current.lifeLossReason).toBe('手札があふれました');
    });

    it('保持 tick 数を過ぎると理由が消える', () => {
      const { result } = renderHook(() => useAshenRampartGame({ cards: swiftCards(), seed: 1 }));
      act(() => {
        jest.advanceTimersByTime(TICK_INTERVAL_MS * 120);
      });
      expect(result.current.lifeLossReason).toBeDefined();
      // LIFE_LOSS_REASON_TICKS(8) ぶん進める。次のドロー（160 tick）より前なので、
      // 「消えた」ことだけを検証できる（新しい理由による再設定と区別できる）
      act(() => {
        jest.advanceTimersByTime(TICK_INTERVAL_MS * 8);
      });
      expect(result.current.lifeLossReason).toBeUndefined();
    });

    it('restart するとライフが減った理由の表示がクリアされる', () => {
      const { result } = renderHook(() => useAshenRampartGame({ cards: swiftCards(), seed: 1 }));
      act(() => {
        jest.advanceTimersByTime(TICK_INTERVAL_MS * 120);
      });
      expect(result.current.lifeLossReason).toBeDefined();
      act(() => result.current.restart());
      expect(result.current.lifeLossReason).toBeUndefined();
    });
  });

  it('予告が切り替わったときにだけ wave_preview_shown が記録される', () => {
    const log = createMockPlayLog();
    const { result } = renderHook(() =>
      useAshenRampartGame({ cards: swiftCards(), seed: 1, playLog: log })
    );
    const previewsAtMount = log.events.filter((e) => e.kind === 'wave_preview_shown');
    // 実際のウェーブ startTick は COUNTDOWN_TICKS ぶん後ろにずれる（開始カウントダウン、Task 7）。
    // マウント時点（tick 0）ではウェーブ1（雑兵2）もまだ始まっていないため、
    // 「次」の予告はウェーブ1そのものになる。
    expect(previewsAtMount).toHaveLength(1);
    // ウェーブ1は北レーンだけの構成なので「北 雑兵2」（レーン表記込み）
    expect(previewsAtMount[0]).toMatchObject({ tick: 0, content: '北 雑兵2' });

    // ウェーブ1開始 tick（COUNTDOWN_TICKS）に到達するまでは予告が変わらないため追加記録は無い
    act(() => {
      jest.advanceTimersByTime(TICK_INTERVAL_MS * (COUNTDOWN_TICKS - 1));
    });
    expect(log.events.filter((e) => e.kind === 'wave_preview_shown')).toHaveLength(1);

    // tick が COUNTDOWN_TICKS に達すると予告がウェーブ2（北 雑兵2 / 南 俊足2）へ切り替わり、
    // そのときだけ1件追加される
    act(() => {
      jest.advanceTimersByTime(TICK_INTERVAL_MS);
    });
    const previewsAfterSwitch = log.events.filter((e) => e.kind === 'wave_preview_shown');
    expect(previewsAfterSwitch).toHaveLength(2);
    expect(previewsAfterSwitch[1]).toMatchObject({
      tick: COUNTDOWN_TICKS,
      content: '北 雑兵2 / 南 俊足2',
    });
    expect(result.current.state.tick).toBe(COUNTDOWN_TICKS);
  });

  it('ウェーブ境界（COUNTDOWN_TICKS）に到達すると announcement に読み上げが出る', () => {
    const { result } = renderHook(() => useAshenRampartGame({ cards: swiftCards(), seed: 1 }));
    expect(result.current.announcement).toBeUndefined();
    act(() => {
      jest.advanceTimersByTime(TICK_INTERVAL_MS * COUNTDOWN_TICKS);
    });
    expect(result.current.state.tick).toBe(COUNTDOWN_TICKS);
    expect(result.current.announcement).toBe('第1波が始まった');
  });

  it('interactCell: 再点火可能な燠火のあるセルを選択なしでクリックすると reactivated が記録される（クールダウン中は記録されない）', () => {
    const log = createMockPlayLog();
    // 反復3 のプリセット再構成で両プリセットから業火が抜けた。プリセット構成が変わるたびに
    // 「業火を初期手札に含むシード」を探し直すのは較正に引きずられて脆いため、
    // この検証専用の合法デッキ（業火1枚）を直に渡す。
    // 反復6 で12枚デッキに縮めた際、旧シード3 は初期手札に業火を含まなくなったため
    // 反復8 で20枚デッキに戻した際、シード57 に差し替えた（この並びの初期手札は ['ballista','stone-wall','ember-blast']）
    const { result } = renderHook(() =>
      useAshenRampartGame({ cards: emberDeckCards(), seed: 57, playLog: log })
    );
    const emberHandIndex = result.current.state.deck.hand.findIndex((id) => id === 'ember-blast');
    expect(emberHandIndex).toBeGreaterThanOrEqual(0);

    // 業火を選択し、設置可能マスの先頭に置く
    act(() => result.current.selectCard(emberHandIndex));
    const placePos = result.current.placeableCells[0];
    expect(placePos).toBeDefined();
    act(() => result.current.interactCell(placePos!));
    act(() => {
      jest.advanceTimersByTime(TICK_INTERVAL_MS);
    });
    expect(result.current.state.embers).toHaveLength(1);
    const emberPos = result.current.state.embers[0]!.pos;
    expect(result.current.state.embers[0]!.cooldownLeft).toBeGreaterThan(0);

    // クールダウン中に選択なしで同じセルをクリックしても再点火されない
    act(() => result.current.interactCell(emberPos));
    act(() => {
      jest.advanceTimersByTime(TICK_INTERVAL_MS);
    });
    expect(log.events.filter((e) => e.kind === 'reactivated')).toHaveLength(0);

    // クールダウンが明けるまで進める（業火の再点火間隔は300 tick）
    act(() => {
      jest.advanceTimersByTime(TICK_INTERVAL_MS * 300);
    });
    expect(result.current.state.embers[0]!.cooldownLeft).toBe(0);

    // 選択なしでクリックすると今度は再点火され、reactivated が記録される
    act(() => result.current.interactCell(emberPos));
    act(() => {
      jest.advanceTimersByTime(TICK_INTERVAL_MS);
    });
    expect(log.events.filter((e) => e.kind === 'reactivated')).toHaveLength(1);
    expect(result.current.state.embers[0]!.cooldownLeft).toBeGreaterThan(0);
  });

  describe('反復4: 能力表示（射程リングと能力チップ）', () => {
    /**
     * emberDeckCards・シード57 の初期手札は ['ballista','stone-wall','ember-blast']
     * になる（上のテストと同じ組み合わせ）。守り手を1つ置ければよいだけなので、
     * 初期手札に確実に含まれる 'ballista' を使う。
     *
     * 反復6 で12枚デッキに縮めた際、旧シード3 では初期手札に 'ballista' も
     * 'ember-blast' も含まれなくなったため、両方を含むシード59 に差し替え、反復8 の20枚化でさらにシード57 へ差し替えた。
     * 座標 (1,1) は経路外・砦(8,3)でもないため、守り手カードなら
     * 常に置ける（domain/combat/placement.ts の canPlaceAt を確認済み）。
     */
    const placeTowerAt1_1 = (log: PlayLogPort & { events: PlayLogEventBody[] }) => {
      const { result } = renderHook(() =>
        useAshenRampartGame({ cards: emberDeckCards(), seed: 57, playLog: log })
      );
      const towerHandIndex = result.current.state.deck.hand.findIndex((id) => id === 'ballista');
      expect(towerHandIndex).toBeGreaterThanOrEqual(0);
      act(() => result.current.selectCard(towerHandIndex));
      act(() => result.current.interactCell({ x: 1, y: 1 }));
      act(() => {
        jest.advanceTimersByTime(TICK_INTERVAL_MS);
      });
      expect(
        result.current.state.units.some(
          (u) => u.pos.x === 1 && u.pos.y === 1 && u.cardId === 'ballista'
        )
      ).toBe(true);
      return result;
    };

    /**
     * 修正ラウンド1（レビュー Important 対応）: use-ashen-rampart-game.ts の
     * inspectedPlate が buildPlates に map を渡さなくなる回帰を検出するテスト。
     *
     * 弓兵（コスト1・素のダメージ4）に篝火（コスト2・隣接する守り手の攻撃力を
     * +25%）を隣接させ、弓兵の能力表示を開いて実効ダメージが 5
     * （= round(4 × 1.25)）になることを検査する。map を外すと towerEffectiveOf
     * が呼ばれず effective が undefined になるため、この値は取れない。
     *
     * auraDeckCards・シード9 の初期手札は ['reactor','arrow-tower','beacon']
     * になる（3種を1枚ずつ含む唯一の組み合わせを探索して採用）。初期マナは2
     * だが弓兵(1)+篝火(2)の合計は3必要なので、魔力炉を先に置いて最初のマナ
     * （60 tick 目）を待ってから篝火を置く。
     */
    it('弓兵に篝火が隣接すると、能力表示の実効ダメージが素の値より上がる（修正ラウンド1）', () => {
      const log = createMockPlayLog();
      const { result } = renderHook(() =>
        useAshenRampartGame({ cards: auraDeckCards(), seed: 9, playLog: log })
      );

      const reactorIndex = result.current.state.deck.hand.findIndex((id) => id === 'reactor');
      expect(reactorIndex).toBeGreaterThanOrEqual(0);
      act(() => result.current.selectCard(reactorIndex));
      act(() => result.current.interactCell({ x: 3, y: 1 }));
      act(() => {
        jest.advanceTimersByTime(TICK_INTERVAL_MS);
      });

      const arrowIndex = result.current.state.deck.hand.findIndex((id) => id === 'arrow-tower');
      expect(arrowIndex).toBeGreaterThanOrEqual(0);
      act(() => result.current.selectCard(arrowIndex));
      act(() => result.current.interactCell({ x: 1, y: 1 }));
      act(() => {
        jest.advanceTimersByTime(TICK_INTERVAL_MS);
      });

      // 魔力炉が最初のマナを生むのは配置から60 tick後。ここまでに2 tick
      // （魔力炉と弓兵の配置）を使ったので、残り58 tick を進める。
      act(() => {
        jest.advanceTimersByTime(TICK_INTERVAL_MS * 58);
      });

      const beaconIndex = result.current.state.deck.hand.findIndex((id) => id === 'beacon');
      expect(beaconIndex).toBeGreaterThanOrEqual(0);
      act(() => result.current.selectCard(beaconIndex));
      act(() => result.current.interactCell({ x: 2, y: 1 }));
      act(() => {
        jest.advanceTimersByTime(TICK_INTERVAL_MS);
      });
      expect(
        result.current.state.units.some(
          (u) => u.pos.x === 2 && u.pos.y === 1 && u.cardId === 'beacon'
        )
      ).toBe(true);

      act(() => result.current.interactCell({ x: 1, y: 1 }));

      expect(result.current.inspectedPlate?.effective?.damage).toBe(5);
    });

    it('一時停止中はセルをクリックしても能力表示は開かない（優先順位1: 無反応）', () => {
      const log = createMockPlayLog();
      const result = placeTowerAt1_1(log);
      act(() => result.current.togglePause());

      act(() => result.current.interactCell({ x: 1, y: 1 }));
      expect(result.current.inspectedPlate).toBeUndefined();
    });

    it('カード選択中でも、設置物のあるセルをタップすると能力表示が開き、選択は保たれる（反復7 段階2・§4.3 #4）', () => {
      const log = createMockPlayLog();
      const result = placeTowerAt1_1(log);
      const secondTowerIndex = result.current.state.deck.hand.findIndex((id) => id === 'stone-wall');
      expect(secondTowerIndex).toBeGreaterThanOrEqual(0);

      act(() => result.current.selectCard(secondTowerIndex));
      act(() => result.current.interactCell({ x: 1, y: 1 }));

      expect(result.current.inspectedPlate?.cardId).toBe('ballista');
      expect(result.current.selectedIndex).toBe(secondTowerIndex);
      act(() => {
        jest.advanceTimersByTime(TICK_INTERVAL_MS);
      });
      // 占有セルへの配置は元々成立しない（canPlaceAt）。ここでは配置自体が試みられない
      expect(result.current.state.events.some((e) => e.kind === 'rejected')).toBe(false);
      expect(result.current.state.units).toHaveLength(1);
      const opened = log.events.filter((e) => e.kind === 'inspect_opened');
      expect(opened).toHaveLength(1);
      expect(opened[0]).toMatchObject({ cardId: 'ballista', duringCardSelection: true });
    });

    it('カード選択中でも、空きセルのタップは従来どおり配置になる', () => {
      const log = createMockPlayLog();
      const result = placeTowerAt1_1(log);
      const wallIndex = result.current.state.deck.hand.findIndex((id) => id === 'stone-wall');
      const pathCell = { x: 3, y: 2 };

      act(() => result.current.selectCard(wallIndex));
      act(() => result.current.interactCell(pathCell));
      act(() => {
        jest.advanceTimersByTime(TICK_INTERVAL_MS);
      });

      expect(result.current.selectedIndex).toBeNull();
      expect(log.events.filter((e) => e.kind === 'inspect_opened')).toHaveLength(0);
      expect(result.current.state.events.some((e) => e.kind === 'played' || e.kind === 'rejected')).toBe(true);
    });

    it('選択なしで開いた能力表示は duringCardSelection: false で記録される', () => {
      const log = createMockPlayLog();
      const result = placeTowerAt1_1(log);

      act(() => result.current.interactCell({ x: 1, y: 1 }));

      expect(log.events.filter((e) => e.kind === 'inspect_opened')[0]).toMatchObject({
        duringCardSelection: false,
      });
    });

    it('カード選択中に再点火可能な燠火をタップしても再点火せず、能力表示が開く', () => {
      const log = createMockPlayLog();
      const { result } = renderHook(() =>
        useAshenRampartGame({ cards: emberDeckCards(), seed: 57, playLog: log })
      );
      const emberHandIndex = result.current.state.deck.hand.findIndex((id) => id === 'ember-blast');
      act(() => result.current.selectCard(emberHandIndex));
      const placePos = result.current.placeableCells[0];
      act(() => result.current.interactCell(placePos!));
      act(() => {
        jest.advanceTimersByTime(TICK_INTERVAL_MS * 301);
      });
      const emberPos = result.current.state.embers[0]!.pos;
      expect(result.current.state.embers[0]!.cooldownLeft).toBe(0);
      const wallIndex = result.current.state.deck.hand.findIndex((id) => id === 'stone-wall');
      expect(wallIndex).toBeGreaterThanOrEqual(0);

      act(() => result.current.selectCard(wallIndex));
      act(() => result.current.interactCell(emberPos));
      act(() => {
        jest.advanceTimersByTime(TICK_INTERVAL_MS);
      });

      expect(log.events.filter((e) => e.kind === 'reactivated')).toHaveLength(0);
      expect(result.current.inspectedPlate?.cardId).toBe('ember-blast');
      expect(result.current.selectedIndex).toBe(wallIndex);
    });

    it('再点火可能な燠火は能力表示より再点火が優先される。クールダウン中は能力表示が開く（優先順位3・4）', () => {
      const log = createMockPlayLog();
      const { result } = renderHook(() =>
        useAshenRampartGame({ cards: emberDeckCards(), seed: 57, playLog: log })
      );
      const emberHandIndex = result.current.state.deck.hand.findIndex((id) => id === 'ember-blast');
      expect(emberHandIndex).toBeGreaterThanOrEqual(0);

      // 業火を選択し、設置可能マスの先頭に置く（224行目のテストの前半部分と同じ手順）。
      // 置いた直後はまだ発動済みなのでクールダウン中になる（cooldownLeft > 0）
      act(() => result.current.selectCard(emberHandIndex));
      const placePos = result.current.placeableCells[0];
      expect(placePos).toBeDefined();
      act(() => result.current.interactCell(placePos!));
      act(() => {
        jest.advanceTimersByTime(TICK_INTERVAL_MS);
      });
      const emberPos = result.current.state.embers[0]!.pos;
      expect(result.current.state.embers[0]!.cooldownLeft).toBeGreaterThan(0);

      // クールダウン中（再点火できない）は他の設置物と同じく能力表示を開ける
      act(() => result.current.interactCell(emberPos));
      expect(result.current.inspectedPlate?.cardId).toBe('ember-blast');

      // クールダウンが明けるまで進める（業火の再点火間隔は300 tick）
      act(() => {
        jest.advanceTimersByTime(TICK_INTERVAL_MS * 300);
      });
      expect(result.current.state.embers[0]!.cooldownLeft).toBe(0);

      // cooldownLeft === 0（再点火可能）になると、能力表示が開いたままでも
      // 再点火が優先して動く（reactivated が記録される。優先順位3 が4より先）
      act(() => result.current.interactCell(emberPos));
      act(() => {
        jest.advanceTimersByTime(TICK_INTERVAL_MS);
      });
      expect(log.events.filter((e) => e.kind === 'reactivated')).toHaveLength(1);
      expect(result.current.state.embers[0]!.cooldownLeft).toBeGreaterThan(0);
    });

    it('選択なしで設置物のあるセルをクリックすると能力表示が開き、再クリックで閉じる（優先順位4）', () => {
      const log = createMockPlayLog();
      const result = placeTowerAt1_1(log);

      act(() => result.current.interactCell({ x: 1, y: 1 }));
      expect(result.current.inspectedPlate?.cardId).toBe('ballista');

      act(() => result.current.interactCell({ x: 1, y: 1 }));
      expect(result.current.inspectedPlate).toBeUndefined();
    });

    it('能力表示を開くと inspect_opened が記録される（開いたときだけで、閉じたときは記録しない）', () => {
      const log = createMockPlayLog();
      const result = placeTowerAt1_1(log);

      act(() => result.current.interactCell({ x: 1, y: 1 })); // 開く
      act(() => result.current.interactCell({ x: 1, y: 1 })); // 閉じる

      expect(log.events.filter((e) => e.kind === 'inspect_opened')).toHaveLength(1);
    });

    it('空マスをクリックすると能力表示は開かず、開いていれば閉じる（優先順位5）', () => {
      const log = createMockPlayLog();
      const result = placeTowerAt1_1(log);

      act(() => result.current.interactCell({ x: 1, y: 1 })); // 開く
      expect(result.current.inspectedPlate).toBeDefined();

      act(() => result.current.interactCell({ x: 2, y: 2 })); // 何もない空マス
      expect(result.current.inspectedPlate).toBeUndefined();
    });

    it('カードを選ぶと能力表示は閉じる（前のチップが残ると誤読するため）', () => {
      const log = createMockPlayLog();
      const result = placeTowerAt1_1(log);

      act(() => result.current.interactCell({ x: 1, y: 1 }));
      expect(result.current.inspectedPlate).toBeDefined();

      act(() => result.current.selectCard(0));
      expect(result.current.inspectedPlate).toBeUndefined();
    });

    it('一時停止をトグルすると能力表示は閉じる', () => {
      const log = createMockPlayLog();
      const result = placeTowerAt1_1(log);

      act(() => result.current.interactCell({ x: 1, y: 1 }));
      expect(result.current.inspectedPlate).toBeDefined();

      act(() => result.current.togglePause());
      expect(result.current.inspectedPlate).toBeUndefined();
    });

    it('restart すると能力表示は閉じる', () => {
      const log = createMockPlayLog();
      const result = placeTowerAt1_1(log);

      act(() => result.current.interactCell({ x: 1, y: 1 }));
      expect(result.current.inspectedPlate).toBeDefined();

      act(() => result.current.restart());
      expect(result.current.inspectedPlate).toBeUndefined();
    });

    describe('敵の能力表示（反復7 段階2・§4.3 #4・判定項目9(b)）', () => {
      type GameResult = { current: ReturnType<typeof useAshenRampartGame> };

      /** 最初に生きている敵が出るまで進め、その種類とマーカーの中心が入っているセルを返す */
      const firstAliveEnemyCell = (result: GameResult): { enemyId: string; cell: CellPos } => {
        const MAX_WAIT_TICKS = 300;
        for (let i = 0; i < MAX_WAIT_TICKS; i += 1) {
          const enemy = result.current.state.enemies.find((e) => e.alive);
          if (enemy) {
            const at = enemyPosition(result.current.map, enemy);
            return { enemyId: enemy.enemyId, cell: { x: Math.round(at.x), y: Math.round(at.y) } };
          }
          act(() => {
            jest.advanceTimersByTime(TICK_INTERVAL_MS);
          });
        }
        throw new Error(`前提が壊れています: ${MAX_WAIT_TICKS} tick 以内に敵が出ません`);
      };

      const placeableIndexOf = (result: GameResult): number =>
        result.current.state.deck.hand.findIndex(
          (id) => placementKindOf(getCardDefinition(id)) !== 'none'
        );

      const enemyInspections = (log: { events: PlayLogEventBody[] }) =>
        log.events.filter((e) => e.kind === 'enemy_inspected');

      it('札を選ばずに敵のいるセルをタップすると、その種類の能力表示が開き、source: cell で1件記録する', () => {
        const log = createMockPlayLog();
        const result = placeTowerAt1_1(log);
        const { enemyId, cell } = firstAliveEnemyCell(result);

        act(() => result.current.interactCell(cell));

        expect(result.current.inspectedEnemyId).toBe(enemyId);
        expect(result.current.inspectedPlate).toBeUndefined();
        expect(enemyInspections(log)).toEqual([
          {
            kind: 'enemy_inspected',
            runId: expect.any(String),
            enemyId,
            source: 'cell',
            duringCardSelection: false,
            tick: result.current.state.tick,
          },
        ]);
      });

      it('同じ敵のセルをもう一度タップすると閉じ、閉じたことは記録しない', () => {
        const log = createMockPlayLog();
        const result = placeTowerAt1_1(log);
        const { cell } = firstAliveEnemyCell(result);

        act(() => result.current.interactCell(cell));
        act(() => result.current.interactCell(cell));

        expect(result.current.inspectedEnemyId).toBeUndefined();
        expect(enemyInspections(log)).toHaveLength(1);
      });

      it('札を選んでいるときに敵のいるセルをタップすると配置に回り、敵の能力表示は開かない', () => {
        const log = createMockPlayLog();
        const result = placeTowerAt1_1(log);
        const { cell } = firstAliveEnemyCell(result);
        const index = placeableIndexOf(result);
        expect(index).toBeGreaterThanOrEqual(0);

        act(() => result.current.selectCard(index));
        act(() => result.current.interactCell(cell));

        // clickCell が選択を解く＝配置に回った（経路に壁を置く操作を奪わない）
        expect(result.current.selectedIndex).toBeNull();
        expect(result.current.inspectedEnemyId).toBeUndefined();
        expect(enemyInspections(log)).toHaveLength(0);
      });

      it('凡例から開くと source: legend で記録し、札の選択は保たれる（選択中なら duringCardSelection: true）', () => {
        const log = createMockPlayLog();
        const result = placeTowerAt1_1(log);
        const index = placeableIndexOf(result);
        expect(index).toBeGreaterThanOrEqual(0);

        act(() => result.current.selectCard(index));
        act(() => result.current.inspectEnemy('warden'));

        expect(result.current.inspectedEnemyId).toBe('warden');
        expect(result.current.selectedIndex).toBe(index);
        expect(enemyInspections(log)).toEqual([
          expect.objectContaining({ enemyId: 'warden', source: 'legend', duringCardSelection: true }),
        ]);

        act(() => result.current.inspectEnemy('warden'));

        expect(result.current.inspectedEnemyId).toBeUndefined();
        expect(enemyInspections(log)).toHaveLength(1);
      });

      it('敵と設置物の能力表示は排他で、開くたびにそれぞれの種類を1件ずつ記録する', () => {
        const log = createMockPlayLog();
        const result = placeTowerAt1_1(log);

        act(() => result.current.inspectEnemy('mender'));
        act(() => result.current.interactCell({ x: 1, y: 1 }));

        expect(result.current.inspectedPlate?.cardId).toBe('ballista');
        expect(result.current.inspectedEnemyId).toBeUndefined();

        act(() => result.current.inspectEnemy('mender'));

        expect(result.current.inspectedEnemyId).toBe('mender');
        expect(result.current.inspectedPlate).toBeUndefined();
        expect(enemyInspections(log)).toHaveLength(2);
        expect(log.events.filter((e) => e.kind === 'inspect_opened')).toHaveLength(1);
      });

      it('一時停止中は凡例からも開かず、一時停止すると開いていた敵の能力表示は閉じる', () => {
        const log = createMockPlayLog();
        const result = placeTowerAt1_1(log);

        act(() => result.current.inspectEnemy('warden'));
        act(() => result.current.togglePause());

        expect(result.current.inspectedEnemyId).toBeUndefined();

        act(() => result.current.inspectEnemy('mender'));

        expect(result.current.inspectedEnemyId).toBeUndefined();
        expect(enemyInspections(log)).toHaveLength(1);
      });

      it('凡例で開いた敵の能力表示は、札を選んでいない何も無いセルをタップすると閉じる', () => {
        const log = createMockPlayLog();
        const result = placeTowerAt1_1(log);

        act(() => result.current.inspectEnemy('warden'));
        expect(result.current.inspectedEnemyId).toBe('warden');

        act(() => result.current.interactCell({ x: 2, y: 2 })); // 何もない空マス
        expect(result.current.inspectedEnemyId).toBeUndefined();
      });
    });

  });

  it('restart で新しいランが始まる', () => {
    const log = createMockPlayLog();
    const { result } = renderHook(() =>
      useAshenRampartGame({ cards: swiftCards(), seed: 1, playLog: log })
    );
    act(() => {
      jest.advanceTimersByTime(TICK_INTERVAL_MS * 20);
    });
    act(() => result.current.restart());
    expect(result.current.state.tick).toBe(0);
    expect(log.events.filter((e) => e.kind === 'run_started')).toHaveLength(2);
  });

  it('restart にシードを渡すと run_started に正しく反映される（指摘6: 別シードでの再現手順をUIから実行可能にする）', () => {
    const log = createMockPlayLog();
    const { result } = renderHook(() =>
      useAshenRampartGame({ cards: swiftCards(), seed: 1, playLog: log })
    );
    act(() => result.current.restart(42));
    expect(result.current.runSeed).toBe(42);
    const started = log.events.filter((e) => e.kind === 'run_started');
    expect(started).toHaveLength(2);
    expect(started[1]).toMatchObject({ seed: 42 });
  });

  it('restart を引数なしで呼ぶと毎回新しいシードになる（固定しない）', () => {
    const log = createMockPlayLog();
    const { result } = renderHook(() =>
      useAshenRampartGame({ cards: swiftCards(), seed: 1, playLog: log })
    );
    act(() => result.current.restart());
    const firstRestartSeed = result.current.runSeed;
    act(() => result.current.restart());
    const secondRestartSeed = result.current.runSeed;
    expect(firstRestartSeed).not.toBe(secondRestartSeed);
  });

  describe('discardCard: 選択中の札との位置関係による selectedIndex 補正', () => {
    /**
     * 手札は配列で、捨てると後続の札が前へ詰まる。この3テストは
     * 「選択中より前」「選択中そのもの」「選択中より後ろ」の3ケースすべてを
     * 検証する。1つでも欠けると、詰めの向きが逆でも気づけない。
     *
     * seed:10・swift プリセットは、初期手札3枚＋1回目のドロー（40 tick）で
     * 必ず ['spike-trap', 'ballista', 'reactor', 'arrow-tower'] になる。
     * 4枚とも設置系カードなので selectCard で選択状態を作れる。
     *
     * **4枚がすべて異なる札であることが要点。** 反復2 で魔力炉が8枚になった結果、
     * seed:1 では手札が ['reactor','reactor','spike-trap','spike-trap'] となり、
     * 「捨てた後も選択カードIDが変わらない」という主張が、インデックス追従が
     * 壊れていても通ってしまう空虚なテストになっていた（レビュー指摘4）。
     * 同名札が並ばないシードを選び、手札配列そのものを比較して検証する。
     */
    const handToFourCards = () => {
      const cards = swiftCards();
      const rendered = renderHook(() => useAshenRampartGame({ cards, seed: 10 }));
      act(() => {
        jest.advanceTimersByTime(TICK_INTERVAL_MS * 40);
      });
      const hand = rendered.result.current.state.deck.hand;
      expect(hand).toHaveLength(4);
      // 前提の明示: 同名札が並ぶと以下の検証が空虚になる
      expect(new Set(hand).size).toBe(4);
      return rendered;
    };

    it('選択中より前の札を捨てると selectedIndex が1つ減り、選択カードIDは変わらない', () => {
      const { result } = handToFourCards();
      const handBefore = [...result.current.state.deck.hand];
      const index = 1;
      const selectedCardId = handBefore[index];

      act(() => result.current.selectCard(index));
      expect(result.current.selectedIndex).toBe(index);

      act(() => result.current.discardCard(0));
      act(() => {
        jest.advanceTimersByTime(TICK_INTERVAL_MS);
      });

      // 手札配列ごと比較する（捨てた1枚だけが消えていること）
      expect(result.current.state.deck.hand).toEqual(handBefore.slice(1));
      expect(result.current.selectedIndex).toBe(index - 1);
      expect(result.current.state.deck.hand[result.current.selectedIndex as number]).toBe(
        selectedCardId
      );
    });

    it('選択中の札そのものを捨てると selectedIndex が null になる', () => {
      const { result } = handToFourCards();
      const index = 1;
      act(() => result.current.selectCard(index));
      expect(result.current.selectedIndex).toBe(index);

      act(() => result.current.discardCard(index));
      act(() => {
        jest.advanceTimersByTime(TICK_INTERVAL_MS);
      });

      expect(result.current.selectedIndex).toBeNull();
    });

    it('選択中より後ろの札を捨てても selectedIndex は変わらず、選択カードIDも変わらない', () => {
      const { result } = handToFourCards();
      const handBefore = [...result.current.state.deck.hand];
      const index = 1;
      const selectedCardId = handBefore[index];

      act(() => result.current.selectCard(index));
      expect(result.current.selectedIndex).toBe(index);

      act(() => result.current.discardCard(index + 1));
      act(() => {
        jest.advanceTimersByTime(TICK_INTERVAL_MS);
      });

      // 手札配列ごと比較する（捨てた1枚だけが消えていること）
      expect(result.current.state.deck.hand).toEqual([
        ...handBefore.slice(0, index + 1),
        ...handBefore.slice(index + 2),
      ]);
      expect(result.current.selectedIndex).toBe(index);
      expect(result.current.state.deck.hand[result.current.selectedIndex as number]).toBe(
        selectedCardId
      );
    });
  });

  describe('反復1: デッキ・シード・徴発', () => {
    it('渡したデッキでランが始まり、ログにデッキ構成が残る', () => {
      const log = createMockPlayLog();
      const cards = swiftCards();
      renderHook(() => useAshenRampartGame({ cards, seed: 5, playLog: log }));
      const started = log.events.filter(
        (e): e is Extract<PlayLogEventBody, { kind: 'run_started' }> => e.kind === 'run_started'
      );
      expect(started).toHaveLength(1);
      expect(started[0]?.seed).toBe(5);
      expect(started[0]?.deckCards).toHaveLength(cards.length);
    });

    it('シードを明示すると2ランで同じ山札になる（再現性）', () => {
      const cards = swiftCards();
      const a = renderHook(() => useAshenRampartGame({ cards, seed: 99 }));
      const b = renderHook(() => useAshenRampartGame({ cards, seed: 99 }));
      expect(a.result.current.runSeed).toBe(99);
      expect(b.result.current.runSeed).toBe(99);
      expect(a.result.current.state.deck.drawPile).toEqual(b.result.current.state.deck.drawPile);
    });

    it('シードを省略すると2ランで異なるシードになる（毎ラン可変）', () => {
      const cards = swiftCards();
      const a = renderHook(() => useAshenRampartGame({ cards }));
      const b = renderHook(() => useAshenRampartGame({ cards }));
      // createSeed はカウンタを混ぜるため同一ミリ秒でも衝突しない
      expect(a.result.current.runSeed).not.toBe(b.result.current.runSeed);
      expect(a.result.current.runSeed).toBeGreaterThan(0);
    });

    // 反復6 で徴発（levy）を構築・獲得の両プールから retired にした（card-pool.ts）。
    // それに伴い validateDeck が入手経路も検査するようになったため（deck-builder.ts）、
    // 徴発を含むデッキは startRunWithDeck（このフックの唯一の入口）に渡した瞬間に
    // 弾かれる。「徴発を出すと候補が出て、選ぶと手札に入る」という旧テストは
    // もはや到達できないシナリオを検査していたため、契約が変わったことを検査する
    // テストへ置き換える。徴発の発動そのもの（山札の上3枚を見て1枚選ぶ）は
    // domain/combat/step-tick-levy.test.ts が CombatState を直接組み立てて
    // 検証しており、こちらは影響を受けない。
    it('徴発を含むデッキは構築規則違反としてランを開始できない（反復6・設計書 §4.6）', () => {
      const cards = [
        'levy',
        ...Array.from({ length: 3 }, () => 'reactor'),
        ...Array.from({ length: 3 }, () => 'arrow-tower'),
        ...Array.from({ length: 3 }, () => 'ballista'),
        ...Array.from({ length: 2 }, () => 'cannon-tower'),
      ];
      expect(() => renderHook(() => useAshenRampartGame({ cards, seed: 7 }))).toThrow(
        '徴発は現在デッキに入れられません'
      );
    });
  });

  describe('反復4: run_tally と card_discarded_manual', () => {
    /**
     * 何も配置せずに tick を進め、決着まで到達させる。
     * swift・seed1・無配置は約700 tick で決着する（AshenRampartGame.test.tsx の
     * advanceUntilRunEnds のコメントを参照）ため、十分な余裕を持たせた上限で進める。
     */
    const MAX_ADVANCE_TICKS = 1200;
    const ADVANCE_STEP_TICKS = 50;

    const advanceUntilOutcome = (
      result: { current: ReturnType<typeof useAshenRampartGame> }
    ): void => {
      for (let advanced = 0; advanced < MAX_ADVANCE_TICKS; advanced += ADVANCE_STEP_TICKS) {
        if (result.current.state.outcome !== 'playing') return;
        act(() => {
          jest.advanceTimersByTime(TICK_INTERVAL_MS * ADVANCE_STEP_TICKS);
        });
      }
      if (result.current.state.outcome === 'playing') {
        throw new Error(
          `ランが ${MAX_ADVANCE_TICKS} tick 進めても決着しませんでした（ラン長の較正を確認すること）`
        );
      }
    };

    /** 盤面の全マス。「置けない場所」を選ぶために使う */
    const allCells = (): CellPos[] => {
      const cells: CellPos[] = [];
      for (let y = 0; y < PLAINS_MAP.height; y++) {
        for (let x = 0; x < PLAINS_MAP.width; x++) cells.push({ x, y });
      }
      return cells;
    };

    /**
     * 「置けない場所」を1回叩いて rejected(target) を出す
     *
     * 決着した tick にも判定対象の出来事を載せるための仕掛け。拒否は
     * イベントを1件積むだけで盤面を変えないため、ランの長さは変わらない。
     */
    const tapUnplaceableCell = (
      result: { current: ReturnType<typeof useAshenRampartGame> }
    ): void => {
      const handIndex = result.current.state.deck.hand.findIndex((id) => {
        const card = getCardDefinition(id);
        // 魔力炉は設置間隔で cooldown 拒否になるため除く（欲しいのは target 拒否）
        return (
          placementKindOf(card) !== 'none' &&
          card.type !== 'reactor' &&
          card.cost <= result.current.state.mana
        );
      });
      if (handIndex < 0) {
        throw new Error('置ける札が手札に無く、拒否を発生させられませんでした（較正を確認すること）');
      }
      act(() => result.current.selectCard(handIndex));
      const placeable = result.current.placeableCells;
      const target = allCells().find(
        (cell) => !placeable.some((p) => p.x === cell.x && p.y === cell.y)
      );
      if (!target) throw new Error('置けないマスが1つもありませんでした（較正を確認すること）');
      act(() => result.current.clickCell(target));
    };

    it('決着すると run_tally が1件だけ記録される（talliedRunIdRef ガードの実効性）', () => {
      // run_tally effect の依存配列は [state.outcome, runId, cards]。決着後も
      // 親からの再レンダーで cards の参照が変われば再実行されうる（次のテストで
      // その経路を明示的に踏む）。ここでは通常の決着で2件書かれないことを見る。
      const log = createMockPlayLog();
      const { result } = renderHook(() =>
        useAshenRampartGame({ cards: swiftCards(), seed: 1, playLog: log })
      );
      advanceUntilOutcome(result);
      const tallies = log.events.filter((e) => e.kind === 'run_tally');
      expect(tallies).toHaveLength(1);
      expect(tallies[0]).toMatchObject({ iteration: 8 });
    });

    it('決着後に外部からの再レンダーで run_tally effect が再実行されても2件目は記録されない', () => {
      // 上のテストは「決着で1件だけ書かれる」ことしか見ない。ガードそのものは
      // effect が2回走らないと検証できないため、ここでは明示的に二重発火させる。
      // run_tally effect の依存配列 [state.outcome, runId, cards] のうち
      // cards の参照が変わるため、React は Object.is 比較の結果 effect を
      // 実際に再実行する（内容が同じでも別配列なら再実行対象になる）。
      // runId と outcome は変わらないため、talliedRunIdRef が効いていれば
      // 2件目は記録されないはずである。
      const log = createMockPlayLog();
      const initialCards = swiftCards();
      const { result, rerender } = renderHook(
        (props: { cards: string[] }) =>
          useAshenRampartGame({ cards: props.cards, seed: 1, playLog: log }),
        { initialProps: { cards: initialCards } }
      );
      advanceUntilOutcome(result);
      expect(log.events.filter((e) => e.kind === 'run_tally')).toHaveLength(1);

      // 内容は同じだが参照は別の配列を渡し、effect の依存配列を変化させる
      rerender({ cards: [...initialCards] });

      expect(log.events.filter((e) => e.kind === 'run_tally')).toHaveLength(1);
    });

    /**
     * jest.advanceTimersByTime に大きな値を渡すと、複数 tick 分の setState が
     * 1つの React コミットへまとめられ、間の tick で起きた events（overflow・
     * played 等）が一度も描画されずに失われる（tallyRef の更新は「判定用の
     * 集計を累積する」effect 経由なので、コミットされない tick には触れない）。
     * 実ブラウザでは setInterval の発火が毎回別タスクになるため起きないが、
     * テストで overflowCount 等を確実に非ゼロへ育てるには 1 tick ずつ進める
     * 必要がある（advanceUntilOutcome の 50 tick ジャンプはこの理由により、
     * 決着の有無だけを見るテストにしか使えない）。
     */
    const advanceOneTick = (): void => {
      act(() => {
        jest.advanceTimersByTime(TICK_INTERVAL_MS);
      });
    };

    it('run_tally の数値が集計（run-summary）と一致する', () => {
      // 判定者は画面の集計と、貼り付けた JSON の両方を見る。両者が食い違うと
      // 同じランに対して2つの数値が存在することになり、判定が成立しない。
      // このテストは「1 tick ずれ」の再発防止が目的なので、突き合わせる項目は
      // すべて非ゼロに育ててから比較する（0 と 0 の一致は何も守らない）。
      const log = createMockPlayLog();
      const cards = swiftCards();
      const { result } = renderHook(() =>
        useAshenRampartGame({ cards, seed: 1, playLog: log })
      );
      advanceOneTick();

      // 判定項目6: 開始直後に魔力炉を1枚置く（lastPlayTick を非ゼロにする）。
      // 魔力炉はコスト0・経路外専用で、前線の守り手ではないため敵の経路取りや
      // 決着タイミングに影響しない（run-summary.ts の applyPlayedEvent も
      // placementKind === 'unit' のときしか placedOnPath/placedOffPath を
      // 増やさないため、ブロッカー集計にも影響しない）。
      const reactorIndex = result.current.state.deck.hand.findIndex(
        (id) => getCardDefinition(id).type === 'reactor'
      );
      expect(reactorIndex).toBeGreaterThanOrEqual(0);
      act(() => result.current.selectCard(reactorIndex));
      const reactorAt = result.current.placeableCells[0];
      expect(reactorAt).toBeDefined();
      act(() => result.current.clickCell(reactorAt!));
      advanceOneTick();

      // 決着するまで、毎 tick「置けない場所」を叩き続ける。決着がいつかを
      // 事前に知らなくても、拒否は毎 tick 積むため決着 tick にも必ず載る。
      // 手札上限で手札が埋まって draw に失敗すると tapUnplaceableCell が
      // 選べる札を見つけられずに例外を投げるため、そのときはこの tick の
      // 拒否だけを諦めて進める（rejectedTarget が画面より少なくなることはない。
      // 画面側の view も同じ tallyRef から計算するため、突き合わせは崩れない）。
      const MAX_TICKS = 1500;
      for (let i = 0; i < MAX_TICKS && result.current.state.outcome === 'playing'; i++) {
        try {
          tapUnplaceableCell(result);
        } catch {
          // 置ける札が無い tick はスキップする（上のコメント参照）
        }
        advanceOneTick();
      }
      expect(result.current.state.outcome).not.toBe('playing');

      const view = result.current.summary;
      // 各項目が「非ゼロで」画面とログで一致することを先に確かめる
      // （0 同士の一致では 1 tick ずれの再発を検知できない）
      expect(view.rejectionDetail.find((d) => d.label === '置けない場所')?.count).toBeGreaterThan(0);
      expect(view.overflowCount).toBeGreaterThan(0);
      expect(view.lifeLostToOverflow).toBeGreaterThan(0);
      expect(view.lastPlayTick).toBeGreaterThan(0);

      const tally = log.events.find((e) => e.kind === 'run_tally');
      expect(tally).toMatchObject({
        unusedCardIds: view.unusedCardIds,
        rejectedTarget: view.rejectionDetail.find((d) => d.label === '置けない場所')?.count,
        laneAllocation: view.laneAllocation,
        placedOnPath: view.placedOnPath,
        placedOffPath: view.placedOffPath,
        unitsLost: view.unitsLost,
        ravenDefeatAverage: view.ravenDefeatAverage,
        ravenDefeatCount: view.ravenDefeatCount,
        costHistogram: view.costHistogram,
        overflowCount: view.overflowCount,
        lifeLostToOverflow: view.lifeLostToOverflow,
        lifeLostToLeak: view.lifeLostToLeak,
        lastPlayTick: view.lastPlayTick,
        // drawPileExhaustedTick はここでは意図的に対象から外している。
        // 非ゼロへ育てるには山札（drawPile）を使い切る必要があるが、
        // `startRunWithDeck` は `validateDeck` でデッキがちょうど DECK_SIZE 枚である
        // ことを強制する（実際に5枚のデッキで試したところ
        // 「デッキが構築規則を満たしていません」で即エラーになることを確認済み）。
        // 反復8 で DECK_SIZE=20 になったため drawPile は必ず 17 枚
        // （20 − INITIAL_HAND_SIZE）残り、DRAW_INTERVAL_TICKS=40 のため
        // 尽きるまで最短でも 680 tick かかる。
        // このテストの無防備な swift デッキ（守り手をほぼ置かない）は
        // tick 440 前後で決着する（実測。魔力炉を1枚置くだけでは前線が
        // 保たない）ため、drawPile が尽きる前に必ず決着してしまい、
        // この統合テストの中では「非ゼロで一致」を作れない。
        // 山札を使い切るところまで生き延びさせるには実際に前線を組んで
        // 20シード規模の勝率検証（balance.test.ts の greedyStrategy 相当）が
        // 要る対応で、この統合テストの目的（1 tick ずれの再発検知）に対して
        // 不釣り合いに重い。drawPileExhaustedTick の正しさ（最初に空になった
        // tick だけを覚える／以後は上書きしない）は run-summary.test.ts の
        // 単体テスト（「山札が尽きた tick を、最初に空になった時点で覚える」）
        // が直接・決定的に保証しており、変異テストでも確認済み。
      });
      // endTick は RunTally 経由ではなく決着 tick を直接使うため、画面側の
      // state.tick と突き合わせる（view には endTick 相当のフィールドが無い）
      expect((tally as { endTick: number }).endTick).toBe(result.current.state.tick);
    });

    /**
     * 北レーンの経路セル。ここに守り手を置くと雑兵にブロックされ、摩耗で実際に壊れる
     *
     * 経路外に置いても壊れない（設計書 §2.1。反復4 まではそれがラチェットだった）ため、
     * `unitsLost` を非ゼロに育てるには経路上でなければならない。
     */
    const NORTH_PATH_CELL: CellPos = { x: 3, y: 2 };

    /** 手札の中で、いま置ける守り手（罠・魔力炉・即時札を除く）の index */
    const affordableUnitIndex = (
      result: { current: ReturnType<typeof useAshenRampartGame> }
    ): number =>
      result.current.state.deck.hand.findIndex((id) => {
        const card = getCardDefinition(id);
        return placementKindOf(card) === 'unit' && card.cost <= result.current.state.mana;
      });

    it('unitsLost が非ゼロのランでも run_tally と画面の集計が一致し、生ログから数え直せる', () => {
      // この反復の看板指標（判定項目5）を 0 対 0 で比べても、1 tick ずれの再発は
      // 検知できない。守り手を経路上に置いて実際に壊させ、非ゼロで突き合わせる。
      // 併せて、集計値が生イベント（unit_lost / enemy_leaked）から数え直せることも見る。
      // 集計値だけが情報源だと、間違っていても判定者に確かめる手段が無いため。
      const log = createMockPlayLog();
      const cards = swiftCards();
      const { result } = renderHook(() =>
        useAshenRampartGame({ cards, seed: 1, playLog: log })
      );

      // 置ける守り手が手札に来てマナが足りるまで待ってから、北レーンへ1枚置く
      const MAX_WAIT_TICKS = 300;
      let placed = false;
      for (let i = 0; i < MAX_WAIT_TICKS && !placed; i++) {
        const handIndex = affordableUnitIndex(result);
        if (handIndex >= 0) {
          act(() => result.current.selectCard(handIndex));
          placed = result.current.placeableCells.some(
            (c) => c.x === NORTH_PATH_CELL.x && c.y === NORTH_PATH_CELL.y
          );
          if (placed) act(() => result.current.clickCell(NORTH_PATH_CELL));
          else act(() => result.current.selectCard(handIndex));
        }
        advanceOneTick();
      }
      expect(placed).toBe(true);

      const MAX_TICKS = 1500;
      for (let i = 0; i < MAX_TICKS && result.current.state.outcome === 'playing'; i++) {
        advanceOneTick();
      }
      expect(result.current.state.outcome).not.toBe('playing');

      const view = result.current.summary;
      const lostTotal = Object.values(view.unitsLost).reduce((sum, n) => sum + n, 0);
      expect(lostTotal).toBeGreaterThan(0);

      const tally = log.events.find((e) => e.kind === 'run_tally');
      expect(tally).toMatchObject({
        unitsLost: view.unitsLost,
        lifeLostToLeak: view.lifeLostToLeak,
      });

      // 生ログから数え直せること（判定者が集計値を検算する手順そのもの）
      expect(log.events.filter((e) => e.kind === 'unit_lost')).toHaveLength(lostTotal);
      expect(log.events.filter((e) => e.kind === 'enemy_leaked')).toHaveLength(
        view.lifeLostToLeak
      );
    });

    it('unit_lost には壊れた守り手の cardId と盤面座標が入る', () => {
      const log = createMockPlayLog();
      const { result } = renderHook(() =>
        useAshenRampartGame({ cards: swiftCards(), seed: 1, playLog: log })
      );

      const MAX_WAIT_TICKS = 300;
      let placedCardId: string | undefined;
      for (let i = 0; i < MAX_WAIT_TICKS && placedCardId === undefined; i++) {
        const handIndex = affordableUnitIndex(result);
        if (handIndex >= 0) {
          const candidate = result.current.state.deck.hand[handIndex];
          act(() => result.current.selectCard(handIndex));
          const canPlace = result.current.placeableCells.some(
            (c) => c.x === NORTH_PATH_CELL.x && c.y === NORTH_PATH_CELL.y
          );
          if (canPlace) {
            act(() => result.current.clickCell(NORTH_PATH_CELL));
            placedCardId = candidate;
          } else {
            act(() => result.current.selectCard(handIndex));
          }
        }
        advanceOneTick();
      }
      expect(placedCardId).toBeDefined();

      const MAX_TICKS = 1500;
      for (let i = 0; i < MAX_TICKS && result.current.state.outcome === 'playing'; i++) {
        advanceOneTick();
      }

      const lost = log.events.filter((e) => e.kind === 'unit_lost');
      expect(lost.length).toBeGreaterThan(0);
      expect(lost[0]).toMatchObject({
        cardId: placedCardId,
        x: NORTH_PATH_CELL.x,
        y: NORTH_PATH_CELL.y,
      });
    });

    it('run_tally に判定項目1〜4 の実測値が載る', () => {
      // 「1行で壊せる」を塞ぐ。inspectOpens を 0 固定にする / manualDiscards を
      // 0 固定にする / rejectedTarget を 0 固定にすると、それぞれここで落ちる。
      const log = createMockPlayLog();
      const cards = swiftCards();
      const { result } = renderHook(() =>
        useAshenRampartGame({ cards, seed: 1, playLog: log })
      );

      // 項目4: 置けない場所を1回叩く
      tapUnplaceableCell(result);
      act(() => {
        jest.advanceTimersByTime(TICK_INTERVAL_MS);
      });

      // 1枚実際に置く（項目3 の能力表示を開く対象を作るため）。
      // 燠火は再点火がタップを横取りするため対象から外す（設計書 §5.2 の優先順位）
      const handIndex = result.current.state.deck.hand.findIndex((id) => {
        const card = getCardDefinition(id);
        return (
          placementKindOf(card) !== 'none' &&
          card.type !== 'ember' &&
          card.cost <= result.current.state.mana
        );
      });
      expect(handIndex).toBeGreaterThanOrEqual(0);
      const placedCardId = result.current.state.deck.hand[handIndex];
      act(() => result.current.selectCard(handIndex));
      const placedAt = result.current.placeableCells[0];
      expect(placedAt).toBeDefined();
      act(() => result.current.clickCell(placedAt!));
      act(() => {
        jest.advanceTimersByTime(TICK_INTERVAL_MS);
      });

      // 項目3: 能力表示を2回開く（間に閉じる）
      act(() => result.current.interactCell(placedAt!));
      act(() => result.current.interactCell(placedAt!));
      act(() => result.current.interactCell(placedAt!));

      // 項目2: 手動で2回捨てる
      act(() => result.current.discardCard(0));
      act(() => {
        jest.advanceTimersByTime(TICK_INTERVAL_MS);
      });
      act(() => result.current.discardCard(0));
      act(() => {
        jest.advanceTimersByTime(TICK_INTERVAL_MS);
      });

      // 敵の能力表示を1回開く（修正ラウンド1・レビュー Important）。
      // inspectOpens は設置物の能力表示だけを数える約束で、敵の能力表示（enemy_inspected）は
      // 数えてはいけない。この呼び出しを足しても inspectOpens が 2（設置物のみ）のまま
      // 変わらないことが、その約束を守っている検査になる
      act(() => result.current.inspectEnemy('warden'));

      advanceUntilOutcome(result);

      const tally = log.events.find((e) => e.kind === 'run_tally');
      expect(tally).toMatchObject({
        iteration: 8,
        manualDiscards: 2,
        inspectOpens: 2,
        rejectedTarget: 1,
      });
      // 項目1: 一度も出さなかった札。1枚は出しているので全種にはならない
      const unused = (tally as { unusedCardIds: string[] }).unusedCardIds;
      expect(unused).not.toContain(placedCardId);
      expect(unused.length).toBeLessThan(new Set(cards).size);
    });

    it('手動で捨てると card_discarded_manual に捨てた札の id が入る（捨札が成立した tick に記録される）', () => {
      const log = createMockPlayLog();
      const { result } = renderHook(() =>
        useAshenRampartGame({ cards: swiftCards(), seed: 1, playLog: log })
      );
      const discarded = result.current.state.deck.hand[0];
      expect(discarded).toBeDefined();
      act(() => result.current.discardCard(0));
      // 押した時点ではまだ記録されない。捨札が成立したかを知っているのはドメインだけ
      expect(log.events.filter((e) => e.kind === 'card_discarded_manual')).toHaveLength(0);
      advanceOneTick();
      const events = log.events.filter((e) => e.kind === 'card_discarded_manual');
      expect(events).toHaveLength(1);
      expect(events[0]).toMatchObject({ cardId: discarded });
    });

    it('捨札のアクションが消費されずにランが終わった場合、manualDiscards は増えない（押した回数ではない）', () => {
      // 決着した tick より後に押しても stepTick は走らない（outcome !== 'playing' で
      // 即 return する）。ボタンの押下回数を数えていたころは、ここで集計だけが増えた。
      const log = createMockPlayLog();
      const { result } = renderHook(() =>
        useAshenRampartGame({ cards: swiftCards(), seed: 1, playLog: log })
      );
      advanceUntilOutcome(result);
      expect(result.current.state.outcome).not.toBe('playing');
      act(() => result.current.discardCard(0));
      advanceOneTick();
      expect(log.events.filter((e) => e.kind === 'card_discarded_manual')).toHaveLength(0);
      expect(result.current.summary.manualDiscards).toBe(0);
    });

    it('inspect_opened には開いた設置物の cardId が入る', () => {
      const log = createMockPlayLog();
      const { result } = renderHook(() =>
        useAshenRampartGame({ cards: swiftCards(), seed: 1, playLog: log })
      );
      const handIndex = result.current.state.deck.hand.findIndex((id) => {
        const card = getCardDefinition(id);
        return (
          placementKindOf(card) !== 'none' &&
          card.type !== 'ember' &&
          card.cost <= result.current.state.mana
        );
      });
      expect(handIndex).toBeGreaterThanOrEqual(0);
      const placedCardId = result.current.state.deck.hand[handIndex];
      act(() => result.current.selectCard(handIndex));
      const pos = result.current.placeableCells[0];
      expect(pos).toBeDefined();
      act(() => result.current.clickCell(pos!));
      act(() => {
        jest.advanceTimersByTime(TICK_INTERVAL_MS);
      });
      act(() => result.current.interactCell(pos!));
      const opened = log.events.filter((e) => e.kind === 'inspect_opened');
      expect(opened).toHaveLength(1);
      expect(opened[0]).toMatchObject({ cardId: placedCardId });
    });
  });

  describe('再生に必要なログ（反復6・設計書 §4.4）', () => {
    /**
     * 山札枯渇後も決着まで進めるための較正値。
     * swift・seed1 は無配置で約700 tick 決着する
     * （反復4 の advanceUntilOutcome と同じ較正）。
     */
    const MAX_ADVANCE_TICKS = 1200;
    const ADVANCE_STEP_TICKS = 50;

    const advanceUntilOutcome = (
      result: { current: ReturnType<typeof useAshenRampartGame> }
    ): void => {
      for (let advanced = 0; advanced < MAX_ADVANCE_TICKS; advanced += ADVANCE_STEP_TICKS) {
        if (result.current.state.outcome !== 'playing') return;
        act(() => {
          jest.advanceTimersByTime(TICK_INTERVAL_MS * ADVANCE_STEP_TICKS);
        });
      }
      if (result.current.state.outcome === 'playing') {
        throw new Error(
          `ランが ${MAX_ADVANCE_TICKS} tick 進めても決着しませんでした（ラン長の較正を確認すること）`
        );
      }
    };

    it('燠火の再点火が emberIndex 付きで記録される', () => {
      const log = createMockPlayLog();
      const { result } = renderHook(() =>
        useAshenRampartGame({ cards: emberDeckCards(), seed: 57, playLog: log })
      );
      const emberHandIndex = result.current.state.deck.hand.findIndex(
        (id) => id === 'ember-blast'
      );
      expect(emberHandIndex).toBeGreaterThanOrEqual(0);

      // 業火を選択し、設置可能マスの先頭に置く
      act(() => result.current.selectCard(emberHandIndex));
      const placePos = result.current.placeableCells[0];
      expect(placePos).toBeDefined();
      act(() => result.current.interactCell(placePos!));
      act(() => {
        jest.advanceTimersByTime(TICK_INTERVAL_MS);
      });
      expect(result.current.state.embers).toHaveLength(1);
      const emberPos = result.current.state.embers[0]!.pos;

      // クールダウンが明けるまで進める（業火の再点火間隔は300 tick）
      act(() => {
        jest.advanceTimersByTime(TICK_INTERVAL_MS * 300);
      });
      expect(result.current.state.embers[0]!.cooldownLeft).toBe(0);

      // 選択なしでクリックすると再点火され、reactivated が emberIndex 付きで記録される
      act(() => result.current.interactCell(emberPos));
      act(() => {
        jest.advanceTimersByTime(TICK_INTERVAL_MS);
      });
      const events = log.events.filter((e) => e.kind === 'reactivated');
      expect(events[0]).toMatchObject({ emberIndex: 0 });
    });

    /**
     * 反復6 最終レビュー指摘 I2 の再発防止テスト。
     *
     * 上のテストは emberIndex: 0 しか検査していないため、
     * `use-ashen-rampart-game.ts` の `emberIndex: event.emberIndex` を
     * `emberIndex: 0`（定数）に変異させても全テストが緑のまま通ってしまっていた。
     * 燠火を2基置き、2基目（emberIndex: 1）を再点火して検査する。
     */
    it('2基目の燠火（emberIndex 1）の再点火も、その添字のまま記録される（emberIndex が定数0に固定されていないことの検査）', () => {
      const log = createMockPlayLog();
      const { result } = renderHook(() =>
        useAshenRampartGame({ cards: twoEmberDeckCards(), seed: 71, playLog: log })
      );

      // 魔力炉を置く（コスト0。以後マナを生む）
      const reactorHandIndex = result.current.state.deck.hand.findIndex((id) => id === 'reactor');
      expect(reactorHandIndex).toBeGreaterThanOrEqual(0);
      act(() => result.current.selectCard(reactorHandIndex));
      const reactorPos = result.current.placeableCells[0];
      expect(reactorPos).toBeDefined();
      act(() => result.current.interactCell(reactorPos!));
      act(() => {
        jest.advanceTimersByTime(TICK_INTERVAL_MS);
      });

      // 1基目の業火を置く（コスト2。初期マナ2で足りる）
      const firstEmberHandIndex = result.current.state.deck.hand.findIndex(
        (id) => id === 'ember-blast'
      );
      expect(firstEmberHandIndex).toBeGreaterThanOrEqual(0);
      act(() => result.current.selectCard(firstEmberHandIndex));
      const firstPlacePos = result.current.placeableCells[0];
      expect(firstPlacePos).toBeDefined();
      act(() => result.current.interactCell(firstPlacePos!));
      act(() => {
        jest.advanceTimersByTime(TICK_INTERVAL_MS);
      });
      expect(result.current.state.embers).toHaveLength(1);

      // 2基目のコスト2ぶんのマナが貯まるまで進める（魔力炉は60tickごとに1マナ）
      while (result.current.state.mana < 2) {
        act(() => {
          jest.advanceTimersByTime(TICK_INTERVAL_MS * 60);
        });
      }

      // 2基目を置く（1基目とは異なるマスに置かれる）
      const secondEmberHandIndex = result.current.state.deck.hand.findIndex(
        (id) => id === 'ember-blast'
      );
      expect(secondEmberHandIndex).toBeGreaterThanOrEqual(0);
      act(() => result.current.selectCard(secondEmberHandIndex));
      const secondPlacePos = result.current.placeableCells[0];
      expect(secondPlacePos).toBeDefined();
      act(() => result.current.interactCell(secondPlacePos!));
      act(() => {
        jest.advanceTimersByTime(TICK_INTERVAL_MS);
      });
      expect(result.current.state.embers).toHaveLength(2);
      const secondEmberPos = result.current.state.embers[1]!.pos;

      // クールダウンが明けるまで進める（業火の再点火間隔は300 tick）
      act(() => {
        jest.advanceTimersByTime(TICK_INTERVAL_MS * 300);
      });
      expect(result.current.state.embers[1]!.cooldownLeft).toBe(0);

      // 2基目のセルを選択なしでクリックすると、emberIndex: 1 で記録される
      act(() => result.current.interactCell(secondEmberPos));
      act(() => {
        jest.advanceTimersByTime(TICK_INTERVAL_MS);
      });
      const events = log.events.filter((e) => e.kind === 'reactivated');
      expect(events[0]).toMatchObject({ emberIndex: 1 });
    });

    it('手動の捨札が handIndex 付きで記録される', () => {
      const log = createMockPlayLog();
      const { result } = renderHook(() =>
        useAshenRampartGame({ cards: swiftCards(), seed: 1, playLog: log })
      );
      act(() => result.current.discardCard(0));
      act(() => {
        jest.advanceTimersByTime(TICK_INTERVAL_MS);
      });
      const events = log.events.filter((e) => e.kind === 'card_discarded_manual');
      expect(events[0]).toHaveProperty('handIndex');
      expect(events[0]).toMatchObject({ handIndex: 0 });
    });

    /**
     * 反復6 最終レビュー指摘1 の再発防止テスト。
     *
     * 同一 tick 内（tick を進める前）に添字0・添字2 の捨札を続けて要求する。
     * 添字0 の捨札が先に処理されて手札が3枚→2枚に詰まるため、添字2 は
     * 処理時点で範囲外になり黙って不成立になる（ドメインの `applyDiscard`）。
     * `handIndex` をドメインの `discarded` イベントから直接取るようになった
     * ため、成立しなかった添字2 が誤って記録に紛れ込まないことを確認する。
     */
    it('同一 tick に複数回 discardCard を呼んでも、成立した1件だけが成立時の handIndex で記録される', () => {
      const log = createMockPlayLog();
      const { result } = renderHook(() =>
        useAshenRampartGame({ cards: swiftCards(), seed: 1, playLog: log })
      );
      expect(result.current.state.deck.hand.length).toBe(3);

      // tick を進めずに連続で要求する（どちらも同じ tick で処理される）
      act(() => result.current.discardCard(0));
      act(() => result.current.discardCard(2));
      act(() => {
        jest.advanceTimersByTime(TICK_INTERVAL_MS);
      });

      const events = log.events.filter((e) => e.kind === 'card_discarded_manual');
      expect(events).toHaveLength(1);
      expect(events[0]).toMatchObject({ handIndex: 0 });
    });

    it('山札が尽きた瞬間が手札とマナ付きで1度だけ記録される', () => {
      // 20枚デッキの山札は 17 × 40 = 680 tick まで尽きないが、無防備な swift は
      // それより前（約440 tick）に決着してしまい、尽きる瞬間に到達できない
      // （反復8 で12枚から戻った）。この検査の主題は「尽きた瞬間を1度だけ記録する」ことで
      // あってデッキ枚数ではないので、12枚時代と同じ山札9枚の状態を直に渡す。
      const swiftTwelve = swiftCards().slice(0, 12);
      const initialState = createCombatState(
        { hand: swiftTwelve.slice(0, 3), drawPile: swiftTwelve.slice(3), graveyard: [] },
        PLAINS_WAVES
      );
      const MAX_DRAW_PILE_ADVANCE_TICKS = 500;
      const DRAW_PILE_ADVANCE_STEP_TICKS = 10;
      const log = createMockPlayLog();
      const { result } = renderHook(() =>
        useAshenRampartGame({ cards: swiftCards(), seed: 1, playLog: log, initialState })
      );
      for (
        let advanced = 0;
        advanced < MAX_DRAW_PILE_ADVANCE_TICKS && result.current.state.deck.drawPile.length > 0;
        advanced += DRAW_PILE_ADVANCE_STEP_TICKS
      ) {
        act(() => {
          jest.advanceTimersByTime(TICK_INTERVAL_MS * DRAW_PILE_ADVANCE_STEP_TICKS);
        });
      }
      expect(result.current.state.deck.drawPile.length).toBe(0);

      // 尽きた直後の1コミットで止まると、drawPileExhaustedLoggedRef のガードを
      // 消しても本テストは落ちない（尽きた条件を満たすコミットが1回しか
      // 起きていないため）。ガードの実効性を見るには、尽きた後も
      // drawPile.length === 0 のまま複数コミットさせる必要がある
      // （反復6 最終レビュー指摘3）。決着まで進めて何度も条件を満たさせる。
      advanceUntilOutcome(result);
      expect(result.current.state.deck.drawPile.length).toBe(0);

      const events = log.events.filter((e) => e.kind === 'draw_pile_exhausted');
      expect(events).toHaveLength(1);
      expect(events[0]).toHaveProperty('hand');
      expect(events[0]).toHaveProperty('mana');
    });
  });
});
