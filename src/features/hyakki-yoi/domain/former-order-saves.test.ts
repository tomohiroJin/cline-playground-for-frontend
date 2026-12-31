import { FORMER_ALL, FORMER_AT_7, FORMER_AT_9, FORMER_WOLF_MIDWAY } from './test-helpers/former-order-saves';
import { PUZZLES } from './puzzles';
import { ROSTER } from './roster';
import { restoreSession, snapshotSession } from './saved-progress';
import type { SavedPuzzles } from './saved-progress';
import { buildScrollFrames } from './scroll';
import { countSolved, getCurrentBoard, getNextIndex, getResumeIndex, getSeal, isPuzzleUnlocked, selectPuzzle } from './session';
import type { Session } from './session';
import { FORMER_SOLVE_ORDER, SOLVE_ORDER } from './solve-order';

const readPuzzles = (raw: string): SavedPuzzles => JSON.parse(raw).puzzles;
const indexOf = (id: string): number => PUZZLES.findIndex((puzzle) => puzzle.id === id);
const idAt = (index: number | undefined): string | undefined => (index === undefined ? undefined : PUZZLES[index]?.id);
const restore = (raw: string): Session => restoreSession(PUZZLES, readPuzzles(raw), SOLVE_ORDER, FORMER_SOLVE_ORDER);
/** 新しい順番で保存し直して、開き直す */
const reopen = (session: Session): Session => restoreSession(PUZZLES, snapshotSession(session), SOLVE_ORDER);
/** 写せる（開いていて、まだ写し終えていない）枠の札 */
const listOpen = (session: Session): string =>
  buildScrollFrames(session, ROSTER)
    .filter(({ state }) => state === 'open')
    .map(({ yokai }) => yokai.card)
    .join('');

describe('解く順番を変える前の保存', () => {
  it.each([
    ['7体（片輪車が開いていた）', FORMER_AT_7, '輪首', 'rokurokubi'],
    ['9体（送り狼が開いていた）', FORMER_AT_9, '狼天', 'tengu'],
    ['9体（送り狼は途中）', FORMER_WOLF_MIDWAY, '狼天', 'tengu'],
    ['12体すべて', FORMER_ALL, '', undefined],
  ])('%s: 開いていた枠は閉じず、次に解く枠がある。開き直しても変わらない', (_, raw, open, next) => {
    const session = restore(raw);

    expect([session, reopen(session)].map((each) => [listOpen(each), idAt(getResumeIndex(each))])).toEqual([
      [open, next],
      [open, next],
    ]);
  });

  it.each([FORMER_AT_7, FORMER_AT_9, FORMER_WOLF_MIDWAY, FORMER_ALL])('盤も朱印も、書かれていたままになる（%#）', (raw) => {
    const saved = readPuzzles(raw);
    const again = snapshotSession(restore(raw));

    expect(again).toMatchObject(saved);
  });

  it('12体の朱印が、前の版で決まったままである', () => {
    const session = restore(FORMER_ALL);

    expect(SOLVE_ORDER.map((id) => getSeal(session, indexOf(id)))).toEqual(
      SOLVE_ORDER.map((id) => (FORMER_SOLVE_ORDER.indexOf(id) % 2 === 0 ? 'kinshu' : 'sumi')),
    );
  });

  it('途中まで塗った送り狼の盤が残っていて、そのまま開ける', () => {
    const session = selectPuzzle(restore(FORMER_WOLF_MIDWAY), indexOf('okuriokami'));

    expect([idAt(session.currentIndex), getCurrentBoard(session).flat().filter((mark) => mark === 'filled').length > 50]).toEqual([
      'okuriokami',
      true,
    ]);
  });

  it('どの問題を写し終えていても、「次の問題へ」の行き先は必ず開いている', () => {
    const solved = readPuzzles(FORMER_ALL);
    const dead = FORMER_SOLVE_ORDER.slice(0, 11).flatMap((_, count) => {
      const done = FORMER_SOLVE_ORDER.slice(0, count + 1);
      const session = restoreSession(
        PUZZLES,
        Object.fromEntries(done.flatMap((id) => (solved[id] === undefined ? [] : [[id, solved[id]]]))),
        SOLVE_ORDER,
        FORMER_SOLVE_ORDER,
      );
      return done.filter((id) => {
        const next = getNextIndex(session, indexOf(id));
        return next === undefined || !isPuzzleUnlocked(session, next);
      });
    });

    expect(dead).toEqual([]);
  });

  it('前の順番で開いていたかどうかは、新しい順番だけで進めた人には効かない（片輪車は狼のあとに開く）', () => {
    const session = restoreSession(PUZZLES, readPuzzles(FORMER_AT_7), SOLVE_ORDER);

    expect([countSolved(session), listOpen(session)]).toEqual([7, '首']);
  });

  it('8体めに片輪車を写し終えたあとも、鵺へは飛ばず、ろくろ首へ進む', () => {
    const { katawaguruma, ...rest } = readPuzzles(FORMER_AT_9);
    const session = restoreSession(PUZZLES, { ...rest, ...(katawaguruma ? { katawaguruma } : {}), rokurokubi: { board: [], missCount: 0 } }, SOLVE_ORDER, FORMER_SOLVE_ORDER);

    expect(idAt(getNextIndex(session, indexOf('katawaguruma')))).toBe('rokurokubi');
  });
});
