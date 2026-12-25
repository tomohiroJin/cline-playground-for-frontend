/**
 * 日替わりの盤面（今夜の盤面）。日付から番号が決まり、百鬼夜行日は「大行列」（各刻の行列が1体多い）になる。
 * どの日も、採用条件を通った盤面だけが出ることを確かめる。
 *
 * ふだんの自動テストは 2026-12-25 から 100 日ぶん。節入り日の表がある 2030 年の末までを確かめ直すには:
 *   HYAKKI_DAYS=1468 npx jest src/features/hyakki-akatsuki/domain/daily-boards
 * （約1分。生成や採用条件を変えたときに測り直す）
 */
import { addDays, dailySeedOf, isHyakkiYagyoDay, toDateKey } from './calendar';
import type { CalendarDate } from './calendar';
import { adoptHour, adoptNight } from './evaluate';
import type { AdoptedBoard } from './evaluate';
import { generateHour } from './generate';
import { GRAND_PROCESSION_EXTRA, HOUR_IDS, HOUR_RULES } from './rules';
import type { HourId, ProcessionScale } from './rules';
import { MAX_EXPLORED_STATES } from '../test-helpers';

const FIRST_DAY: CalendarDate = { year: 2026, month: 12, day: 25 };
const DEFAULT_DAYS = 100;
const DAYS = Number(process.env.HYAKKI_DAYS ?? DEFAULT_DAYS);

type Night = {
  readonly key: string;
  readonly scale: ProcessionScale;
  readonly boards: ReadonlyArray<AdoptedBoard> | undefined;
};

// 重い計算は、テストの外で1度だけ行う
const NIGHTS: ReadonlyArray<Night> = Array.from({ length: DAYS }, (_, index) => addDays(FIRST_DAY, index)).map((date) => {
  const scale: ProcessionScale = isHyakkiYagyoDay(date) ? 'grand' : 'usual';
  return { key: toDateKey(date), scale, boards: adoptNight(dailySeedOf(date), scale) };
});
const GRAND_NIGHTS = NIGHTS.filter(({ scale }) => scale === 'grand');

const rosterOf = (seed: number, hour: HourId, scale: ProcessionScale): ReadonlyArray<string> =>
  generateHour(seed, hour, 0, scale).board.members.map(({ yokai }) => yokai);

const SEEDS = Array.from({ length: 50 }, (_, index) => index + 1);

describe('日替わりの盤面と「大行列」', () => {
  describe('大行列の名簿', () => {
    it.each(HOUR_IDS)('%s の刻の行列は、ふだんより1体多い', (hour) => {
      SEEDS.forEach((seed) => {
        expect(rosterOf(seed, hour, 'grand')).toHaveLength(HOUR_RULES[hour].processionSize + GRAND_PROCESSION_EXTRA);
      });
    });

    it('ふだんの行列の妖怪は、大行列にもそのまま出る（1体が足されるだけ）', () => {
      HOUR_IDS.forEach((hour) => {
        SEEDS.forEach((seed) => {
          expect(rosterOf(seed, hour, 'grand')).toEqual(expect.arrayContaining([...rosterOf(seed, hour, 'usual')]));
        });
      });
    });

    it('足されるのは、次の刻から出る妖怪（亥は輪、子は首、丑は琵か猫）。寅は、前の刻までの妖怪がもう1体', () => {
      const added = (hour: HourId): ReadonlyArray<string> => [
        ...new Set(SEEDS.flatMap((seed) => rosterOf(seed, hour, 'grand').filter((yokai) => !rosterOf(seed, hour, 'usual').includes(yokai)))),
      ];

      expect(added('boar')).toEqual(['wa']);
      expect(added('rat')).toEqual(['kubi']);
      expect([...added('ox')].sort()).toEqual(['biwa', 'neko']);
      expect(added('tiger').every((yokai) => ['oni', 'kasa', 'wa', 'me', 'kubi', 'kitsune'].includes(yokai))).toBe(true);
    });

    it('大行列でも、鵺は寅の刻の最後尾にいて、同じ妖怪は2体出ない', () => {
      SEEDS.forEach((seed) => {
        const roster = rosterOf(seed, 'tiger', 'grand');

        expect(roster[roster.length - 1]).toBe('nue');
        expect(new Set(roster).size).toBe(roster.length);
      });
    });

    it('道筋は、ふだんの盤面と同じ（行列の数だけが違う）', () => {
      HOUR_IDS.forEach((hour) => {
        expect(generateHour(7, hour, 0, 'grand').board.path).toEqual(generateHour(7, hour, 0, 'usual').board.path);
      });
    });

    it('行列の大きさを指定しなければ、ふだんの盤面になる', () => {
      expect(adoptHour(7, 'boar')?.board.members).toEqual(adoptHour(7, 'boar', 'usual')?.board.members);
      expect(adoptHour(7, 'boar')?.board.members).toHaveLength(HOUR_RULES.boar.processionSize);
    });
  });

  describe(`${toDateKey(FIRST_DAY)} から ${DAYS} 日ぶんの今夜の盤面`, () => {
    it('どの日も、四刻とも採用条件を通った盤面を作れる', () => {
      expect(NIGHTS.filter(({ boards }) => boards === undefined).map(({ key }) => key)).toEqual([]);
      expect(NIGHTS.flatMap(({ boards }) => boards?.flatMap(({ report }) => report.failures) ?? [])).toEqual([]);
    });

    it('百鬼夜行日は大行列（各刻が1体多い）、ほかの日はふだんの数', () => {
      NIGHTS.forEach(({ scale, boards }) => {
        expect(boards?.map(({ board }) => board.members.length)).toEqual(
          HOUR_IDS.map((hour) => HOUR_RULES[hour].processionSize + (scale === 'grand' ? GRAND_PROCESSION_EXTRA : 0))
        );
      });
    });

    it('百鬼夜行日が、この期間に入っている（最初は 2027-01-01）', () => {
      expect(GRAND_NIGHTS[0]?.key).toBe('2027-01-01');
      expect(GRAND_NIGHTS.slice(0, 4).map(({ key }) => key)).toEqual(['2027-01-01', '2027-01-13', '2027-01-25', '2027-02-14']);
    });

    it('同じ日は、何度作っても同じ盤面になる', () => {
      NIGHTS.slice(0, 3)
        .concat(GRAND_NIGHTS.slice(0, 2))
        .forEach(({ key, scale, boards }) => {
          const [year, month, day] = key.split('-').map(Number);
          const again = adoptNight(dailySeedOf({ year, month, day }), scale);

          expect(again?.map(({ board }) => ({ path: board.path, members: board.members }))).toEqual(
            boards?.map(({ board }) => ({ path: board.path, members: board.members }))
          );
        });
    });

    it('日が違えば、盤面も違う（亥の刻の道筋と時差が、100日でほとんど重ならない）', () => {
      const shapes = NIGHTS.slice(0, 100).map(({ boards }) => JSON.stringify([boards?.[0].board.path, boards?.[0].board.members]));

      expect(new Set(shapes).size).toBeGreaterThanOrEqual(95);
    });

    it('大行列でも、1盤面で調べる状態は、100ミリ秒ぶんの上限以内に収まる', () => {
      const exploredMax = Math.max(...NIGHTS.flatMap(({ boards }) => boards?.map(({ report }) => report.best?.explored ?? Infinity) ?? []));

      expect(exploredMax).toBeLessThanOrEqual(MAX_EXPLORED_STATES);
    });
  });
});
