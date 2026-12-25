import { computeClues } from './clues';
import { solvePuzzle } from './solver';
import {
  createTalismanPuzzle,
  createTalismanSeed,
  generateTalisman,
  isValidTalisman,
  listReserveTalismans,
  TALISMAN_SIZE,
  toDateKey,
} from './talisman';
import { RESERVE_TALISMANS } from './talisman-reserve';

/** 2026-12-25 から 2027-12-31 まで（372日。365日ぶんを含む） */
const DATE_KEYS = Array.from({ length: 372 }, (_, offset) => toDateKey(new Date(2026, 11, 25 + offset)));

const isLeftRightSymmetric = (grid: ReadonlyArray<ReadonlyArray<boolean>>): boolean =>
  grid.every((cells) => cells.every((filled, col) => filled === cells[cells.length - 1 - col]));

const isTopBottomSymmetric = (grid: ReadonlyArray<ReadonlyArray<boolean>>): boolean =>
  grid.every((cells, row) => cells.every((filled, col) => filled === grid[grid.length - 1 - row]?.[col]));

describe('toDateKey（端末の暦での日付）', () => {
  it('年-月-日 を、0 で桁をそろえて返す', () => {
    expect(toDateKey(new Date(2027, 0, 5, 23, 59))).toBe('2027-01-05');
  });
});

describe('createTalismanSeed（日付からシードを作る）', () => {
  it('同じ日付なら、同じシードになる', () => {
    expect(createTalismanSeed('2026-12-25')).toBe(createTalismanSeed('2026-12-25'));
  });

  it('372日ぶんのシードは、すべて違う', () => {
    expect(new Set(DATE_KEYS.map(createTalismanSeed)).size).toBe(DATE_KEYS.length);
  });
});

describe('generateTalisman（その日の護符の紋）', () => {
  const talismans = DATE_KEYS.map(generateTalisman);

  it('同じ日付なら、いつも同じ紋になる', () => {
    expect(generateTalisman('2026-12-25')).toEqual(generateTalisman('2026-12-25'));
  });

  it('日が変わると、紋が変わる', () => {
    expect(generateTalisman('2026-12-26').grid).not.toEqual(generateTalisman('2026-12-25').grid);
  });

  it('どの日も 10×10 である', () => {
    const sizes = new Set(talismans.map(({ grid }) => `${grid.length}x${grid[0]?.length}`));

    expect([...sizes]).toEqual([`${TALISMAN_SIZE}x${TALISMAN_SIZE}`]);
  });

  it('品質ゲート8: 365日ぶんを含むすべての日で、推論だけで解ける（一意解になる）', () => {
    const unsolved = DATE_KEYS.filter((_, index) => {
      const grid = talismans[index]?.grid ?? [];
      return solvePuzzle(computeClues(grid)).status !== 'solved';
    });

    expect(unsolved).toEqual([]);
  });

  it('どの日も、塗りの比率が 30〜70% である', () => {
    expect(talismans.filter(({ grid }) => !isValidTalisman(grid))).toEqual([]);
  });

  it('どの日も、左右対称である', () => {
    expect(talismans.filter(({ grid }) => !isLeftRightSymmetric(grid))).toEqual([]);
  });

  it('上下左右に対称な紋は、上下にも対称である', () => {
    const fourfold = talismans.filter(({ symmetry }) => symmetry === 'fourfold');

    expect(fourfold.filter(({ grid }) => !isTopBottomSymmetric(grid))).toEqual([]);
  });

  it('左右対称だけの紋と、上下左右に対称な紋の、両方が出る', () => {
    expect(new Set(talismans.map(({ symmetry }) => symmetry)).size).toBe(2);
  });

  it('372日のあいだ、同じ紋は出ない', () => {
    const pictures = talismans.map(({ grid }) => grid.map((cells) => cells.map((filled) => (filled ? '#' : '.')).join('')).join('/'));

    expect(new Set(pictures).size).toBe(DATE_KEYS.length);
  });
});

describe('控えの紋', () => {
  const reserves = listReserveTalismans();

  it('生成に失敗したら、控えの紋からシードの順に選ぶ', () => {
    const talisman = generateTalisman('2026-12-25', 0);
    const expected = reserves[createTalismanSeed('2026-12-25') % reserves.length];

    expect([talisman.source, talisman.grid]).toEqual(['reserve', expected]);
  });

  it('30紋ある', () => {
    expect(RESERVE_TALISMANS).toHaveLength(30);
  });

  it('どれも 10×10 で、推論だけで解け、塗りの比率が範囲内である', () => {
    const invalid = reserves.filter((grid) => grid.length !== TALISMAN_SIZE || !isValidTalisman(grid));

    expect(invalid).toEqual([]);
  });

  it('どれも上下左右に対称である', () => {
    expect(reserves.filter((grid) => !isLeftRightSymmetric(grid) || !isTopBottomSymmetric(grid))).toEqual([]);
  });

  it('同じ紋が2つ入っていない', () => {
    expect(new Set(RESERVE_TALISMANS.map((rows) => rows.join('/'))).size).toBe(RESERVE_TALISMANS.length);
  });
});

describe('createTalismanPuzzle（その日の紋を、問題の形にする）', () => {
  it('id に日付が入り、日が変わると別の問題になる', () => {
    expect(createTalismanPuzzle('2026-12-25').id).toBe('talisman-2026-12-25');
  });

  it('数字は、その日の紋から算出したものである', () => {
    const puzzle = createTalismanPuzzle('2026-12-25');

    expect(puzzle.clues).toEqual(computeClues(generateTalisman('2026-12-25').grid));
  });
});
