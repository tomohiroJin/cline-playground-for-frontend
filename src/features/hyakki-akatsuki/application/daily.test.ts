import { DAILY_RECORD_LIMIT, PRACTICE_SEED_RANGE, firstPracticeSeedOf, mergeDaily, parseDaily, tonightOf } from './daily';
import type { DailyRecord } from './daily';
import { advanceSession, startSession } from './session';
import type { Session } from './session';
import { addDays, toDateKey } from '../domain/calendar';
import type { PlayerAction } from '../domain/turn';
import { FIXED_BOAR_HOUR, toActions } from '../test-helpers';

const BOARDS = [FIXED_BOAR_HOUR];
const playFixed = (sequence: string): Session =>
  toActions(sequence).reduce(
    (session: Session, action: PlayerAction) => advanceSession(BOARDS, session, action),
    startSession(BOARDS, 'play-1', 1)
  );

const SURVIVED_410 = '↓→・↑→→↓↑↑←←↓';
const SURVIVED_50 = '↓↓↓・・・・・・・・・';
const CAUGHT_0 = '・・・';

describe('daily（今夜の盤面と、その記録）', () => {
  describe('tonightOf', () => {
    it('ふつうの日は、日付から決まる番号の、ふだんの大きさの行列', () => {
      expect(tonightOf({ year: 2026, month: 12, day: 25 })).toEqual({
        date: { year: 2026, month: 12, day: 25 },
        dateKey: '2026-12-25',
        seed: 20261225,
        scale: 'usual',
        isYagyoDay: false,
        kanshi: '癸酉',
        setsuMonth: 11,
        isApproximate: false,
      });
    });

    it('百鬼夜行日は、大行列になる', () => {
      expect(tonightOf({ year: 2027, month: 1, day: 1 })).toMatchObject({
        seed: 20270101,
        scale: 'grand',
        isYagyoDay: true,
        kanshi: '庚辰',
        setsuMonth: 11,
      });
    });

    it('節入り日の表に無い年は、近似の印が付く', () => {
      expect(tonightOf({ year: 2031, month: 1, day: 1 }).isApproximate).toBe(true);
    });

    it('同じ日からは、いつも同じ結果になる', () => {
      expect(tonightOf({ year: 2027, month: 1, day: 13 })).toEqual(tonightOf({ year: 2027, month: 1, day: 13 }));
    });
  });

  describe('稽古の盤面の番号', () => {
    it('今夜の盤面から移る最初の番号は、日付の下6桁の次（明日の日替わりの番号にはならない）', () => {
      const tonight = tonightOf({ year: 2027, month: 1, day: 1 });

      expect(firstPracticeSeedOf(tonight)).toBe(270102);
      expect(firstPracticeSeedOf(tonight)).not.toBe(tonightOf({ year: 2027, month: 1, day: 2 }).seed);
    });

    it('稽古の番号は、どの日の日替わりの番号よりも小さい', () => {
      const tonights = Array.from({ length: 400 }, (_, index) => tonightOf(addDays({ year: 2026, month: 12, day: 25 }, index)));

      expect(tonights.every((tonight) => firstPracticeSeedOf(tonight) <= PRACTICE_SEED_RANGE)).toBe(true);
      expect(tonights.every((tonight) => tonight.seed > PRACTICE_SEED_RANGE)).toBe(true);
    });
  });

  describe('mergeDaily', () => {
    it('遊んでいる途中は、元の記録をそのまま返す', () => {
      const record: DailyRecord = {};

      expect(mergeDaily(record, '2026-12-25', playFixed('↓→・↑'))).toBe(record);
    });

    it('夜明けまで生き延びたら、その日の得点と結果を残す', () => {
      expect(mergeDaily({}, '2026-12-25', playFixed(SURVIVED_410))).toEqual({ '2026-12-25': { score: 410, result: 'survived' } });
    });

    it('見つかって終わっても、その日の得点と結果を残す', () => {
      expect(mergeDaily({}, '2026-12-25', playFixed(CAUGHT_0))).toEqual({ '2026-12-25': { score: 0, result: 'caught' } });
    });

    it('同じ日にもう一度遊んで、得点が高ければ書き換える', () => {
      const first = mergeDaily({}, '2026-12-25', playFixed(SURVIVED_50));

      expect(mergeDaily(first, '2026-12-25', playFixed(SURVIVED_410))).toEqual({ '2026-12-25': { score: 410, result: 'survived' } });
    });

    it('得点が前と同じか低ければ、元の記録をそのまま返す', () => {
      const first = mergeDaily({}, '2026-12-25', playFixed(SURVIVED_410));

      expect(mergeDaily(first, '2026-12-25', playFixed(SURVIVED_50))).toBe(first);
      expect(mergeDaily(first, '2026-12-25', playFixed(SURVIVED_410))).toBe(first);
    });

    it('ほかの日の記録は、そのまま残る', () => {
      const first = mergeDaily({}, '2026-12-25', playFixed(SURVIVED_410));

      expect(mergeDaily(first, '2026-12-26', playFixed(SURVIVED_50))).toEqual({
        '2026-12-25': { score: 410, result: 'survived' },
        '2026-12-26': { score: 50, result: 'survived' },
      });
    });

    it('残すのは新しいほうから決まった日数までで、古い日から捨てる', () => {
      const days = Array.from({ length: DAILY_RECORD_LIMIT }, (_, index) => toDateKey(addDays({ year: 2026, month: 10, day: 1 }, index)));
      const full: DailyRecord = Object.fromEntries(days.map((day) => [day, { score: 1, result: 'caught' as const }]));

      const merged = mergeDaily(full, '2026-12-25', playFixed(SURVIVED_410));

      expect(Object.keys(merged)).toHaveLength(DAILY_RECORD_LIMIT);
      expect(merged['2026-12-25']).toEqual({ score: 410, result: 'survived' });
      expect(merged['2026-10-01']).toBeUndefined();
      expect(merged['2026-10-02']).toBeDefined();
    });
  });

  describe('parseDaily', () => {
    it('正しい形の値は、そのまま読める', () => {
      const record = { '2026-12-25': { score: 410, result: 'survived' }, '2027-01-01': { score: 0, result: 'caught' } };

      expect(parseDaily(record)).toEqual(record);
    });

    it('空の記録も読める', () => {
      expect(parseDaily({})).toEqual({});
    });

    it.each([
      ['null', null],
      ['配列', []],
      ['文字列', '2026-12-25'],
      ['日付でないキー', { きょう: { score: 1, result: 'caught' } }],
      ['実在しない日付', { '2027-02-30': { score: 1, result: 'caught' } }],
      ['得点が無い', { '2026-12-25': { result: 'caught' } }],
      ['得点が負', { '2026-12-25': { score: -1, result: 'caught' } }],
      ['得点が小数', { '2026-12-25': { score: 1.5, result: 'caught' } }],
      ['結果が知らない値', { '2026-12-25': { score: 1, result: 'playing' } }],
      ['中身が null', { '2026-12-25': null }],
    ])('%s は、壊れた値として undefined を返す', (_name, value) => {
      expect(parseDaily(value)).toBeUndefined();
    });
  });
});
