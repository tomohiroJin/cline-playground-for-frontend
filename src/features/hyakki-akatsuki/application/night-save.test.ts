import { restoreNight, savedNightOf, parseSavedNight } from './night-save';
import type { SavedNight } from './night-save';
import { advanceSession, enterNextHour, retryHour, startSession } from './session';
import type { Session } from './session';
import { adoptNight } from '../domain/evaluate';
import { toActions } from '../test-helpers';

const SEED = 20261225;
const BOARDS = (adoptNight(SEED) ?? []).map(({ board }) => board);
const PLACE = { date: '2026-12-25', mode: 'tonight' as const };
const start = (): Session => startSession(BOARDS, 'play-1', SEED);
const play = (session: Session, sequence: string): Session =>
  toActions(sequence).reduce((current, action) => advanceSession(BOARDS, current, action), session);
const CLEAR_BOAR = '↓↓→↑・・→→↑↑・↑';

// 保存して（JSON を通して）読み直し、手を打ち直す
const roundTrip = (session: Session): Session | undefined => {
  const saved = parseSavedNight(JSON.parse(JSON.stringify(savedNightOf(session, PLACE, ['oni']))));
  return saved && restoreNight(BOARDS, saved)?.session;
};

describe('night-save（途中の夜の保存）', () => {
  it('打った手の列だけを残し、大文字は歌いながらの手、「>」は次の刻', () => {
    const inRat = play(enterNextHour(BOARDS, play(start(), CLEAR_BOAR)), '↑♪↓・');

    expect(savedNightOf(inRat, PLACE, ['oni'])).toEqual({
      date: '2026-12-25',
      mode: 'tonight',
      seed: SEED,
      playId: 'play-1',
      seenBefore: ['oni'],
      inputs: 'ddruwwrruuwu>uDw',
      score: inRat.game.score,
    });
  });

  it.each([
    ['刻の途中', (): Session => play(start(), '↓↓→↑')],
    ['刻の変わり目', (): Session => play(start(), CLEAR_BOAR)],
    ['次の刻に入ったところ', (): Session => enterNextHour(BOARDS, play(start(), CLEAR_BOAR))],
    ['歌を使ったあと', (): Session => play(enterNextHour(BOARDS, play(start(), CLEAR_BOAR)), '↑♪↓→→・→')],
    ['襟の守りを使ったあと', (): Session => play(start(), '・・')],
    ['見つかった刻からやり直したあと', (): Session => play(retryHour(BOARDS, play(start(), '・・・'), 'play-1'), '↓↓→')],
  ])('%sでも、打ち直すと、手番の記録もやり直した印も含めて、同じ状態になる', (_name, build) => {
    const session = build();

    expect(session.game.status).not.toBe('caught');
    expect(roundTrip(session)).toEqual(session);
  });

  it('続きから同じ手を打てば、通して打ったときと同じ状態になる', () => {
    const resumed = roundTrip(play(start(), '↓↓→↑・'));

    expect(resumed && play(resumed, '・→→↑↑・↑')).toEqual(play(start(), CLEAR_BOAR));
  });

  it('まだ1手も打っていない夜と、終わった夜は、残さない', () => {
    expect(savedNightOf(start(), PLACE, [])).toBeUndefined();
    expect(savedNightOf(play(start(), '・・・'), PLACE, [])).toBeUndefined();
  });

  describe('壊れた保存', () => {
    const good = savedNightOf(play(start(), '↓↓→↑'), PLACE, []) as SavedNight;

    it.each([
      ['形が違う', []],
      ['無い', null],
      ['日付が実在しない', { ...good, date: '2026-02-30' }],
      ['番号が数でない', { ...good, seed: '20261225' }],
      ['盤面の種類が違う', { ...good, mode: 'other' }],
      ['手の列に知らない字がある', { ...good, inputs: 'ddx' }],
      ['手の列が空', { ...good, inputs: '' }],
      ['名簿にない妖怪がいる', { ...good, seenBefore: ['neko', 'kappa'] }],
      ['得点が無い', { ...good, score: undefined }],
      ['回の id が無い', { ...good, playId: undefined }],
    ])('%sなら、読まない', (_name, value) => {
      expect(parseSavedNight(value)).toBeUndefined();
    });

    it.each([
      ['入れないマスへ動く手がある', { inputs: 'uuu' }],
      ['刻の途中で次の刻へ進んでいる', { inputs: 'dd>' }],
      ['見つかっていないのに、やり直している', { inputs: 'dd!' }],
      ['もう終わった夜', { inputs: 'www', score: 0 }],
      ['得点が、打ち直した結果と合わない', { score: 9999 }],
    ])('%s保存は、続けられない', (_name, broken) => {
      expect(restoreNight(BOARDS, { ...good, ...broken })).toBeUndefined();
    });
  });
});
