import React, { Suspense, lazy, useMemo } from 'react';
import { readFixedQuality } from '../quality';

export type BackdropScene = 'title' | 'titleCleared' | 'intro' | 'victory' | 'gameover' | 'timeout';

export interface BackdropProps {
  scene: BackdropScene;
  /** 物語の何行目か。カメラの動きを文に合わせる */
  step?: number;
}

const BackdropCanvas = lazy(() => import('./BackdropCanvas'));

/**
 * 背景の3Dを描けるか。題名や物語は文だけでも成り立つので、
 * GPU の無い環境では描かずに、軽さを優先する（?quality= で画質を決めてあれば描く）
 */
const canDrawBackdrop = (): boolean => {
  if (typeof WebGL2RenderingContext === 'undefined') return false;
  const options = { failIfMajorPerformanceCaveat: readFixedQuality(window.location.search) === undefined };
  const context = document.createElement('canvas').getContext('webgl2', options) as WebGL2RenderingContext | null;
  // 確かめるために作った分は、すぐに返す（同時に持てる数に上限がある）
  context?.getExtension('WEBGL_lose_context')?.loseContext();
  return context !== null;
};

/** 背景が描けなくても、題名や物語は出し続ける */
class BackdropBoundary extends React.Component<{ children: React.ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError = () => ({ failed: true });
  render() {
    return this.state.failed ? null : this.props.children;
  }
}

const FILL: React.CSSProperties = { position: 'absolute', inset: 0, pointerEvents: 'none' };

/** 題名と物語の後ろに置く、3Dの場面 */
export function Backdrop(props: BackdropProps) {
  const drawable = useMemo(canDrawBackdrop, []);
  if (!drawable) return null;
  return (
    <div style={FILL} aria-hidden="true">
      <BackdropBoundary>
        <Suspense fallback={null}><BackdropCanvas {...props} /></Suspense>
      </BackdropBoundary>
    </div>
  );
}
