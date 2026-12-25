import { countSafeCells, findSurvivalRoute, solveBestScore, solveNight, solveNightSteps } from './solver';
import { ALL_ACTIONS } from './choices';
import { createBoarHour } from './hour-board';
import type { HourBoard } from './hour-board';
import { generateBoarHour, generateHour } from './generate';
import { HOUR_IDS } from './rules';
import { NO_CHARMS, STARTING_CHARMS, createInitialState, resolveTurn } from './turn';
import type { GameState, PlayerAction } from './turn';
import { FIXED_BOAR_HOUR, playActions } from '../test-helpers';

// 鬼が開始位置 (3,3) の行をまっすぐ歩き、1手目には隣の列まで来ている。逃げ場はある
const CROSSING_START = createBoarHour(
  [6, 5, 4, 3, 2, 1, 0].map((x) => ({ x, y: 3 })),
  [0, 1, 2, 3]
);

// 開始位置の四方と自分のマスが、1手目からずっと危険になる盤面（鬼が開始位置の隣を行き来する）
const NO_ESCAPE = {
  ...createBoarHour([{ x: 3, y: 2 }, { x: 3, y: 3 }], [0, 1, 2, 3]),
  turnLimit: 1,
};

// ---- 総当たり（1手の解決をそのまま使って、すべての手順を試す）。探索の答え合わせに使う ----

const SONG_ACTIONS: ReadonlyArray<PlayerAction> = ALL_ACTIONS.map((action) => ({ ...action, song: true }));

// state から先で取れる最高の最終得点。生き延びられなければ -1
const bruteForceFrom = (boards: ReadonlyArray<HourBoard>, hourIndex: number, state: GameState): number =>
  [...ALL_ACTIONS, ...(state.charms.song > 0 ? SONG_ACTIONS : [])].reduce((best, action) => {
    const result = resolveTurn(boards[hourIndex], state, action);
    if (!result.ok || result.value.status === 'caught') return best;
    const after = result.value;
    if (after.status === 'playing') return Math.max(best, bruteForceFrom(boards, hourIndex, after));
    if (hourIndex + 1 === boards.length) return Math.max(best, after.score);
    const next = createInitialState(boards[hourIndex + 1], after.charms, { score: after.score, memorized: after.memorized });
    return Math.max(best, bruteForceFrom(boards, hourIndex + 1, next));
  }, -1);

const bruteForce = (boards: ReadonlyArray<HourBoard>): number => bruteForceFrom(boards, 0, createInitialState(boards[0]));

// 最初の turnLimit 手だけに縮めた盤面（総当たりできる大きさにする）
const shorten = (board: HourBoard, turnLimit: number): HourBoard => ({ ...board, turnLimit });

// 探索の手順を、1手の解決で打ち直したときの最終得点
const replayNight = (boards: ReadonlyArray<HourBoard>, routes: ReadonlyArray<ReadonlyArray<PlayerAction>>): number | undefined =>
  boards.reduce<GameState | undefined>((previous, board, hourIndex) => {
    if (hourIndex > 0 && previous?.status !== 'survived') return undefined;
    const start = previous
      ? createInitialState(board, previous.charms, { score: previous.score, memorized: previous.memorized })
      : createInitialState(board);
    return routes[hourIndex].reduce((state, action) => {
      const result = resolveTurn(board, state, action);
      return result.ok ? result.value : state;
    }, start);
  }, undefined)?.score;

const CHECK_SEEDS = [1, 2, 3, 4];

// 刻ごとに、縮めた盤面（7手。寅の刻は朝日が差す最後の3手を含む）で、総当たりと探索の両方を求めておく
const SINGLE_HOUR_CHECKS = HOUR_IDS.flatMap((hour) =>
  CHECK_SEEDS.map((seed) => {
    const board = shorten(generateHour(seed, hour).board, 7);
    return { hour, seed, expected: bruteForce([board]), solved: solveBestScore(board)?.score ?? -1 };
  })
);

// 2つの刻を続けた盤面（4手＋4手）。見覚えた種と御札の持ち越しを確かめる
const TWO_HOUR_CHECKS = [
  ['boar', 'rat'],
  ['rat', 'ox'],
  ['ox', 'tiger'],
].map(([first, second]) => {
  const boards = [first, second].map((hour) => shorten(generateHour(3, hour as (typeof HOUR_IDS)[number]).board, 4));
  const solved = solveNight(boards);
  return { hours: `${first}+${second}`, expected: bruteForce(boards), solved: solved?.score ?? -1, replayed: solved ? replayNight(boards, solved.routes) : -1 };
});

// 送り狼と天狗がすぐそばにいて、歌ももらえる小さな盤面（8手）
const OKAMI_ONLY: HourBoard = {
  ...shorten(generateHour(1, 'ox').board, 8),
  terrainAt: () => 'ground',
  path: [6, 5, 4, 3, 2, 1, 0].map((x) => ({ x, y: 2 })),
  members: [
    { yokai: 'kasa', delay: 0 },
    { yokai: 'kitsune', delay: 2 },
  ],
};

describe('solver（生還できる手順と最善点の探索）', () => {
  describe('findSurvivalRoute', () => {
    it('見つかった手順は、御札なしで実際に打っても最後まで生き延びる', () => {
      const route = findSurvivalRoute(FIXED_BOAR_HOUR);

      expect(route).toHaveLength(12);
      expect(playActions(FIXED_BOAR_HOUR, route ?? [], NO_CHARMS)).toMatchObject({ step: 12, status: 'survived' });
    });

    it('行列が開始位置を通る盤面でも、よける手順を見つける', () => {
      const route = findSurvivalRoute(CROSSING_START);

      expect(playActions(CROSSING_START, route ?? [], NO_CHARMS)).toMatchObject({ status: 'survived' });
    });

    it('どう動いても見つかる盤面では、御札なしの手順がない', () => {
      expect(findSurvivalRoute(NO_ESCAPE)).toBeUndefined();
    });
  });

  describe('solveBestScore', () => {
    it('御札を使わないときの、固定の盤面の最善点は 410 点である', () => {
      expect(solveBestScore(FIXED_BOAR_HOUR, 'without-charms')?.score).toBe(410);
    });

    it('御札を使わない最善の手順を実際に打つと、同じ得点で生き延びる', () => {
      const best = solveBestScore(FIXED_BOAR_HOUR, 'without-charms');

      expect(playActions(FIXED_BOAR_HOUR, best?.route ?? [], NO_CHARMS)).toMatchObject({ status: 'survived', score: 410 });
    });

    it('御札を使えるとき（襟の守り1枚から始める）の最善点は、使わないときより高い', () => {
      const best = solveBestScore(FIXED_BOAR_HOUR);

      expect(best?.score).toBeGreaterThan(410);
      expect(best?.route.some((action) => action.song === true)).toBe(true);
    });

    it('御札を使える最善の手順には、歌いながら鬼を見覚える手が入る', () => {
      const best = solveBestScore(FIXED_BOAR_HOUR);

      expect(playActions(FIXED_BOAR_HOUR, best?.route ?? []).memorized).toContain('oni');
    });

    it.each([
      ['御札を使える', 'with-charms', STARTING_CHARMS],
      ['御札を使わない', 'without-charms', NO_CHARMS],
    ] as const)('生成した盤面でも、%sときの最善の手順を打った得点が最善点と一致する（1手の解決と探索が食い違わない）', (_name, mode, charms) => {
      const mismatches = Array.from({ length: 60 }, (_, index) => generateBoarHour(index + 1).board).filter((board) => {
        const best = solveBestScore(board, mode);
        const played = best ? playActions(board, best.route, charms) : undefined;
        return best !== undefined && (played?.status !== 'survived' || played.score !== best.score);
      });

      expect(mismatches).toEqual([]);
    });

    it('どう動いても見つかる盤面でも、襟の守りがあれば生き延びられる', () => {
      expect(solveBestScore(NO_ESCAPE)?.score).toBe(50);
      expect(solveBestScore(NO_ESCAPE, 'without-charms')).toBeUndefined();
    });

    it('御札を使わずに生還できる手順があるかどうかは、findSurvivalRoute と一致する', () => {
      const boards = Array.from({ length: 60 }, (_, index) => generateBoarHour(index + 1).board);

      expect(boards.map((board) => solveBestScore(board, 'without-charms') !== undefined)).toEqual(
        boards.map((board) => findSurvivalRoute(board) !== undefined)
      );
    });
  });

  describe('総当たりとの答え合わせ', () => {
    it.each(SINGLE_HOUR_CHECKS)('$hour の刻、シード $seed（最初の7手）: 最善点が総当たりと一致する', ({ expected, solved }) => {
      expect(solved).toBe(expected);
    });

    it.each(TWO_HOUR_CHECKS)('$hours（4手ずつ）: 持ち越しを含めた最善点が総当たりと一致し、手順を打ち直しても同じ', ({ expected, solved, replayed }) => {
      expect(solved).toBe(expected);
      expect(replayed).toBe(expected);
    });

    it('送り狼のいる小さな盤面（8手）でも、総当たりと一致する', () => {
      expect(solveBestScore(OKAMI_ONLY)?.score).toBe(bruteForce([OKAMI_ONLY]));
    });
  });

  describe('送り狼のいる盤面', () => {
    // 行列がいないので、危険は「待機を2手続けること」だけ
    const alone: HourBoard = { ...OKAMI_ONLY, members: [], path: [] };

    it('御札なしで生還できる手順は、待機を2手続けない', () => {
      const route = findSurvivalRoute(alone) ?? [];

      expect(playActions(alone, route, NO_CHARMS).status).toBe('survived');
    });

    it('最善は、1度待機して狼を見覚える（新しい種の 100 点と、刻の 50 点）', () => {
      expect(solveBestScore(alone, 'without-charms')?.score).toBe(150);
    });
  });

  describe('solveNight（刻を通した最善点）', () => {
    it('刻が1つなら、solveBestScore と同じ', () => {
      const night = solveNight([FIXED_BOAR_HOUR]);

      expect(night?.score).toBe(solveBestScore(FIXED_BOAR_HOUR)?.score);
      expect(night?.routes).toHaveLength(1);
    });

    it('前の刻で見覚えた種は次の刻で 10 点にしかならないので、通しの最善点は、刻ごとの最善点の合計より低い', () => {
      const night = solveNight([FIXED_BOAR_HOUR, FIXED_BOAR_HOUR]);
      const single = solveBestScore(FIXED_BOAR_HOUR)?.score ?? 0;

      expect(night?.score).toBeGreaterThan(single);
      expect(night?.score).toBeLessThan(single * 2);
      expect(night?.routes.map((route) => route.length)).toEqual([12, 12]);
    });

    it('どこかの刻で生き延びられなければ undefined', () => {
      expect(solveNight([FIXED_BOAR_HOUR, { ...NO_ESCAPE, turnLimit: 2 }], 'without-charms')).toBeUndefined();
    });
  });

  describe('solveNightSteps（小分けに進める探索）', () => {
    const runInSlices = (boards: Parameters<typeof solveNightSteps>[0], mode?: Parameters<typeof solveNightSteps>[1]) => {
      const steps = solveNightSteps(boards, mode);
      let slices = 0;
      let result = steps.next();
      while (!result.done) {
        slices += 1;
        result = steps.next();
      }
      return { slices, value: result.value };
    };

    it('最後まで進めた答えは、solveNight と同じ（得点・手順・調べた状態の数）', () => {
      const boards = [FIXED_BOAR_HOUR, FIXED_BOAR_HOUR];

      expect(runInSlices(boards).value).toEqual(solveNight(boards));
      expect(runInSlices(boards, 'without-charms').value).toEqual(solveNight(boards, 'without-charms'));
    });

    it('1手ぶん広げるごとに、少なくとも1度は区切る（2刻・24手なら24回以上）', () => {
      expect(runInSlices([FIXED_BOAR_HOUR, FIXED_BOAR_HOUR]).slices).toBeGreaterThanOrEqual(24);
    });

    it('途中でやめても、別の計算には影響しない', () => {
      const abandoned = solveNightSteps([FIXED_BOAR_HOUR]);
      abandoned.next();
      abandoned.next();

      expect(runInSlices([FIXED_BOAR_HOUR]).value).toEqual(solveNight([FIXED_BOAR_HOUR]));
    });

    it('生き延びられない夜は、undefined で終わる', () => {
      expect(runInSlices([FIXED_BOAR_HOUR, { ...NO_ESCAPE, turnLimit: 2 }], 'without-charms').value).toBeUndefined();
    });
  });

  describe('countSafeCells', () => {
    it('1手目から最後の手まで、手番ごとの安全なマスの数を返す', () => {
      const counts = countSafeCells(FIXED_BOAR_HOUR);

      expect(counts).toHaveLength(12);
      // 1手目: 入れる42マスのうち、鬼 (5,2) の周囲9マスが危険
      expect(counts[0]).toBe(42 - 9);
    });
  });
});
