/**
 * 評価に応じた、リリースの結末（純粋関数）
 */

/** 結果画面に出す結末 */
export interface ReleaseOutcome {
  /** リリースできたか */
  released: boolean;
  title: string;
  detail: string;
}

/** 最も低い評価ではリリースを延期し、それ以外はリリースする */
export function getReleaseOutcome(grade: string): ReleaseOutcome {
  return grade === 'D'
    ? { released: false, title: 'リリース延期', detail: '次のスプリントで立て直そう' }
    : { released: true, title: 'BUILD SUCCESS', detail: 'Release v1.0.0' };
}
