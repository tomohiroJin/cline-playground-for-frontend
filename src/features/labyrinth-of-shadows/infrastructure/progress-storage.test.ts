import { loadProgress, saveProgress, EMPTY_PROGRESS } from './progress-storage';

const KEY = 'labyrinth_of_shadows_progress';

describe('章の進み具合の保存', () => {
  beforeEach(() => localStorage.clear());
  afterEach(() => jest.restoreAllMocks());

  test('保存した内容を読み戻せる', () => {
    saveProgress({ chapterCleared: true, notes: [0, 2] });
    expect(loadProgress()).toEqual({ chapterCleared: true, notes: [0, 2] });
  });

  test('まだ無いときは、最初の状態を返す', () => {
    expect(loadProgress()).toEqual(EMPTY_PROGRESS);
  });

  test.each([
    ['壊れた文字列', '{'],
    ['null', 'null'],
    ['型の違う値', '{"chapterCleared":"yes","notes":"0"}'],
  ])('%s は、最初の状態として読む', (_, raw) => {
    localStorage.setItem(KEY, raw);
    expect(loadProgress()).toEqual(EMPTY_PROGRESS);
  });

  test('知らない番号と重複は捨てる', () => {
    localStorage.setItem(KEY, '{"chapterCleared":false,"notes":[1,1,99,-1,"2",0.5]}');
    expect(loadProgress().notes).toEqual([1]);
  });

  test('保存できない環境でも、遊びを止めない', () => {
    jest.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new Error('満杯'); });
    expect(() => saveProgress(EMPTY_PROGRESS)).not.toThrow();
  });
});
