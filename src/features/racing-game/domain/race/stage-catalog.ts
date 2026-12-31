// 8 ステージのカタログデータ
//
// 持ち時間とメダルの基準は、画面なしの走り（何も押さない・真ん中・内側）の実測から決めた。
//   GOLD   … 内側を攻めた走りの約 1.1 倍。真ん中を走るだけでは届かない
//   SILVER … 真ん中を走った走りの約 1.1 倍
//   時間の合計（initialTimeSec + 延長 × 4 個 × 周回数）… 何も押さない走りより短い（ステージ 1・2 を除く）
//   数値やコースを変えたら __tests__/integration/stage-balance.test.ts で確かめる。
// コース index は domain/track/course.ts の COURSES に対応:
//   0=Forest, 1=City, 2=Mountain, 3=Beach, 4=Night, 5=Snow, 6=Canyon, 7=Highway
//
// 周回数（lapsToClear）は難易度別に段階化:
//   easy=1 / normal=2 / hard=2 / extreme=3。
//   時間はどれも、全部の周を合わせた秒数。
// 分岐ステージの時間は a のコースのもので、b は timing に別に持つ。
// メイン 8 ステージ（通常ステージの courseIndex、分岐ステージは branch.a）は
//   全て異なるコースを使う（フィードバック「全く同じコースがつまらない」対応）。

import type { Stage, StageId } from './stage';
import { assertValidStage } from './stage';

const STAGES: readonly Stage[] = [
  {
    id: 1,
    title: 'FOREST CALLING',
    numberLabel: 'STAGE 1',
    intro: '霧の向こうで、東の空がうっすらと白んでいる。',
    courseIndex: 0,
    difficulty: 'easy',
    initialTimeSec: 16,
    checkpointBonusSec: 2,
    goldRankTimeSec: 11.9,
    silverRankTimeSec: 13.4,
    lapsToClear: 1,
  },
  {
    id: 2,
    title: 'BEACHSIDE RALLY',
    numberLabel: 'STAGE 2',
    intro: '潮風が頬を撫でた。朝の光が砂を金色に染めていく。',
    courseIndex: 3,
    difficulty: 'easy',
    initialTimeSec: 15,
    checkpointBonusSec: 2,
    goldRankTimeSec: 10.4,
    silverRankTimeSec: 11.8,
    lapsToClear: 1,
  },
  {
    id: 3,
    title: 'NEON STREET',
    numberLabel: 'STAGE 3',
    intro: '街の灯りが滲む。夜明け前のネオンは、いつも少しだけ眩しい。',
    branch: {
      a: { label: '大通りルート', courseIndex: 1 },  // City
      b: {
        label: '路地裏ショート',
        courseIndex: 4,  // Night（夜の路地裏）
        timing: { initialTimeSec: 18, checkpointBonusSec: 2, goldRankTimeSec: 23, silverRankTimeSec: 27.5 },
      },
    },
    difficulty: 'normal',
    initialTimeSec: 21,
    checkpointBonusSec: 2,
    goldRankTimeSec: 25.5,
    silverRankTimeSec: 30,
    lapsToClear: 2,
  },
  {
    id: 4,
    title: 'MOUNTAIN PASS',
    numberLabel: 'STAGE 4',
    intro: '稜線の影が長く伸びる。光と闇の境界を縫って走る。',
    courseIndex: 2,  // Mountain
    difficulty: 'normal',
    initialTimeSec: 16.5,
    checkpointBonusSec: 2,
    goldRankTimeSec: 23,
    silverRankTimeSec: 27,
    lapsToClear: 2,
  },
  {
    id: 5,
    title: 'WHITE OUT',
    numberLabel: 'STAGE 5',
    intro: '雪の白が視界を覆う。夜明けの色は、ここではまだ見えない。',
    branch: {
      a: { label: '凍結ロング', courseIndex: 5 },  // Snow
      b: {
        label: '海岸ショート',
        courseIndex: 3,  // Beach（雪の無い短い道）
        timing: { initialTimeSec: 9, checkpointBonusSec: 2, goldRankTimeSec: 20.5, silverRankTimeSec: 23 },
      },
    },
    difficulty: 'hard',
    initialTimeSec: 19,
    checkpointBonusSec: 2,
    goldRankTimeSec: 30.5,
    silverRankTimeSec: 33,
    lapsToClear: 2,
  },
  {
    id: 6,
    title: 'MIDNIGHT CHASE',
    numberLabel: 'STAGE 6',
    intro: '星はまだ落ちない。夜の底をエンジンの音だけが切り裂く。',
    courseIndex: 4,  // Night
    difficulty: 'hard',
    initialTimeSec: 16,
    checkpointBonusSec: 2,
    goldRankTimeSec: 23,
    silverRankTimeSec: 27.5,
    lapsToClear: 2,
  },
  {
    id: 7,
    title: 'GRAND PRIX FINAL',
    numberLabel: 'STAGE 7',
    intro: '空の端がわずかに白んだ。決着は、夜が明けるまでに。',
    // Stage 7 は専用コース「キャニオン」（index 6）。
    courseIndex: 6,  // Canyon（専用）
    difficulty: 'extreme',
    initialTimeSec: 15.5,
    checkpointBonusSec: 2,
    goldRankTimeSec: 32,
    silverRankTimeSec: 37,
    lapsToClear: 3,
  },
  {
    id: 8,
    title: 'OVERDRIVE',
    numberLabel: 'STAGE 8',
    intro: '夜明けまで、あとひと走りだ。',
    branch: {
      a: { label: '標準ルート', courseIndex: 7 },  // Highway（専用）
      b: {
        label: '峡谷ルート',
        courseIndex: 6,  // Canyon を流用
        timing: { initialTimeSec: 15.5, checkpointBonusSec: 2, goldRankTimeSec: 32, silverRankTimeSec: 37 },
      },
    },
    difficulty: 'extreme',
    initialTimeSec: 17.5,
    checkpointBonusSec: 2,
    goldRankTimeSec: 35.5,
    silverRankTimeSec: 39,
    lapsToClear: 3,
  },
];

// ロード時に全ステージの不変条件を検証
STAGES.forEach(assertValidStage);

const STAGE_BY_ID: ReadonlyMap<StageId, Stage> = new Map(STAGES.map((s) => [s.id, s]));

/** ステージ ID から Stage を取得 */
export const getStage = (id: StageId): Stage => {
  const stage = STAGE_BY_ID.get(id);
  if (!stage) throw new Error(`Stage not found: ${id}`);
  return stage;
};

/** 次のステージを取得（ステージ 8 の次は undefined） */
export const getNextStage = (id: StageId): Stage | undefined => {
  if (id >= 8) return undefined;
  return getStage((id + 1) as StageId);
};

/** 全ステージのリスト */
export const getAllStages = (): readonly Stage[] => STAGES;
