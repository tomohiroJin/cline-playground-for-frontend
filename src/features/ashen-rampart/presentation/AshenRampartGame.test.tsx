/**
 * 灰燼の城壁 - ゲーム画面の統合テスト
 *
 * フックの戻り値（noteRun / exportLogJson / restart 等）が実際に UI から
 * 到達できることを、ここでは実物のコンポーネントツリーを描画して検証する。
 * （`chooseLevy` は反復6 で徴発が構築規則違反になり到達不能になったため、
 * このファイルの対象から外れた。理由は下の「徴発を加えると開始ボタンが
 * 無効になり…」テストの直前のコメントを参照）
 * 前バージョンで「事前登録した記録項目を実際には収集できなかった」失敗があったため、
 * 「値を返すだけで配線されていない」状態を作らないことがこのテストの目的。
 *
 * 反復7 段階1 で単発ランを遠征に置き換えた。決着画面（勝敗理由の記録・コピー・
 * 再挑戦）は遠征の結果画面（ExpeditionSummary）へ移ったため、決着に依存する
 * テストは `advanceUntilExpeditionEnds` で遠征の終わりまで進めてから検証する。
 *
 * Task 14 で画面が「構築 → 説明 → ラン」の3段階に変わったため、決着画面へ
 * 到達するテストはすべて `startRunning` で構築・説明を通過させてからランを進める。
 *
 * レビュー指摘2の再発防止: 「〜から選べる」と主張するテストは、実際に選択して
 * 結果（手札の増減など）が変わることまで検証する。「今は出ていない」の確認だけで
 * テスト名に「選べる」と書かない。
 */
import React from 'react';
import { render, screen, fireEvent, act, waitFor, within } from '@testing-library/react';
import { AshenRampartGame, HEADER_CLEARANCE } from './AshenRampartGame';
import { EXPEDITION_ENDED_HEADING } from './ExpeditionSummary';
import { PLAY_LOG_STORAGE_KEY } from '../infrastructure/play-log/local-storage-play-log';
import type { PlayLogExport } from '../application/ports/play-log-port';
import { TICK_INTERVAL_MS } from './useAshenRampartGame';
import { laneOf } from '../domain/board/stage-map';
import { SEED_LABEL } from './SeedField';
import { DECK_SIZE, PRESET_DECKS } from '../domain/cards/card-pool';
import { startExpedition } from '../application/use-cases/start-expedition';
import { currentStage } from '../domain/expedition/expedition-state';
import { createSeededRandom } from '../infrastructure/random/seeded-random';

/** 判定用ログのコピー操作ボタン名。文言が長いため定数に切り出す（反復4で文言変更） */
const COPY_BUTTON_NAME = '判定用の記録をコピー（3遠征分まとまっています）';

const readExportedLog = (): PlayLogExport => {
  const raw = localStorage.getItem(PLAY_LOG_STORAGE_KEY);
  expect(raw).not.toBeNull();
  return JSON.parse(raw as string) as PlayLogExport;
};

/**
 * 構築画面でプリセットを読み込み、説明画面を抜けて盤面（running）まで進める
 *
 * 初回は必ずブリーフィング（StartOverlay）が挟まる（既読フラグは各テストの
 * beforeEach で localStorage.clear() しているため）。
 */
const startRunning = (presetLabel: RegExp = /速攻型 を読み込む/, seedText?: string): void => {
  fireEvent.click(screen.getByRole('button', { name: presetLabel }));
  if (seedText !== undefined) {
    fireEvent.change(screen.getByLabelText(SEED_LABEL), {
      target: { value: seedText },
    });
  }
  fireEvent.click(screen.getByRole('button', { name: 'この構成で始める' }));
  fireEvent.click(screen.getByRole('button', { name: '開始' }));
};

const ADVANCE_STEP_TICKS = 50;
/** 3ステージ × 1ステージ最長 1200 tick を 50 tick 刻みで進め、決着ボタンと獲得の操作ぶんを足した上限 */
const MAX_ADVANCE_STEPS = 100;
/**
 * 遠征が終わったことを示す見出し（PR #211 Fix C）
 *
 * 振り返りを記録する前は勝敗・到達層のどちらも読めない EXPEDITION_ENDED_HEADING
 * だけが出る。ここでは「遠征が終わったか」だけを判定したいので、記録前の
 * この見出しで判定すれば十分（結果そのもの `遠征を踏破した` 等は記録後にしか出ない）
 */
const SUMMARY_HEADING = EXPEDITION_ENDED_HEADING;

const isExpeditionOver = (): boolean => screen.queryByText(SUMMARY_HEADING) !== null;

/** 決着ボタンがあれば押し、獲得の3択が出ていれば先頭を選ぶ（何も配置しない進め方） */
const settleOrChoose = (): void => {
  const settle = screen.queryByRole('button', { name: /獲得へ進む|遠征の結果へ/ });
  if (settle) {
    fireEvent.click(settle);
    return;
  }
  const offer = screen.queryAllByRole('button', { name: /を強化$/ })[0];
  if (offer) fireEvent.click(offer);
};

/**
 * 何も配置せずに遠征の結果画面まで進める
 *
 * 層1 は総HP が小さく、無配置でも勝つことがある（反復6 §8.2.16 の暫定の隘路。
 * 段階3 で本番6ステージに置き換えた後も同じ扱い）。勝敗のどちらに転んでも結果画面へ着くよう、
 * 決着と獲得を都度処理する。
 */
const advanceUntilExpeditionEnds = (): void => {
  for (let step = 0; step < MAX_ADVANCE_STEPS; step += 1) {
    if (isExpeditionOver()) return;
    settleOrChoose();
    act(() => {
      jest.advanceTimersByTime(TICK_INTERVAL_MS * ADVANCE_STEP_TICKS);
    });
  }
  if (!isExpeditionOver()) {
    throw new Error(`遠征が ${MAX_ADVANCE_STEPS} 段階進めても終わりませんでした（ステージ長を確認すること）`);
  }
};

/**
 * 「魔力炉」5枚＋「石壁」「弓兵」「弩砲」「火砲台」「棘罠」各3枚の20枚カスタムデッキで盤面まで進める
 *
 * 既存プリセット（速攻型・重厚型）はどちらも石壁を含まないため、経路セルへの
 * 守り手配置や射程リングの表示を検証するにはデッキ構築画面でカードを直接組む
 * 必要がある。反復8 でデッキが20枚に戻ったため、魔力炉5枚＋5種を3枚ずつの
 * DECK_SIZE 枚に組み直した。この枚数構成・並び順・シード2の
 * 組み合わせでは、シャッフル結果として石壁と弓兵の両方が初期手札3枚のうちに
 * 入ることを事前に確認済み（遠征のステージ1、`startStage` の派生シードで検証）。
 * ドローを待つ必要がない。
 */
const CUSTOM_DECK_SEED = '2';

const buildCustomDeck = (): void => {
  fireEvent.click(screen.getByRole('button', { name: '魔力炉 を1枚増やす' }));
  fireEvent.click(screen.getByRole('button', { name: '魔力炉 を1枚増やす' }));
  fireEvent.click(screen.getByRole('button', { name: '魔力炉 を1枚増やす' }));
  fireEvent.click(screen.getByRole('button', { name: '魔力炉 を1枚増やす' }));
  fireEvent.click(screen.getByRole('button', { name: '魔力炉 を1枚増やす' }));
  fireEvent.click(screen.getByRole('button', { name: '石壁 を1枚増やす' }));
  fireEvent.click(screen.getByRole('button', { name: '石壁 を1枚増やす' }));
  fireEvent.click(screen.getByRole('button', { name: '石壁 を1枚増やす' }));
  fireEvent.click(screen.getByRole('button', { name: '弓兵 を1枚増やす' }));
  fireEvent.click(screen.getByRole('button', { name: '弓兵 を1枚増やす' }));
  fireEvent.click(screen.getByRole('button', { name: '弓兵 を1枚増やす' }));
  fireEvent.click(screen.getByRole('button', { name: '弩砲 を1枚増やす' }));
  fireEvent.click(screen.getByRole('button', { name: '弩砲 を1枚増やす' }));
  fireEvent.click(screen.getByRole('button', { name: '弩砲 を1枚増やす' }));
  fireEvent.click(screen.getByRole('button', { name: '火砲台 を1枚増やす' }));
  fireEvent.click(screen.getByRole('button', { name: '火砲台 を1枚増やす' }));
  fireEvent.click(screen.getByRole('button', { name: '火砲台 を1枚増やす' }));
  fireEvent.click(screen.getByRole('button', { name: '棘罠 を1枚増やす' }));
  fireEvent.click(screen.getByRole('button', { name: '棘罠 を1枚増やす' }));
  fireEvent.click(screen.getByRole('button', { name: '棘罠 を1枚増やす' }));
  fireEvent.change(screen.getByLabelText(SEED_LABEL), {
    target: { value: CUSTOM_DECK_SEED },
  });
  fireEvent.click(screen.getByRole('button', { name: 'この構成で始める' }));
  fireEvent.click(screen.getByRole('button', { name: '開始' }));
};

/** 経路セルへの守り手配置を検証する（石壁が初期手札にある） */
const startRunningWithStoneWallDeck = buildCustomDeck;

/**
 * 能力表示（射程リング）を実画面で確かめる（弓兵が初期手札にある）
 *
 * 石壁（射程0・オーラなし）ではリングが描かれず検証にならないため、
 * 射程を持つ弓兵を使う。
 */
const startRunningWithArrowTowerDeck = buildCustomDeck;

/**
 * カスタムデッキのシードで遠征が最初に引くステージのマップ
 *
 * 段階3 で暫定ステージ（すべて PLAINS_MAP）を本番6ステージに置き換えたので、
 * 盤面の座標は引いたステージのマップから取る。抽選はシードだけで決まる（デッキに依らない）
 */
const customDeckStageMap = () =>
  currentStage(startExpedition(PRESET_DECKS.swift!.cards, Number(CUSTOM_DECK_SEED), createSeededRandom))!.map;

/** 遠征の結果画面で振り返りを記録する（結果・コピー・再挑戦は記録後にだけ開く） */
const submitExpeditionNote = (text = 'テスト用の記録'): void => {
  fireEvent.change(screen.getByLabelText(/遠征の振り返りを記録する/), { target: { value: text } });
  fireEvent.click(screen.getByRole('button', { name: '記録する' }));
};

/**
 * 「カード名 コスト」の手札ボタンを判定するマッチャーを組み立てる
 *
 * Task 7 で aria-label が「[役割 ]カード名 コスト…」になった（役割名とカード名が
 * 一致するとき役割は前置されない。例: 「徴発 コスト1」「壁 石壁 コスト1」）。
 * カード名を主語にし、直前が先頭か空白であることを要求することで、将来
 * 他カードの役割ラベルが今回のカード名を部分文字列として含んでいても
 * 誤って一致しないようにする（役割名の一致に依存した部分一致は避ける）。
 * カード名は常にこのファイル内のリテラルから渡すため、動的な RegExp 構築
 * （security/detect-non-literal-regexp）を避けて文字列操作で判定する。
 */
const isHandButtonNameFor =
  (cardName: string) =>
  (accessibleName: string): boolean =>
    accessibleName.startsWith(`${cardName} コスト`) ||
    accessibleName.includes(` ${cardName} コスト`);

// 反復6 で徴発（levy）が構築規則違反になり、ランに持ち込めなくなったため
// （下の「徴発を加えると開始ボタンが無効になり…」テストを参照）、徴発を
// 手札に引くまで tick を進めてプレイする旧ヘルパーは使い道がなくなった。

/**
 * jsdom は window.scrollTo を実装しておらず、StageView のマウント時の先頭戻しで
 * 「Not implemented」を出す。setupTests.ts は全テストに効くので触らず、ここで止める
 */
let scrollToSpy: jest.SpyInstance;
beforeEach(() => {
  scrollToSpy = jest.spyOn(window, 'scrollTo').mockImplementation(() => undefined);
});
afterEach(() => scrollToSpy.mockRestore());

describe('AshenRampartGame', () => {
  beforeEach(() => {
    jest.useFakeTimers();
    localStorage.clear();
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it('ラン画面の上端にフローティングホームボタンぶんの余白がある', () => {
    render(<AshenRampartGame />);
    startRunning();
    // フローティングホームボタン（App.tsx, position: fixed）は常に画面左上に
    // 重なるため、共通側を変更せずこちら側で余白を確保して吸収する
    expect(screen.getByTestId('ashen-rampart-layout')).toHaveAttribute(
      'data-header-clearance',
      HEADER_CLEARANCE
    );
  });

  it('遠征の結果画面で振り返りを記録すると expedition_note が保存される', () => {
    render(<AshenRampartGame />);
    startRunning();
    advanceUntilExpeditionEnds();

    submitExpeditionNote('層1 で鴉に抜けられた');

    const notes = readExportedLog().events.filter((e) => e.kind === 'expedition_note');
    expect(notes).toEqual([expect.objectContaining({ text: '層1 で鴉に抜けられた' })]);
  });

  it('空欄のまま記録しても expedition_note は保存されない', () => {
    render(<AshenRampartGame />);
    startRunning();
    advanceUntilExpeditionEnds();

    submitExpeditionNote('   ');

    expect(readExportedLog().events.filter((e) => e.kind === 'expedition_note')).toHaveLength(0);
  });

  it(`「${COPY_BUTTON_NAME}」でクリップボードに exportLogJson の内容が渡る`, async () => {
    const writeText = jest.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText },
      configurable: true,
    });

    render(<AshenRampartGame />);
    startRunning();
    advanceUntilExpeditionEnds();
    submitExpeditionNote();

    fireEvent.click(screen.getByRole('button', { name: COPY_BUTTON_NAME }));

    await waitFor(() => expect(writeText).toHaveBeenCalledTimes(1));
    const copiedJson = writeText.mock.calls[0][0] as string;
    const parsed = JSON.parse(copiedJson) as PlayLogExport;
    expect(parsed.version).toBe(10);
    expect(parsed.events.some((e) => e.kind === 'expedition_started')).toBe(true);
    await screen.findByText('判定用の記録をコピーしました');
  });

  it('「デッキを組み直す」で構築画面に戻り、別のデッキで新しい遠征を始められる', () => {
    render(<AshenRampartGame />);
    startRunning();
    advanceUntilExpeditionEnds();
    submitExpeditionNote();

    fireEvent.click(screen.getByRole('button', { name: 'デッキを組み直す' }));
    fireEvent.click(screen.getByRole('button', { name: /どっかり型 を読み込む/ }));
    fireEvent.click(screen.getByRole('button', { name: 'この構成で始める' }));

    expect(screen.getByRole('button', { name: '一時停止' })).toBeInTheDocument();
    expect(readExportedLog().events.filter((e) => e.kind === 'expedition_started')).toHaveLength(2);
  });

  it('「同じデッキで別のシードに挑む」で構築画面に戻り、デッキは引き継がれ、シード欄には前回と違うシードが入っている', () => {
    render(<AshenRampartGame />);
    startRunning(/速攻型 を読み込む/, '11');
    advanceUntilExpeditionEnds();
    submitExpeditionNote();

    fireEvent.click(screen.getByRole('button', { name: '同じデッキで別のシードに挑む' }));

    expect(screen.getByRole('button', { name: 'この構成で始める' })).toBeEnabled();
    expect(screen.getByText(`${DECK_SIZE} / ${DECK_SIZE}`)).toBeInTheDocument();
    const seedText = (screen.getByLabelText(SEED_LABEL) as HTMLInputElement).value;
    expect(seedText).toMatch(/^\d+$/);
    expect(seedText).not.toBe('11');

    fireEvent.click(screen.getByRole('button', { name: 'この構成で始める' }));
    expect(screen.getByRole('button', { name: '一時停止' })).toBeInTheDocument();
    const started = readExportedLog().events.filter((e) => e.kind === 'expedition_started');
    expect(started).toHaveLength(2);
    expect((started[1] as { seed: number }).seed).toBe(Number(seedText));
  });

  it('クリップボード API が使えない環境ではコンソールへ出力してエラーを漏らさない', async () => {
    Object.defineProperty(navigator, 'clipboard', { value: undefined, configurable: true });
    const consoleErrorSpy = jest.spyOn(console, 'error').mockImplementation();
    const consoleLogSpy = jest.spyOn(console, 'log').mockImplementation();

    render(<AshenRampartGame />);
    startRunning();
    advanceUntilExpeditionEnds();
    submitExpeditionNote();

    fireEvent.click(screen.getByRole('button', { name: COPY_BUTTON_NAME }));

    await screen.findByText('コピーに失敗しました。コンソールに出力しています');
    expect(consoleErrorSpy).toHaveBeenCalled();
    expect(consoleLogSpy).toHaveBeenCalled();
    consoleErrorSpy.mockRestore();
    consoleLogSpy.mockRestore();
  });

  it('捨札ボタンを押すと手札が1枚減る', async () => {
    render(<AshenRampartGame />);
    startRunning();

    const hand = screen.getByRole('group', { name: '手札' });
    const before = within(hand).getAllByRole('button', { name: /を捨てる$/ }).length;
    fireEvent.click(within(hand).getAllByRole('button', { name: /を捨てる$/ })[0]);

    // discardCard は pendingRef に積むだけで、実際の反映は次 tick の stepTick で確定する
    act(() => {
      jest.advanceTimersByTime(TICK_INTERVAL_MS);
    });

    await waitFor(() => {
      const after = within(screen.getByRole('group', { name: '手札' })).getAllByRole('button', {
        name: /を捨てる$/,
      }).length;
      expect(after).toBe(before - 1);
    });
  });

  it('手札の守り手を選んで経路セルをクリックすると、そこに置かれる（結線の到達確認）', () => {
    render(<AshenRampartGame />);
    startRunningWithStoneWallDeck();

    // aria-label は Task 7 で「[役割 ]カード名 コスト…」（例: 「壁 石壁 コスト1」）になったため
    // カード名を主語にした isHandButtonNameFor で探す
    fireEvent.click(screen.getByRole('button', { name: isHandButtonNameFor('石壁') }));
    const pathCell = laneOf(customDeckStageMap(), 0)[3]!;
    fireEvent.click(screen.getByTestId(`cell-${pathCell.x}-${pathCell.y}`));
    // 配置操作は pendingRef に積まれるだけで、次 tick の stepTick で確定する
    // （捨札と同じ非同期反映。「置ける」に見えて実際は置かれない欠陥を防ぐ）
    act(() => {
      jest.advanceTimersByTime(TICK_INTERVAL_MS);
    });

    // 旧 UnitHpBar（unit-hp-x-y）は台座レイヤの UnitPlate（unit-plate-x-y）に
    // 置き換わった（Task 5）
    expect(screen.getByTestId(`unit-plate-${pathCell.x}-${pathCell.y}`)).toBeInTheDocument();
  });

  it('設置物をカード未選択でタップすると、射程リングと能力チップが実画面に出て再タップで消える（結線の到達確認）', () => {
    // フック側テストは inspectedPlate が「返る」ことしか見ていない。
    // StageView から BoardInfoSlot への `inspectedPlate={game.inspectedPlate}` を外しても、
    // あるいは BoardInfoSlot 内の `if (inspectedPlate) return <InspectPanel .../>` を消しても、
    // prop が optional なので型は通りテストも落ちなかった（最終レビュー指摘F）。
    // ここは実物のツリーを描いて、その2本の結線を同時に守る。
    render(<AshenRampartGame />);
    startRunningWithArrowTowerDeck();

    fireEvent.click(screen.getByRole('button', { name: isHandButtonNameFor('弓兵') }));
    const pathCell = laneOf(customDeckStageMap(), 0)[3]!;
    const cellTestId = `cell-${pathCell.x}-${pathCell.y}`;
    fireEvent.click(screen.getByTestId(cellTestId));
    act(() => {
      jest.advanceTimersByTime(TICK_INTERVAL_MS);
    });
    expect(screen.getByTestId(`unit-plate-${pathCell.x}-${pathCell.y}`)).toBeInTheDocument();

    // 置いた直後は選択が解除されているので、同じマスのタップは能力表示になる
    fireEvent.click(screen.getByTestId(cellTestId));
    expect(
      screen.getByTestId(`range-overlay-${pathCell.x}-${pathCell.y}`)
    ).toBeInTheDocument();
    expect(screen.getByTestId('inspect-panel')).toBeInTheDocument();
    expect(within(screen.getByTestId('inspect-panel')).getByText('攻撃塔 弓兵')).toBeInTheDocument();

    // 同じマスの再タップで閉じる
    fireEvent.click(screen.getByTestId(cellTestId));
    expect(
      screen.queryByTestId(`range-overlay-${pathCell.x}-${pathCell.y}`)
    ).not.toBeInTheDocument();
    expect(screen.queryByTestId('inspect-panel')).not.toBeInTheDocument();
  });

  describe('画面遷移', () => {
    it('最初はデッキ構築が表示される', () => {
      render(<AshenRampartGame />);
      expect(screen.getByRole('button', { name: 'この構成で始める' })).toBeInTheDocument();
    });

    it('構築 → 説明 → 盤面 の順に進み、開始直後はカウントダウンとシードが盤面に表示される（指摘A・指摘1）', () => {
      render(<AshenRampartGame />);
      fireEvent.click(screen.getByRole('button', { name: /速攻型 を読み込む/ }));
      fireEvent.change(screen.getByLabelText(SEED_LABEL), {
        target: { value: '123' },
      });
      fireEvent.click(screen.getByRole('button', { name: 'この構成で始める' }));
      expect(screen.getByRole('button', { name: '開始' })).toBeInTheDocument();
      fireEvent.click(screen.getByRole('button', { name: '開始' }));
      expect(screen.getByRole('button', { name: '一時停止' })).toBeInTheDocument();

      // カウントダウン（CountdownDisplay）の結線: 開始直後（tick 0）は「3」と操作可能の案内が出る
      expect(screen.getByText('3')).toBeInTheDocument();
      expect(screen.getByText(/置けます/)).toBeInTheDocument();

      // シード表示（RunStatusBar）の結線: 構築画面で入力した値がそのまま常時表示される
      expect((screen.getByLabelText('シード') as HTMLInputElement).value).toBe('123');
    });

    it('2回目以降はブリーフィング（説明画面）をスキップする', () => {
      render(<AshenRampartGame />);
      startRunning();
      advanceUntilExpeditionEnds();
      submitExpeditionNote();
      fireEvent.click(screen.getByRole('button', { name: 'デッキを組み直す' }));

      fireEvent.click(screen.getByRole('button', { name: /速攻型 を読み込む/ }));
      fireEvent.click(screen.getByRole('button', { name: 'この構成で始める' }));
      // 説明画面（「開始」ボタン・砦を守る見出し）を経由せず、直接盤面が表示される
      expect(screen.getByRole('button', { name: '一時停止' })).toBeInTheDocument();
    });

    it('組み直しで構築画面に戻ると、デッキは引き継ぎ、シード欄には新しいシードが入り、直前の遠征のシードが添えられる', () => {
      render(<AshenRampartGame />);
      startRunning(/速攻型 を読み込む/, '321');
      advanceUntilExpeditionEnds();
      submitExpeditionNote();
      fireEvent.click(screen.getByRole('button', { name: '同じデッキで別のシードに挑む' }));
      fireEvent.click(screen.getByRole('button', { name: 'この構成で始める' }));
      const retriedSeed = (screen.getByLabelText('シード') as HTMLInputElement).value;
      advanceUntilExpeditionEnds();
      submitExpeditionNote();

      fireEvent.click(screen.getByRole('button', { name: 'デッキを組み直す' }));

      expect(screen.getByText(`${DECK_SIZE} / ${DECK_SIZE}`)).toBeInTheDocument();
      expect((screen.getByLabelText(SEED_LABEL) as HTMLInputElement).value).toMatch(/^\d+$/);
      expect(screen.getByText(`前回のシード: ${retriedSeed}`)).toBeInTheDocument();
    });

    // 反復6 で徴発（levy）は構築・獲得の両プールから retired にした
    // （card-pool.ts・設計書 §4.6）。validateDeck が入手経路も検査するように
    // なったため（deck-builder.ts）、徴発を含むデッキは開始ボタンが無効化され、
    // もうランに持ち込めない。「徴発の候補を盤面から選べる」「一時停止中は
    // 候補ボタンが無効になる」という旧テストは、両プリセットから徴発が抜けた
    // ことでいずれも到達できないシナリオを検査していたため、この構築規則の
    // 結線（DeckBuilder → validateDeck → StartButton）を確かめるテストへ
    // 置き換えた。
    //
    // **反復6 最終レビュー指摘 I6 でさらに置き換える。** 上のテストは
    // 「徴発 を1枚増やす」ボタンを直接クリックしていたが、これは
    // `DeckBuilder` が `BUILDABLE_CARD_IDS` ではなく `CARD_IDS`（retired も
    // 含む全種）を列挙していたための到達可能性であり、「徴発が構築画面に
    // 出続けること」を仕様として固定してしまっていた。`BUILDABLE_CARD_IDS`
    // へ直したことで徴発はボタンごと一覧から消えるため、
    // 「一覧に出ない」ことを検査する形に置き換える。
    // validateDeck が retired を弾くことは domain 側の既存テスト
    // （deck-builder.test.ts）が守っている。
    //
    // **この置き換えで守備範囲が縮んだ。低下が無いのではなく、承知のうえで
    // 受け入れた。** 徴発が到達不能になったため、次の3点は反復7 で徴発を
    // 12枚経済へ戻すまで無防備である:
    // - `useAshenRampartGame` の `chooseLevy` / `levyOptions`
    //   （presentation 層のテストから参照ゼロ。domain/combat/step-tick-levy.test.ts
    //   は `CombatState` を直に組む domain テストで、フックのブリッジは通らない）
    // - `AshenRampartGame.tsx` の `<LevyChoice options onChoose disabled />` の結線一式
    // - `LevyChoice` の `disabled` 挙動（presentation/LevyChoice.test.tsx にも
    //   `disabled` を検査するテストは無い）
    it('徴発は構築画面の一覧に出ない（BUILDABLE_CARD_IDS への絞り込み・反復6 最終レビュー指摘 I6）', () => {
      render(<AshenRampartGame />);
      fireEvent.click(screen.getByRole('button', { name: /速攻型 を読み込む/ }));

      expect(screen.queryByRole('button', { name: /徴発 を1枚増やす/ })).not.toBeInTheDocument();
      expect(screen.queryByRole('group', { name: /徴発/ })).not.toBeInTheDocument();
    });
  });

  // 「勝敗の理由を記録するまで集計は表示されない（Task 12: 判定汚染防止のための表示順序）」は
  // 反復7 段階1 で ExpeditionSummary.test.tsx の「振り返りを記録するまで結果とボタンは伏せる」へ移った。

  it('別のシードに挑むと、振り返りの欄と結果の鍵は次の遠征へ持ち越されない', () => {
    render(<AshenRampartGame />);
    startRunning();
    advanceUntilExpeditionEnds();
    submitExpeditionNote('1回目の記録');

    fireEvent.click(screen.getByRole('button', { name: '同じデッキで別のシードに挑む' }));
    fireEvent.click(screen.getByRole('button', { name: 'この構成で始める' }));
    advanceUntilExpeditionEnds();

    expect(screen.queryByRole('button', { name: COPY_BUTTON_NAME })).not.toBeInTheDocument();
    expect((screen.getByLabelText(/遠征の振り返りを記録する/) as HTMLTextAreaElement).value).toBe('');
  });

  it('結果画面の「説明をもう一度見る」でブリーフィングが出て、閉じると結果画面へ戻る', () => {
    render(<AshenRampartGame />);
    startRunning();
    advanceUntilExpeditionEnds();
    submitExpeditionNote();

    fireEvent.click(screen.getByRole('button', { name: '説明をもう一度見る' }));
    expect(screen.getByRole('button', { name: '開始' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: '開始' }));

    expect(screen.queryByRole('button', { name: '開始' })).not.toBeInTheDocument();
    // 記録済みの状態が残り、もう一度記録させない（expedition_note の重複を防ぐ）
    expect(screen.getByRole('button', { name: COPY_BUTTON_NAME })).toBeInTheDocument();
    expect(readExportedLog().events.filter((e) => e.kind === 'expedition_note')).toHaveLength(1);
  });

  it('結果画面から説明を開くと、下の結果画面は inert になり、閉じると外れる（設計書 §5）', () => {
    render(<AshenRampartGame />);
    startRunning();
    advanceUntilExpeditionEnds();
    submitExpeditionNote();
    expect(screen.getByTestId('ashen-rampart-expedition-summary').closest('[inert]')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: '説明をもう一度見る' }));
    expect(screen.getByTestId('ashen-rampart-start-overlay')).toBeInTheDocument();
    expect(screen.getByTestId('ashen-rampart-expedition-summary').closest('[inert]')).not.toBeNull();
    fireEvent.click(screen.getByRole('button', { name: '開始' }));
    expect(screen.getByTestId('ashen-rampart-expedition-summary').closest('[inert]')).toBeNull();
  });

  // ステージをまたいだ遷移（獲得後に新しい手札で始まるか・isFinalStage・StageView の
  // 再マウント）は ExpeditionView.test.tsx が StageView をスタブ化して決定的に検査する。
  // このファイルは無配置で進めるため、速攻型・重厚型のどちらのシード（1〜500 で探索
  // 済み）でも層1 を突破できず、ここではステージ1 止まりの決着しか作れない
  // （Fix Round 1 の探索結果）。
  it('遠征のステージ1 で stage_started と run_started が同じステージ番号で結び付く', () => {
    render(<AshenRampartGame />);
    startRunning(/速攻型 を読み込む/, '11');
    advanceUntilExpeditionEnds();

    const events = readExportedLog().events;
    const stages = events.filter((e) => e.kind === 'stage_started');
    const runs = events.filter((e) => e.kind === 'run_started');
    expect(stages.length).toBeGreaterThanOrEqual(1);
    expect(runs[0]).toMatchObject({
      stageIndex: 0,
      expeditionId: (stages[0] as { expeditionId: string }).expeditionId,
    });
  });

  it('置けないセルをクリックすると理由が盤面直下に出る', async () => {
    render(<AshenRampartGame />);
    startRunning(/速攻型 を読み込む/, '1');

    // 速攻型・seed:1 の初期手札3枚はいずれもコスト2以上（マナ2では払えない）か
    // 即時発動の術で盤面クリックを伴わないため、コスト0の魔力炉が手札に来るまで進める
    const hand = screen.getByRole('group', { name: '手札' });
    let reactorCard: HTMLElement | null = null;
    for (let advanced = 0; advanced < 300 && !reactorCard; advanced += 1) {
      // 反復2 で魔力炉が8枚になり、手札に同時に複数枚並ぶため先頭を取る
      // aria-label は Task 7 で「[役割 ]カード名 コスト…」になったため isHandButtonNameFor で探す
      reactorCard = within(hand).queryAllByRole('button', { name: isHandButtonNameFor('魔力炉') })[0] ?? null;
      if (reactorCard) break;
      act(() => {
        jest.advanceTimersByTime(TICK_INTERVAL_MS);
      });
    }
    expect(reactorCard).not.toBeNull();

    fireEvent.click(reactorCard!);
    // 経路セル（魔力炉は経路外にしか置けない。§7.5）をクリックする。北レーンの入口
    // （段階3 でシード 1 の層1 は本番の涸れ沢になった。入口の座標はそのマップから取る）
    const seed1Map = currentStage(startExpedition(PRESET_DECKS.swift!.cards, 1, createSeededRandom))!.map;
    const entrance = laneOf(seed1Map, 0)[0]!;
    const entranceCell = screen.getByTestId(`cell-${entrance.x}-${entrance.y}`);
    expect(entranceCell).toHaveAttribute('data-path', 'true');
    fireEvent.click(entranceCell);
    act(() => {
      jest.advanceTimersByTime(TICK_INTERVAL_MS);
    });

    const notice = await screen.findByText(/そこには置けない|次の設置まで|マナが足りない/);
    expect(notice).toBeVisible();

    // 拒否は「不便」であって砦が削られる「危険」ではないため、危険専用の色(danger系)を
    // 使ってはいけない。data-tone は BoardInfoSlot.tsx の REJECTION_NOTICE_TONE
    // 定数から色（color）と同時に導出されているため、この属性が 'opportunity' から
    // 'dangerText'/'danger' 系のトークン名に変わったときは、実際の色も同時に
    // danger 系へ変わっている（色だけを変えることは構造的にできない）。
    expect(notice).toHaveAttribute('data-tone', 'opportunity');
    expect(notice.getAttribute('data-tone')).not.toBe('danger');
    expect(notice.getAttribute('data-tone')).not.toBe('dangerText');
  });
});
