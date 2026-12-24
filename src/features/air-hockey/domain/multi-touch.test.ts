/**
 * マルチタッチ入力のコアロジックテスト
 * 2P モード（上下2分割）と 2v2 モード（4分割ゾーン）の両方を検証する
 */
import {
  createMultiTouchState,
  processTouchStart,
  processTouchMove,
  processTouchEnd,
} from './multi-touch';
import { CONSTANTS } from './constants';

const { WIDTH: W, HEIGHT: H } = CONSTANTS.CANVAS;
const MR = CONSTANTS.SIZES.MALLET;

// テスト用ヘルパー: Canvas 座標に変換済みの位置を指定
const canvasPos = (x: number, y: number) => ({ canvasX: x, canvasY: y });

// 各ゾーンの代表座標
const BOTTOM_LEFT = canvasPos(W / 4, H * 0.75);   // player1
const BOTTOM_RIGHT = canvasPos(W * 3 / 4, H * 0.75); // player2（2v2 時）
const TOP_LEFT = canvasPos(W / 4, H * 0.25);      // player3（2v2 時）/ player2（2P 時）
const TOP_RIGHT = canvasPos(W * 3 / 4, H * 0.25); // player4（2v2 時）/ player2（2P 時）

const IS_4ZONE = true;

describe('createMultiTouchState', () => {
  it('初期状態では全プレイヤーのタッチが未追跡である', () => {
    const state = createMultiTouchState();
    expect(state.player1TouchId).toBeUndefined();
    expect(state.player2TouchId).toBeUndefined();
    expect(state.player3TouchId).toBeUndefined();
    expect(state.player4TouchId).toBeUndefined();
    expect(state.player1Position).toBeUndefined();
    expect(state.player2Position).toBeUndefined();
    expect(state.player3Position).toBeUndefined();
    expect(state.player4Position).toBeUndefined();
  });
});

describe('processTouchStart（2v2: is4Zone=true）', () => {
  it('左下タッチで player1 が追跡される', () => {
    const state = createMultiTouchState();
    const result = processTouchStart(state, 1, BOTTOM_LEFT, CONSTANTS, IS_4ZONE);

    expect(result.player1TouchId).toBe(1);
    expect(result.player1Position).toBeDefined();
    expect(result.player2TouchId).toBeUndefined();
  });

  it('右上タッチで player4 が追跡される', () => {
    const state = createMultiTouchState();
    const result = processTouchStart(state, 2, TOP_RIGHT, CONSTANTS, IS_4ZONE);

    expect(result.player4TouchId).toBe(2);
    expect(result.player4Position).toBeDefined();
    expect(result.player1TouchId).toBeUndefined();
  });

  it('4つ同時にタッチできる', () => {
    let state = createMultiTouchState();
    state = processTouchStart(state, 1, BOTTOM_LEFT, CONSTANTS, IS_4ZONE);
    state = processTouchStart(state, 2, BOTTOM_RIGHT, CONSTANTS, IS_4ZONE);
    state = processTouchStart(state, 3, TOP_LEFT, CONSTANTS, IS_4ZONE);
    state = processTouchStart(state, 4, TOP_RIGHT, CONSTANTS, IS_4ZONE);

    expect(state.player1TouchId).toBe(1);
    expect(state.player2TouchId).toBe(2);
    expect(state.player3TouchId).toBe(3);
    expect(state.player4TouchId).toBe(4);
  });

  it('同じゾーンの 2 番目のタッチは無視される', () => {
    let state = createMultiTouchState();
    state = processTouchStart(state, 1, BOTTOM_LEFT, CONSTANTS, IS_4ZONE);
    state = processTouchStart(state, 3, canvasPos(W / 4, H * 0.8), CONSTANTS, IS_4ZONE);

    expect(state.player1TouchId).toBe(1);
  });

  it('player1 の位置が下半分にクランプされる', () => {
    const state = createMultiTouchState();
    const result = processTouchStart(state, 1, BOTTOM_LEFT, CONSTANTS, IS_4ZONE);

    expect(result.player1Position!.y).toBeGreaterThanOrEqual(H / 2 + MR + 10);
    expect(result.player1Position!.y).toBeLessThanOrEqual(H - MR - 5);
  });

  it('player3 の位置が上半分にクランプされる', () => {
    const state = createMultiTouchState();
    const result = processTouchStart(state, 2, TOP_LEFT, CONSTANTS, IS_4ZONE);

    expect(result.player3Position!.y).toBeGreaterThanOrEqual(MR + 5);
    expect(result.player3Position!.y).toBeLessThanOrEqual(H / 2 - MR - 10);
  });
});

describe('processTouchStart（2P: is4Zone=false）', () => {
  it('下半分タッチは player1 に割り当てられる', () => {
    const state = createMultiTouchState();
    const result = processTouchStart(state, 1, canvasPos(W / 2, H * 0.75), CONSTANTS);

    expect(result.player1TouchId).toBe(1);
    expect(result.player1Position).toBeDefined();
  });

  it('上半分タッチは player2 に割り当てられる', () => {
    const state = createMultiTouchState();
    const result = processTouchStart(state, 2, canvasPos(W / 2, H * 0.25), CONSTANTS);

    expect(result.player2TouchId).toBe(2);
    expect(result.player2Position).toBeDefined();
  });

  it('右下タッチも player1（上下分割のみ判定）', () => {
    const state = createMultiTouchState();
    const result = processTouchStart(state, 1, BOTTOM_RIGHT, CONSTANTS);

    expect(result.player1TouchId).toBe(1);
    expect(result.player2TouchId).toBeUndefined();
  });

  it('両方同時にタッチできる', () => {
    let state = createMultiTouchState();
    state = processTouchStart(state, 1, canvasPos(W / 2, H * 0.75), CONSTANTS);
    state = processTouchStart(state, 2, canvasPos(W / 2, H * 0.25), CONSTANTS);

    expect(state.player1TouchId).toBe(1);
    expect(state.player2TouchId).toBe(2);
  });
});

describe('processTouchMove', () => {
  it('追跡中の player1 タッチを移動すると位置が更新される', () => {
    let state = createMultiTouchState();
    state = processTouchStart(state, 1, BOTTOM_LEFT, CONSTANTS, IS_4ZONE);
    const result = processTouchMove(state, 1, canvasPos(200, H * 0.8), CONSTANTS);

    expect(result.player1Position!.x).toBeCloseTo(200, 0);
  });

  it('追跡中の player3 タッチを移動すると位置が更新される', () => {
    let state = createMultiTouchState();
    state = processTouchStart(state, 2, TOP_LEFT, CONSTANTS, IS_4ZONE);
    const result = processTouchMove(state, 2, canvasPos(100, H * 0.2), CONSTANTS);

    expect(result.player3Position!.x).toBeCloseTo(100, 0);
  });

  it('追跡していないタッチ ID の移動は無視される', () => {
    let state = createMultiTouchState();
    state = processTouchStart(state, 1, BOTTOM_LEFT, CONSTANTS, IS_4ZONE);
    const result = processTouchMove(state, 99, canvasPos(100, 100), CONSTANTS);

    expect(result).toBe(state);
  });
});

describe('processTouchEnd', () => {
  it('player1 のタッチ終了で位置がクリアされる', () => {
    let state = createMultiTouchState();
    state = processTouchStart(state, 1, BOTTOM_LEFT, CONSTANTS, IS_4ZONE);
    const result = processTouchEnd(state, 1);

    expect(result.player1TouchId).toBeUndefined();
    expect(result.player1Position).toBeUndefined();
  });

  it('player3 のタッチ終了で位置がクリアされる', () => {
    let state = createMultiTouchState();
    state = processTouchStart(state, 2, TOP_LEFT, CONSTANTS, IS_4ZONE);
    const result = processTouchEnd(state, 2);

    expect(result.player3TouchId).toBeUndefined();
    expect(result.player3Position).toBeUndefined();
  });

  it('一方のタッチ終了で他方は影響を受けない', () => {
    let state = createMultiTouchState();
    state = processTouchStart(state, 1, BOTTOM_LEFT, CONSTANTS, IS_4ZONE);
    state = processTouchStart(state, 2, TOP_LEFT, CONSTANTS, IS_4ZONE);
    const result = processTouchEnd(state, 1);

    expect(result.player1TouchId).toBeUndefined();
    expect(result.player3TouchId).toBe(2);
    expect(result.player3Position).toBeDefined();
  });

  it('追跡していないタッチ ID の終了は無視される', () => {
    const state = createMultiTouchState();
    const result = processTouchEnd(state, 99);

    expect(result).toBe(state);
  });
});

describe('プレイヤーの現在位置', () => {
  it('player1 の現在位置を取得できる', () => {
    let state = createMultiTouchState();
    state = processTouchStart(state, 1, canvasPos(200, H * 0.75), CONSTANTS);

    const pos = state.player1Position;
    expect(pos).toBeDefined();
    expect(pos!.x).toBeCloseTo(200, 0);
  });

  it('player2 の現在位置を取得できる（2P モード: 上半分タッチ）', () => {
    let state = createMultiTouchState();
    state = processTouchStart(state, 2, canvasPos(100, H * 0.3), CONSTANTS);

    const pos = state.player2Position;
    expect(pos).toBeDefined();
    expect(pos!.x).toBeCloseTo(100, 0);
  });

  it('タッチしていない場合は undefined を返す', () => {
    const state = createMultiTouchState();
    expect(state.player1Position).toBeUndefined();
    expect(state.player2Position).toBeUndefined();
    expect(state.player3Position).toBeUndefined();
    expect(state.player4Position).toBeUndefined();
  });
});

describe('マルチタッチ4タッチ対応（2v2 モード: is4Zone=true）', () => {
  it('4つのタッチを同時追跡できる', () => {
    let state = createMultiTouchState();

    state = processTouchStart(state, 1, { canvasX: W / 4, canvasY: H * 3 / 4 }, CONSTANTS, IS_4ZONE);
    state = processTouchStart(state, 2, { canvasX: W * 3 / 4, canvasY: H * 3 / 4 }, CONSTANTS, IS_4ZONE);
    state = processTouchStart(state, 3, { canvasX: W / 4, canvasY: H / 4 }, CONSTANTS, IS_4ZONE);
    state = processTouchStart(state, 4, { canvasX: W * 3 / 4, canvasY: H / 4 }, CONSTANTS, IS_4ZONE);

    expect(state.player1Position).toBeDefined();
    expect(state.player2Position).toBeDefined();
    expect(state.player3Position).toBeDefined();
    expect(state.player4Position).toBeDefined();
  });

  it('4分割ゾーン判定: 左下タッチは player1 に割り当て', () => {
    let state = createMultiTouchState();
    state = processTouchStart(state, 1, { canvasX: W / 4, canvasY: H * 3 / 4 }, CONSTANTS, IS_4ZONE);
    expect(state.player1Position).toBeDefined();
    expect(state.player2Position).toBeUndefined();
  });

  it('4分割ゾーン判定: 右下タッチは player2 に割り当て', () => {
    let state = createMultiTouchState();
    state = processTouchStart(state, 1, { canvasX: W * 3 / 4, canvasY: H * 3 / 4 }, CONSTANTS, IS_4ZONE);
    expect(state.player2Position).toBeDefined();
    expect(state.player1Position).toBeUndefined();
  });

  it('4分割ゾーン判定: 左上タッチは player3 に割り当て', () => {
    let state = createMultiTouchState();
    state = processTouchStart(state, 1, { canvasX: W / 4, canvasY: H / 4 }, CONSTANTS, IS_4ZONE);
    expect(state.player3Position).toBeDefined();
  });

  it('4分割ゾーン判定: 右上タッチは player4 に割り当て', () => {
    let state = createMultiTouchState();
    state = processTouchStart(state, 1, { canvasX: W * 3 / 4, canvasY: H / 4 }, CONSTANTS, IS_4ZONE);
    expect(state.player4Position).toBeDefined();
  });

  it('タッチ移動で位置が更新される（player3）', () => {
    let state = createMultiTouchState();
    state = processTouchStart(state, 3, { canvasX: W / 4, canvasY: H / 4 }, CONSTANTS, IS_4ZONE);
    state = processTouchMove(state, 3, { canvasX: W / 4 + 10, canvasY: H / 4 + 10 }, CONSTANTS);
    const pos = state.player3Position;
    expect(pos).toBeDefined();
  });

  it('タッチ終了でプレイヤーが解放される（player4）', () => {
    let state = createMultiTouchState();
    state = processTouchStart(state, 4, { canvasX: W * 3 / 4, canvasY: H / 4 }, CONSTANTS, IS_4ZONE);
    expect(state.player4Position).toBeDefined();
    state = processTouchEnd(state, 4);
    expect(state.player4Position).toBeUndefined();
  });
});

describe('2P モード互換（is4Zone=false: デフォルト）', () => {
  it('下半分タッチは player1、上半分タッチは player2 に割り当て', () => {
    let state = createMultiTouchState();
    // is4Zone 未指定（デフォルト false）→ 上下2分割
    state = processTouchStart(state, 1, { canvasX: W / 2, canvasY: H * 3 / 4 }, CONSTANTS);
    expect(state.player1Position).toBeDefined();
    state = processTouchStart(state, 2, { canvasX: W / 2, canvasY: H / 4 }, CONSTANTS);
    expect(state.player2Position).toBeDefined();
  });

  it('画面中央の左右どちらにタッチしても上下のみで判定される', () => {
    let state = createMultiTouchState();
    // 右下 → 2P モードでは player1（下半分）
    state = processTouchStart(state, 1, { canvasX: W * 3 / 4, canvasY: H * 3 / 4 }, CONSTANTS);
    expect(state.player1Position).toBeDefined();
    expect(state.player2Position).toBeUndefined();
  });
});
