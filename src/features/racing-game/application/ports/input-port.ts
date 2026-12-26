// 入力ポートインターフェース

/** プレイヤー入力状態 */
export interface InputState {
  readonly left: boolean;
  readonly right: boolean;
  readonly handbrake: boolean;
}

/** ドラフト UI 入力 */
export interface DraftInput {
  readonly left: boolean;
  readonly right: boolean;
  readonly confirm: boolean;
}

export interface InputPort {
  /** 現在の入力状態を取得 */
  getPlayerInput(playerIndex: number): InputState;
  /** ドラフト UI 用の入力を取得 */
  getDraftInput(playerIndex: number): DraftInput;
  /** 入力状態のリセット */
  clearDraftInput(playerIndex: number, action: string): void;
}

/** タッチ用のボタン（左・右・ドリフト）を押しているか。2人対戦では P1 だけが使う */
export interface TouchState {
  L: boolean;
  R: boolean;
  D: boolean;
}

export type TouchButtonId = keyof TouchState;
