import { addDays } from './calendar';
import { tonightOf } from '../application/daily';
import { adoptNight } from './evaluate';
import { generateHour } from './generate';
import { FAN_HINTS, nextAimOf } from './hints';
import type { SongNeed } from './hints';
import { ORTHOGONAL_OFFSETS } from './position';
import { HOUR_IDS } from './rules';
import type { HourId, ProcessionScale } from './rules';
import { YOKAI_IDS, dangerOffsetsOf } from './yokai';
import type { YokaiId } from './yokai';
import { memorizableWithoutCharms } from '../test-helpers';

const SCALES: ReadonlyArray<ProcessionScale> = ['usual', 'grand'];
const SEEDS = Array.from({ length: 60 }, (_, index) => 20270101 + index * 37);
/** ばあさまの言葉に出す刻の言い方 */
const HOUR_PHRASES: Readonly<Record<string, ReadonlyArray<HourId>>> = {
  '亥の刻から丑の刻まで、かならず来る': ['boar', 'rat', 'ox'],
  '子の刻と丑の刻には、かならず来る': ['rat', 'ox'],
  '丑の刻には、かならず来る': ['ox'],
  '寅の刻には、かならず来る': ['tiger'],
  子の刻に出る: ['rat'],
  丑の刻に出る: ['ox'],
  寅の刻に出る: ['tiger'],
};
const SONG_PHRASES: Readonly<Record<SongNeed, string>> = {
  always: '歌わねば、寄れない',
  sometimes: '歌のいる夜もある',
  never: '歌はなくても寄れる',
};

// その刻の盤面に出る妖怪（行列と、辻の妖怪）
const rosterOf = (seed: number, hour: HourId, scale: ProcessionScale): ReadonlyArray<YokaiId> => {
  const { board } = generateHour(seed, hour, 0, scale);
  return [...board.members.map(({ yokai }) => yokai), ...(board.tsuji ? [board.tsuji.kind] : [])];
};

describe('hints（白い扇の手がかり）', () => {
  it.each(YOKAI_IDS)('%s の「かならず来る刻」は、ふだんの夜でも大行列の夜でも必ず出る刻の全部と一致する', (yokai) => {
    const certain = HOUR_IDS.filter((hour) =>
      SCALES.every((scale) => SEEDS.every((seed) => rosterOf(seed, hour, scale).includes(yokai)))
    );

    expect(FAN_HINTS[yokai].hours).toEqual(certain);
  });

  it.each(YOKAI_IDS)('%s の言葉は、持っている刻と歌の要否を、決まった言い方で言う', (yokai) => {
    const { text, hours, song } = FAN_HINTS[yokai];
    const said = Object.keys(HOUR_PHRASES).filter((phrase) => text.startsWith(`「${phrase}`));

    expect(said).toHaveLength(1);
    expect(HOUR_PHRASES[said[0]]).toEqual(hours);
    expect(Object.values(SONG_PHRASES).filter((phrase) => text.includes(phrase))).toEqual([SONG_PHRASES[song]]);
  });

  it.each(YOKAI_IDS)('%s の言葉は、名前も札の字も出さず、90字以内に収まる', (yokai) => {
    const { text } = FAN_HINTS[yokai];

    expect(text).not.toMatch(/[鬼火傘琵輪目首狐猫狼天鵺]/u);
    expect(text).toMatch(/^「.+」$/u);
    expect([...text].length).toBeLessThanOrEqual(90);
  });

  it('歌が必ず要るのは、上下左右の隣がいつも自分の危険範囲に入る妖怪だけ', () => {
    const headings = ORTHOGONAL_OFFSETS;
    const steps = Array.from({ length: 12 }, (_, step) => step);
    const closed = YOKAI_IDS.filter((yokai) =>
      headings.every((heading) =>
        steps.every((step) => {
          const danger = dangerOffsetsOf(yokai, { heading, step });
          return ORTHOGONAL_OFFSETS.every((side) => danger.some(({ x, y }) => x === side.x && y === side.y));
        })
      )
    );

    expect(closed).toEqual(['oni', 'hi', 'nue']);
    expect(YOKAI_IDS.filter((yokai) => FAN_HINTS[yokai].song === 'always')).toEqual(closed);
  });

  it('歌の要否は、日替わりの盤面で、御札なしに届く手をすべてたどった結果と一致する', () => {
    // 2027-01-01 からの48夜（百鬼夜行日の大行列を含む）
    const nights = Array.from({ length: 48 }, (_, index) => tonightOf(addDays({ year: 2027, month: 1, day: 1 }, index)));
    const reached = nights.map(({ seed, scale }) => {
      const boards = adoptNight(seed, scale) ?? [];
      return new Set(boards.flatMap(({ board }) => memorizableWithoutCharms(board)));
    });
    const needOf = (yokai: YokaiId): SongNeed => {
      const count = reached.filter((night) => night.has(yokai)).length;
      return count === 0 ? 'always' : count === nights.length ? 'never' : 'sometimes';
    };

    expect(nights.some(({ scale }) => scale === 'grand')).toBe(true);
    expect(Object.fromEntries(YOKAI_IDS.map((yokai) => [yokai, needOf(yokai)]))).toEqual(
      Object.fromEntries(YOKAI_IDS.map((yokai) => [yokai, FAN_HINTS[yokai].song]))
    );
  });

  describe('nextAimOf（次の夜の当て）', () => {
    it('歌の要らない、早い刻に来るものから当てにする', () => {
      expect(nextAimOf([])).toBe('kasa');
      expect(nextAimOf(['kasa', 'me', 'kitsune'])).toBe('wa');
    });

    it('歌が要るものは、最後に当てにする', () => {
      expect(nextAimOf(YOKAI_IDS.filter((yokai) => !['oni', 'neko', 'nue'].includes(yokai)))).toBe('neko');
      expect(nextAimOf(YOKAI_IDS.filter((yokai) => !['oni', 'nue'].includes(yokai)))).toBe('oni');
    });

    it('十二扇がそろっていれば、当ては無い', () => {
      expect(nextAimOf(YOKAI_IDS)).toBeUndefined();
    });
  });
});
