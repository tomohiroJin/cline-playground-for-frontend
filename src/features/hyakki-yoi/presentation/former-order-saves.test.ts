import { FORMER_ALL, FORMER_AT_7, FORMER_AT_9 } from '../domain/test-helpers/former-order-saves';
import { PUZZLES } from '../domain/puzzles';
import { SOLVE_ORDER } from '../domain/solve-order';
import { createGameState, reduceGame } from './game-reducer';
import type { GameState, SavedGame } from './game-reducer';

const indexOf = (id: string): number => PUZZLES.findIndex((puzzle) => puzzle.id === id);
const start = (raw: string): GameState => createGameState(PUZZLES, JSON.parse(raw) as SavedGame, SOLVE_ORDER);

/** 答えのとおりに塗って写し終える（開いていなければ、何も起きない） */
const solve = (state: GameState, id: string): GameState =>
  (PUZZLES[indexOf(id)]?.solution ?? [])
    .flatMap((cells, row) => cells.flatMap((filled, col) => (filled ? [{ row, col }] : [])))
    .reduce(
      (current, { row, col }) =>
        current.stroke === undefined && current.session.currentIndex === indexOf(id)
          ? reduceGame(current, { type: 'cellMarked', row, col, mark: 'filled' })
          : current,
      reduceGame(state, { type: 'puzzleSelected', index: indexOf(id) }),
    );

/** 「次の問題へ」（幕間が出れば閉じる）だけで最後まで進み、写した id と、出た幕間を並べる */
const playToEnd = (state: GameState, firstId: string): ReadonlyArray<string> => {
  const steps: string[] = [];
  let current = state;
  let id: string | undefined = firstId;
  while (id !== undefined) {
    current = reduceGame(solve(current, id), { type: 'nextRequested' });
    steps.push(id);
    if (current.screen === 'interlude') {
      steps.push(`幕間:${current.interlude?.id}`);
      current = reduceGame(current, { type: 'interludeClosed' });
    }
    const next: string | undefined = PUZZLES[current.session.currentIndex]?.id;
    id = next === id ? undefined : next;
  }
  return steps;
};

describe('解く順番を変える前の保存からの続き', () => {
  it('7体からは、新しい順番で進み、「曲がった行」は狼のあとに1度だけ出る', () => {
    expect(playToEnd(start(FORMER_AT_7), 'rokurokubi')).toEqual([
      'rokurokubi',
      'tengu',
      'okuriokami',
      '幕間:kodomo',
      'katawaguruma',
      'nue',
    ]);
  });

  it('7体から、開いていた片輪車を先に写しても、残りを順に写せて、「曲がった行」は狼のあとに1度だけ出る', () => {
    expect(playToEnd(start(FORMER_AT_7), 'katawaguruma')).toEqual([
      'katawaguruma',
      'rokurokubi',
      'tengu',
      'okuriokami',
      '幕間:kodomo',
      'nue',
    ]);
  });

  it('9体から、開いていた送り狼を先に写せば、十体めなのですぐに出る', () => {
    expect(playToEnd(start(FORMER_AT_9), 'okuriokami')).toEqual(['okuriokami', '幕間:kodomo', 'tengu', 'nue']);
  });

  it('12体を写して結末も見た保存では、結末も幕間ももう出ず、選んだ控えと、写した紋が残る', () => {
    const state = start(FORMER_ALL);

    expect([state.screen, state.seenInterludes, state.ownNote, state.crestDates]).toEqual([
      'scroll',
      ['yohaku', 'shi', 'kodomo'],
      'added',
      ['2027-01-01'],
    ]);
  });
});
