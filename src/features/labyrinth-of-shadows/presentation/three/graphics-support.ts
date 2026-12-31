/** 3Dを描く力があるかを、実際に描画の口を作って確かめる */

const canCreateContext = (failIfMajorPerformanceCaveat: boolean): boolean => {
  if (typeof WebGL2RenderingContext === 'undefined') return false;
  const context = document.createElement('canvas')
    .getContext('webgl2', { failIfMajorPerformanceCaveat }) as WebGL2RenderingContext | null;
  // 確かめるために作った分は、すぐに返す（同時に持てる数に上限がある）
  context?.getExtension('WEBGL_lose_context')?.loseContext();
  return context !== null;
};

/** 遅くても、3Dを描けるか */
export const canDraw3D = (): boolean => canCreateContext(false);

/** GPU で描けるか。false なら、描けたとしても CPU での代わりの描画になる */
export const hasGpu = (): boolean => canCreateContext(true);
