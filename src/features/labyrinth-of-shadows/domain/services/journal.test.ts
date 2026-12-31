import { JOURNAL } from '../journal-text';
import { chooseNoteIds, chooseNoteCells, NOTES_PER_MAZE } from './journal';

describe('手記', () => {
  test('まだ読んでいないものを、番号の順に2枚選ぶ', () => {
    expect(chooseNoteIds([])).toEqual([0, 1]);
    expect(chooseNoteIds([0, 2])).toEqual([1, 3]);
  });

  test('残りが1枚なら1枚だけ、全部読んだら置かない', () => {
    expect(chooseNoteIds([0, 1, 2, 3, 4])).toEqual([5]);
    expect(chooseNoteIds(JOURNAL.map((_, i) => i))).toEqual([]);
  });

  test('壁に面した、開始地点から離れたセルを、互いに離して選ぶ', () => {
    // 1本道。両端の x=1 と x=9 だけでなく、どのセルも上下が壁
    const maze = [Array(11).fill(1), [1, ...Array(9).fill(0), 1], Array(11).fill(1)];
    const cells = Array.from({ length: 9 }, (_, i) => ({ x: i + 1, y: 1 }));
    const chosen = chooseNoteCells({ maze, candidates: cells, start: { x: 1, y: 1 }, count: NOTES_PER_MAZE });
    expect(chosen[0]).toEqual({ x: 5, y: 1 });
    expect(chosen[1]).toEqual({ x: 9, y: 1 });
  });

  test('条件に合うセルが足りなければ、ある分だけ置く', () => {
    const maze = [[1, 1, 1], [1, 0, 1], [1, 1, 1]];
    expect(chooseNoteCells({ maze, candidates: [{ x: 1, y: 1 }], start: { x: 1, y: 1 }, count: 2 })).toEqual([]);
  });

  test('本文は6枚で、どれも空ではない', () => {
    expect(JOURNAL).toHaveLength(6);
    expect(JOURNAL.every(n => n.title && n.lines.length > 0)).toBe(true);
  });
});
