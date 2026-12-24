// 自由対戦のカード選択のキー入力

/** キー入力マッピング */
export const mapDraftInput = (
  keys: Record<string, boolean>,
  playerIndex: number,
  mode: string,
): { left: boolean; right: boolean; confirm: boolean } => {
  if (playerIndex === 0) {
    return {
      left: !!(keys.a || keys.A || (mode === 'cpu' && keys.ArrowLeft)),
      right: !!(keys.d || keys.D || (mode === 'cpu' && keys.ArrowRight)),
      confirm: !!(keys.w || keys.W || (mode === 'cpu' && (keys.Enter || keys[' ']))),
    };
  }
  return {
    left: !!keys.ArrowLeft,
    right: !!keys.ArrowRight,
    confirm: !!keys.Enter,
  };
};

/** キー状態クリア（渡された keys を書き換える） */
export const clearDraftKeys = (
  keys: Record<string, boolean>,
  playerIndex: number,
  _mode: string,
  action: 'left' | 'right' | 'confirm',
): void => {
  if (playerIndex === 0) {
    if (action === 'left') { keys.a = false; keys.A = false; keys.ArrowLeft = false; }
    else if (action === 'right') { keys.d = false; keys.D = false; keys.ArrowRight = false; }
    else { keys.w = false; keys.W = false; keys.Enter = false; keys[' '] = false; }
  } else {
    if (action === 'left') keys.ArrowLeft = false;
    else if (action === 'right') keys.ArrowRight = false;
    else keys.Enter = false;
  }
};
