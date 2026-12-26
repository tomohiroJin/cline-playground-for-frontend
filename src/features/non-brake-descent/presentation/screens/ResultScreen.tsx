/**
 * リザルト画面コンポーネント
 *
 * ゲームオーバー + クリア共通のリザルト表示。クリア直後は脱出の演出を先に見せる。
 */
import React from 'react';
import { ResultPanel } from '../renderers/ResultPanel';
import type { ResultPanelProps } from '../renderers/ResultPanel';
import { ClearAnimation } from '../renderers/UiOverlays';
import type { ClearAnim } from '../../domain/types';

interface ResultScreenProps extends Omit<ResultPanelProps, 'frame'> {
  readonly clearAnim: ClearAnim;
}

/** リザルト画面（ゲームオーバー・クリア共通） */
export const ResultScreen: React.FC<ResultScreenProps> = ({ clearAnim, ...panel }) =>
  panel.isClear && clearAnim.phase === 1 ? (
    <ClearAnimation frame={clearAnim.frame} />
  ) : (
    <ResultPanel {...panel} frame={clearAnim.frame} />
  );
