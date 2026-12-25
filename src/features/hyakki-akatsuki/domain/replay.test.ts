import { adoptBoarHour } from './evaluate';
import { createInitialState } from './turn';
import { FIXED_BOAR_HOUR, hashState, playSequence, toSequence } from '../test-helpers';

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
      expect(hashState(playSequence(FIXED_BOAR_HOUR, '↓→・↑→→↓↑↑←←↓'))).toBe('f503a4f2');
    });

    it.each([
      [20261225, '↓↓→↑・・→→↑↑・↑', 410, '3f63095f'],
      [1, '↓↓↑→↑↓↓↑←←・↑', 260, '410fb3c5'],
      [7, '↑↑↓↑←←←・↓・・↑', 400, 'd114d06a'],
    ])('シード %i の盤面で「%s」と打つと %i 点で、ハッシュが期待値と一致する', (seed, sequence, score, hash) => {
      const adopted = adoptBoarHour(seed);
      const final = playSequence(adopted?.board ?? FIXED_BOAR_HOUR, sequence);

      expect(final.score).toBe(score);
      expect(hashState(final)).toBe(hash);
    });

    it('入力列は、その盤面の最善の手順で、得点は最善点と同じである', () => {
      const adopted = adoptBoarHour(20261225);

      expect(adopted).toMatchObject({ shape: 'tee', bestScore: 410 });
      expect(toSequence(adopted?.bestRoute ?? [])).toBe('↓↓→↑・・→→↑↑・↑');
    });
  });
});
