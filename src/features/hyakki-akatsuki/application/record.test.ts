import { INITIAL_RECORD, fillReach, mergeRecord, parseRecord } from './record';
import { advanceSession, retryHour, startSession } from './session';
import type { Session } from './session';
import type { PlayerAction } from '../domain/turn';
import { FIXED_BOAR_HOUR, toActions } from '../test-helpers';

const BOARDS = [FIXED_BOAR_HOUR];
const playFixed = (sequence: string): Session =>
  toActions(sequence).reduce(
    (session: Session, action: PlayerAction) => advanceSession(BOARDS, session, action),
    startSession(BOARDS, 'play-1', 1)
  );

describe('record（図鑑と記録）', () => {
  describe('mergeRecord', () => {
    it('何も見覚えていない、遊んでいる途中のプレイでは、元の記録をそのまま返す', () => {
      expect(mergeRecord(INITIAL_RECORD, playFixed('↓'))).toBe(INITIAL_RECORD);
    });

    it('見覚えた形は、遊んでいる途中でも記録に入る（最高点はまだ変わらない）', () => {
      expect(mergeRecord(INITIAL_RECORD, playFixed('↓→・↑'))).toEqual({ seen: ['kasa'], highScore: 0 });
    });

    it('覚えた形は、見覚えた順ではなく名簿の順に並べる', () => {
      const record = mergeRecord({ seen: ['nue', 'oni'], highScore: 0 }, playFixed('↓→・↑'));

      expect(record.seen).toEqual(['oni', 'kasa', 'nue']);
    });

    it('見つかって終わっても、それまでに覚えた形は残り、そのときの得点が最高点になる', () => {
      // 傘を見覚えたあと、鬼のそばへ戻って見つかる（襟の守りを使い切る）
      const caught = playFixed('↓→・↑←←←');

      expect(caught.game.status).toBe('caught');
      expect(mergeRecord(INITIAL_RECORD, caught)).toEqual({
        seen: ['kasa'],
        highScore: caught.game.score,
        bestNight: { memorized: 1 },
      });
    });

    it('夜明けまで生き延びたら、得点が最高点になる', () => {
      expect(mergeRecord(INITIAL_RECORD, playFixed('↓→・↑→→↓↑↑←←↓'))).toEqual({
        seen: ['kasa', 'me', 'kitsune'],
        highScore: 410,
        bestNight: { memorized: 3 },
      });
    });

    it('最高点より低い得点では、最高点を下げない', () => {
      const record = { seen: ['kasa', 'me', 'kitsune'] as const, highScore: 9999, bestNight: { memorized: 3, reach: 9 } };

      expect(mergeRecord(record, playFixed('↓→・↑→→↓↑↑←←↓'))).toBe(record);
    });
  });

  describe('一夜で見覚えた数の自己最高', () => {
    const FULL_NIGHT = '↓→・↑→→↓↑↑←←↓';
    const CAUGHT = '↓→・↑←←←';

    it('遊んでいる途中では残さず、夜が終わったときに残す', () => {
      expect(mergeRecord(INITIAL_RECORD, playFixed('↓→・↑')).bestNight).toBeUndefined();
      expect(mergeRecord(INITIAL_RECORD, playFixed(CAUGHT)).bestNight).toEqual({ memorized: 1 });
    });

    it('前より多く見覚えた夜だけが、書き換える（届く数も、その夜のものに替わる）', () => {
      const record = { seen: ['kasa', 'me', 'kitsune'] as const, highScore: 9999 };

      expect(mergeRecord({ ...record, bestNight: { memorized: 2, reach: 11 } }, playFixed(FULL_NIGHT)).bestNight).toEqual({ memorized: 3 });
      expect(mergeRecord({ ...record, bestNight: { memorized: 4, reach: 11 } }, playFixed(FULL_NIGHT)).bestNight).toEqual({
        memorized: 4,
        reach: 11,
      });
    });

    it('1体も見覚えなかった夜は、残さない', () => {
      expect(mergeRecord(INITIAL_RECORD, playFixed('・・・'))).toEqual(INITIAL_RECORD);
    });

    it('途中の刻からやり直した夜は、数えない', () => {
      const retried = toActions(FULL_NIGHT).reduce(
        (session: Session, action: PlayerAction) => advanceSession(BOARDS, session, action),
        retryHour(BOARDS, playFixed('・・・'), 'play-2')
      );

      expect(retried.game).toMatchObject({ status: 'survived', score: 410 });
      expect(mergeRecord(INITIAL_RECORD, retried)).toEqual({ seen: ['kasa', 'me', 'kitsune'], highScore: 0 });
      expect(fillReach({ ...INITIAL_RECORD, bestNight: { memorized: 3 } }, retried, 9).bestNight).toEqual({ memorized: 3 });
    });

    it('その夜に届く数は、あとから足す。自分のほうが多ければ、自分の数にする', () => {
      const night = playFixed(FULL_NIGHT);
      const record = mergeRecord(INITIAL_RECORD, night);

      expect(fillReach(record, night, 4).bestNight).toEqual({ memorized: 3, reach: 4 });
      expect(fillReach(record, night, 2).bestNight).toEqual({ memorized: 3, reach: 3 });
    });

    it('自己最高でない夜の届く数や、遊んでいる途中の届く数は、足さない', () => {
      const better = { ...INITIAL_RECORD, bestNight: { memorized: 5 } };
      const filled = { ...INITIAL_RECORD, bestNight: { memorized: 3, reach: 11 } };

      expect(fillReach(better, playFixed(FULL_NIGHT), 9)).toBe(better);
      expect(fillReach(filled, playFixed(FULL_NIGHT), 9)).toBe(filled);
      expect(fillReach(INITIAL_RECORD, playFixed('↓→・↑'), 9)).toBe(INITIAL_RECORD);
    });
  });

  describe('parseRecord', () => {
    // 自己最高ができる前の版が、実際に書いた値（番号 20261225 を夜明けまで遊んだもの）
    const FROM_PREVIOUS_VERSION =
      '{"seen":["oni","hi","kasa","biwa","wa","me","kubi","kitsune","neko","okami","ten"],"highScore":2310}';

    it('自己最高の無い、前の版の保存は、形も最高点もそのまま読み、自己最高はまだ無いものとする', () => {
      const record = parseRecord(JSON.parse(FROM_PREVIOUS_VERSION));

      expect(record?.seen).toHaveLength(11);
      expect(record?.highScore).toBe(2310);
      expect(record).not.toHaveProperty('bestNight');
      expect(JSON.stringify(record)).toBe(FROM_PREVIOUS_VERSION);
    });

    it('自己最高を読める。届く数は無くてもよい', () => {
      expect(parseRecord({ seen: ['oni'], highScore: 1, bestNight: { memorized: 9, reach: 11 } })?.bestNight).toEqual({ memorized: 9, reach: 11 });
      expect(parseRecord({ seen: ['oni'], highScore: 1, bestNight: { memorized: 9 } })?.bestNight).toEqual({ memorized: 9 });
    });

    it.each([
      ['数でない', { memorized: '9' }],
      ['0', { memorized: 0 }],
      ['12より多い', { memorized: 13 }],
      ['届く数が、見覚えた数より少ない', { memorized: 9, reach: 8 }],
      ['届く数が12より多い', { memorized: 9, reach: 13 }],
      ['null', null],
    ])('自己最高だけが壊れていれば（%s）、それだけを捨て、形と最高点は守る', (_name, bestNight) => {
      expect(parseRecord({ seen: ['oni'], highScore: 410, bestNight })).toEqual({ seen: ['oni'], highScore: 410 });
    });

    it('正しい形の値は、そのまま読める', () => {
      expect(parseRecord({ seen: ['oni', 'kasa'], highScore: 410 })).toEqual({ seen: ['oni', 'kasa'], highScore: 410 });
    });

    it('覚えた形は、名簿の順に並べ直し、重複を除く', () => {
      expect(parseRecord({ seen: ['nue', 'oni', 'nue'], highScore: 0 })?.seen).toEqual(['oni', 'nue']);
    });

    it.each([
      ['null', null],
      ['文字列', 'oni'],
      ['配列', []],
      ['seen が無い', { highScore: 0 }],
      ['seen が配列でない', { seen: 'oni', highScore: 0 }],
      ['名簿にない妖怪', { seen: ['kappa'], highScore: 0 }],
      ['highScore が無い', { seen: [] }],
      ['highScore が文字列', { seen: [], highScore: '410' }],
      ['highScore が負', { seen: [], highScore: -1 }],
      ['highScore が小数', { seen: [], highScore: 1.5 }],
      ['highScore が NaN', { seen: [], highScore: NaN }],
    ])('%s は、壊れた値として undefined を返す', (_name, value) => {
      expect(parseRecord(value)).toBeUndefined();
    });
  });
});
