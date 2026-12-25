import { adoptBoarHour, adoptNight } from './evaluate';
import { solveNight } from './solver';
import { createInitialState, resolveTurn } from './turn';
import type { GameState, PlayerAction } from './turn';
import { FIXED_BOAR_HOUR, hashState, playSequence, toActions, toSequence } from '../test-helpers';

// シード 20261225 の四刻: 刻・道筋の型・その刻だけを遊んだときの最善点
const NIGHT_BOARDS = [
  ['boar', 'tee', 530],
  ['rat', 'ell', 640],
  ['ox', 'cross', 930],
  ['tiger', 'ell', 1100],
];

// 四刻を通した最善（2310 点）の手順の1つ。鵺のほかの11体を見覚える
const NIGHT_REPLAY = {
  score: 2310,
  sequences: [
    '↓↓→↑・・→→↑↑・↑',
    '↑♪↓→→・→←←・↑↑↑↓↑',
    '・・→↑→・→↓←↑↓↓←・←↓',
    '↓←↓・←♪↑↑♪・↑・・←↓↓↑↓↑↓',
  ],
  hashes: ['c852da57', '4e52b3bf', 'd0e5087e', '4570c1f0'],
  memorized: ['kasa', 'me', 'kitsune', 'hi', 'wa', 'okami', 'kubi', 'ten', 'oni', 'biwa', 'neko'],
};

describe('replay（シードと入力列から、最終状態が決まる）', () => {
  // ハッシュは、テスト用の道具 hashState（状態の全項目を FNV-1a でまとめた8桁の16進数）で取る
  it('8桁の16進数になる', () => {
    expect(hashState(createInitialState(FIXED_BOAR_HOUR))).toMatch(/^[0-9a-f]{8}$/);
  });

  it('同じ状態からは同じ値、違う状態からは違う値になる', () => {
    const state = createInitialState(FIXED_BOAR_HOUR);

    expect(hashState(state)).toBe(hashState({ ...state }));
    expect(hashState(state)).not.toBe(hashState({ ...state, score: 10 }));
    expect(hashState(state)).not.toBe(hashState({ ...state, memorized: ['kasa'] }));
  });

  describe('再生テスト（シードと入力列から、最終状態のハッシュが決まる）', () => {
    it('固定の盤面で、最善の入力列を打つ', () => {
      expect(hashState(playSequence(FIXED_BOAR_HOUR, '↓→・↑→→↓↑↑←←↓'))).toBe('94ee50f9');
    });

    it.each([
      [20261225, '↓↓→↑・・→→↑↑・↑', 410, 'c852da57'],
      [1, '↓↓↑→↑↓↓↑←←・↑', 260, '4934bb96'],
      [7, '↑↑↓↑←←←・↓・・↑', 400, '26e1f8e6'],
    ])('シード %i の盤面で「%s」と打つと %i 点で、ハッシュが期待値と一致する', (seed, sequence, score, hash) => {
      const adopted = adoptBoarHour(seed);
      const final = playSequence(adopted?.board ?? FIXED_BOAR_HOUR, sequence);

      expect(final.score).toBe(score);
      expect(hashState(final)).toBe(hash);
    });

    it('御札を使う入力列（♪ は歌いながらの手）でも、ハッシュが期待値と一致する', () => {
      const adopted = adoptBoarHour(20261225);
      const sequence = toSequence(adopted?.bestRoute ?? []);
      const final = playSequence(adopted?.board ?? FIXED_BOAR_HOUR, sequence);

      // 5手目は危険マスへ入って襟の守りを使い、8手目は歌いながら鬼の隣へ入る
      expect([adopted?.shape, adopted?.bestScore, sequence, final.score, hashState(final)]).toEqual([
        'tee',
        530,
        '↓↓→↑↑・・♪→↑←↓↑',
        530,
        '0f06e246',
      ]);
    });
  });

  describe('四刻の通し（シード 20261225）', () => {
    // 重いので、テストの外で1度だけ求める
    const night = adoptNight(20261225) ?? [];
    const best = solveNight(night.map(({ board }) => board));
    // 刻ごとの手順を、1手の解決で打ち直す（得点・見覚えた種・御札を持ち越す）
    const replayNight = (routes: ReadonlyArray<ReadonlyArray<PlayerAction>>): ReadonlyArray<GameState> =>
      night.reduce<ReadonlyArray<GameState>>((states, { board }, hourIndex) => {
        const previous = states[states.length - 1];
        const start = previous
          ? createInitialState(board, previous.charms, { score: previous.score, memorized: previous.memorized })
          : createInitialState(board);
        const final = (routes[hourIndex] ?? []).reduce((state, action) => {
          const result = resolveTurn(board, state, action);
          return result.ok ? result.value : state;
        }, start);
        return [...states, final];
      }, []);
    const finals = replayNight(best?.routes ?? []);

    it('四刻の道筋の型と、刻ごとの最善点が決まる', () => {
      expect(night.map(({ board, shape, bestScore }) => [board.hour, shape, bestScore])).toEqual(NIGHT_BOARDS);
    });

    it('通しの最善の手順は、刻ごとに 12・14・16・18 手で、打ち直すと最善点になる', () => {
      expect(best?.routes.map((route) => route.length)).toEqual([12, 14, 16, 18]);
      expect(finals.map((final) => final.status)).toEqual(['survived', 'survived', 'survived', 'survived']);
      expect(finals[finals.length - 1].score).toBe(best?.score);
    });

    it('決まった入力列を打つと、通しの最善点になり、刻ごとの最終状態のハッシュが期待値と一致する', () => {
      // 入力列は固定の期待値（探索が同点の別の手順を選ぶようになっても、このテストは変わらない）
      const replayed = replayNight(NIGHT_REPLAY.sequences.map(toActions));

      expect({
        score: replayed[replayed.length - 1].score,
        sequences: NIGHT_REPLAY.sequences,
        hashes: replayed.map(hashState),
        memorized: replayed[replayed.length - 1].memorized,
      }).toEqual(NIGHT_REPLAY);
      expect(best?.score).toBe(NIGHT_REPLAY.score);
    });
  });
});
