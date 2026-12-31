import { PUZZLES } from './puzzles';
import { ROSTER } from './roster';
import { restoreSession, snapshotSession } from './saved-progress';
import type { SavedPuzzle, SavedPuzzles } from './saved-progress';
import { buildScrollFrames } from './scroll';
import {
  countSolved,
  getCurrentBoard,
  getMitate,
  getMitateRemaining,
  getSeal,
  isAllSolved,
  isBoardRenewed,
  isPuzzleSolved,
  isPuzzleUnlocked,
  markCurrentCell,
  selectPuzzle,
} from './session';
import { FORMER_SOLVE_ORDER, SOLVE_ORDER } from './solve-order';

/**
 * 絵を描き直す前（PR #486 の版）を実際に操作して、localStorage に保存された値。
 * 送り狼は金朱、天狗は朱、鵺は一度外して墨で写し終えている。
 */
const FORMER_DONE = {
  okuriokami: {
    board: [
      'xxxxxxxxxxxxxxx',
      'xx#x#xxxxxxxxxx',
      'xx###xxxxxxxxxx',
      'x#####xxxxxxxxx',
      '##x####xxxxxxxx',
      '###############',
      'xx#############',
      'xxx############',
      'xxxx##########x',
      'xxxx####xx####x',
      'xxxx##xxxxx###x',
      'xxxx##xxxxx#x##',
      'xxx##xxxxx##xx#',
      'xxx##xxxxx##xxx',
      'xx###xxxx###xxx',
    ],
    missCount: 0,
    hitProgress: 0.30303030303030304,
    mitateOpened: true,
  },
  tengu: {
    board: [
      'xxxx###xxxxxxxx',
      'xxxx###xxxxxxx#',
      'xxx#####xxxxx##',
      'xx##x####xxx###',
      '#########xx####',
      'x########x#####',
      'xxx############',
      'xxx###########x',
      'xx###########xx',
      'xx####x#####xxx',
      'xx####xx###xxxx',
      'xx####xxxxxxxxx',
      'xxx###xxxxxxxxx',
      'xxx#x#xxxxxxxxx',
      'xx##x##xxxxxxxx',
    ],
    missCount: 0,
    hitProgress: 0.6071428571428571,
    mitateOpened: true,
  },
  nue: {
    board: [
      '####xx#####x###',
      'x########xx###x',
      'xxxxxxxxxxxxxxx',
      'x###xxxxxxx###x',
      '#####xxxxxx#x##',
      '#x###xxxxxx###x',
      '#####xxxxxxxx#x',
      'x#############x',
      'xx###########xx',
      'xx###########xx',
      'xx##########xxx',
      'xx##x##x##x##xx',
      'xx##x##x##x##xx',
      'xx##x##x##x##xx',
      'x###x##x##x###x',
    ],
    missCount: 1,
    mitateOpened: true,
  },
} satisfies SavedPuzzles;

/** 同じ版で、鵺を途中まで写し、一度外したところの保存 */
const FORMER_NUE_IN_PROGRESS: SavedPuzzle = {
  board: [
    '####xx#####x###',
    'x########xx###x',
    'xxxxxxxxxxxxxxx',
    'x###xxxxxxx###x',
    '#####xxxxxx#x##',
    '#x###xxxxxx###x',
    '#####xxxxxxxx#x',
    'x##...........x',
    'x.............x',
    'x.............x',
    'x.............x',
    'x.............x',
    'x.............x',
    'x.............x',
    'x.............x',
  ],
  missCount: 1,
  mitateOpened: true,
};

const REDRAWN = ['okuriokami', 'tengu', 'nue'] as const;
const indexOf = (id: string): number => PUZZLES.findIndex((puzzle) => puzzle.id === id);

/** 描き直していない9体を、写し終えた保存 */
const OTHERS_DONE: SavedPuzzles = Object.fromEntries(
  PUZZLES.filter(({ id }) => !REDRAWN.some((redrawn) => redrawn === id)).map(({ id, solution }) => [
    id,
    { board: solution.map((cells) => cells.map((filled) => (filled ? '#' : '.')).join('')), missCount: 0, hitProgress: 0.3 },
  ]),
);

const restore = (saved: SavedPuzzles) => restoreSession(PUZZLES, saved, SOLVE_ORDER, FORMER_SOLVE_ORDER);

describe('絵を描き直した3体の、前の版の保存', () => {
  const done = restore({ ...OTHERS_DONE, ...FORMER_DONE });

  it('写し終えていた盤は、写し終えたままになり、朱印も変わらない', () => {
    expect(REDRAWN.map((id) => [isPuzzleSolved(done, indexOf(id)), getSeal(done, indexOf(id))])).toEqual([
      [true, 'kinshu'],
      [true, 'shu'],
      [true, 'sumi'],
    ]);
  });

  it('写した数も、12体がそろったことも変わらない（幕間と結末の進みを失わない）', () => {
    expect([countSolved(done), isAllSolved(done)]).toEqual([12, true]);
  });

  it('絵巻の枠はすべて解いたままで、絵は描き直した後のものになる', () => {
    const frames = buildScrollFrames(done, ROSTER);

    expect([
      frames.every(({ state }) => state === 'solved'),
      ...REDRAWN.map((id) => frames[indexOf(id)]?.picture),
    ]).toEqual([true, ...REDRAWN.map((id) => PUZZLES[indexOf(id)]?.solution)]);
  });

  it('保存し直して読んでも、同じ結果になる', () => {
    expect(restore(snapshotSession(done))).toEqual(done);
  });

  it('1体だけ写し終えていた保存でも、その次の問題が開いている', () => {
    const session = restore({ okuriokami: FORMER_DONE.okuriokami });

    expect([isPuzzleSolved(session, indexOf('okuriokami')), isPuzzleUnlocked(session, indexOf('tengu'))]).toEqual([true, true]);
  });

  describe('写しかけの盤', () => {
    const midway = selectPuzzle(restore({ nue: FORMER_NUE_IN_PROGRESS }), indexOf('nue'));

    it('前の絵の数字で置いた印は使えないので、白紙に戻す。外した回数も無かったことにする', () => {
      expect([
        getCurrentBoard(midway).flat().every((mark) => mark === 'blank'),
        getMitate(midway, indexOf('nue')),
        getMitateRemaining(midway, indexOf('nue')) > 0,
      ]).toEqual([true, { missCount: 0, hitProgress: undefined }, true]);
    });

    it('前の問題が残っていても、枠は開いたままにし、白紙に戻したことを知らせる。保存し直しても変わらない', () => {
      const again = selectPuzzle(restore(snapshotSession(midway)), indexOf('nue'));

      expect([midway, again].map((session) => [session.currentIndex, isBoardRenewed(session)])).toEqual([
        [indexOf('nue'), true],
        [indexOf('nue'), true],
      ]);
    });

    it('印を置き始めたら、白紙に戻した知らせは消える', () => {
      expect(isBoardRenewed(markCurrentCell(midway, 0, 0, 'filled'))).toBe(false);
    });

    it('見立てに当てていたら、その朱印の権利は残す', () => {
      const session = restore({ nue: { ...FORMER_NUE_IN_PROGRESS, missCount: 0, hitProgress: 0.3 } });

      expect(getMitate(session, indexOf('nue'))).toEqual({ missCount: 0, hitProgress: 0.3 });
    });
  });

  it('手を付けていなかった盤は、最初の状態のまま（枠も閉じたまま）', () => {
    const blank = { board: Array.from({ length: 15 }, () => '.'.repeat(15)), missCount: 0 };
    const session = restore({ nue: blank });

    expect([isPuzzleUnlocked(session, indexOf('nue')), isBoardRenewed(session)]).toEqual([false, false]);
  });

  it('描き直した後の途中の盤は、そのまま戻す', () => {
    const started = markCurrentCell(selectPuzzle(done, indexOf('nue')), 0, 0, 'filled');
    const fresh = restore({ ...OTHERS_DONE, okuriokami: FORMER_DONE.okuriokami, tengu: FORMER_DONE.tengu });
    const painted = markCurrentCell(selectPuzzle(fresh, indexOf('nue')), 0, 10, 'filled');

    expect([started.currentIndex, getCurrentBoard(selectPuzzle(restore(snapshotSession(painted)), indexOf('nue')))[0]?.[10]]).toEqual([
      indexOf('nue'),
      'filled',
    ]);
  });
});
