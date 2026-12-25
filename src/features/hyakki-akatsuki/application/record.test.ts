import { INITIAL_RECORD, mergeRecord, parseRecord } from './record';
import { advanceSession, startSession } from './session';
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
      expect(mergeRecord(INITIAL_RECORD, caught)).toEqual({ seen: ['kasa'], highScore: caught.game.score });
    });

    it('夜明けまで生き延びたら、得点が最高点になる', () => {
      expect(mergeRecord(INITIAL_RECORD, playFixed('↓→・↑→→↓↑↑←←↓'))).toEqual({
        seen: ['kasa', 'me', 'kitsune'],
        highScore: 410,
      });
    });

    it('最高点より低い得点では、最高点を下げない', () => {
      const record = { seen: ['kasa', 'me', 'kitsune'] as const, highScore: 9999 };

      expect(mergeRecord(record, playFixed('↓→・↑→→↓↑↑←←↓'))).toBe(record);
    });
  });

  describe('parseRecord', () => {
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
