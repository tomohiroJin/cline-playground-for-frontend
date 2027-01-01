import { closenessOf, cuesBetween, parseSoundChoice } from './night-sound';
import { advanceSession, enterNextHour, retryHour, startSession } from './session';
import type { Session } from './session';
import type { HourBoard } from '../domain/hour-board';
import { createInitialState } from '../domain/turn';
import { BOARD_BASE, FIXED_BOAR_HOUR, playSequence, toActions } from '../test-helpers';

const BOARDS = [FIXED_BOAR_HOUR, FIXED_BOAR_HOUR];
const start = (): Session => startSession(BOARDS, 'a', 1);

const play = (session: Session, sequence: string): Session =>
  toActions(sequence).reduce((current, action) => advanceSession(BOARDS, current, action), session);

/** 入力列を打った、最後の1手の音 */
const lastCues = (sequence: string, from: Session = start()): ReadonlyArray<string> => {
  const tokens = sequence.match(/♪?[↑↓←→・]/gu) ?? [];
  const before = play(from, tokens.slice(0, -1).join(''));
  return cuesBetween(before, play(before, tokens[tokens.length - 1]));
};

describe('cuesBetween（手のあとに鳴らす音）', () => {
  it('歩けば足音、待てば「どっこいしょ」の音だけが鳴る', () => {
    expect(lastCues('↓')).toEqual(['step']);
    expect(lastCues('↓・')).toEqual(['rest']);
  });

  it('新しい形を見覚えた手では、足音に墨の音が重なる。見覚え済みの形なら、短い筆の音になる', () => {
    // 最善の手順。見覚えた手ごとに、新しい形かどうかを session と見比べる
    const tokens = toActions('↓→・↑→→↓↑↑←←↓');
    const heard = tokens.reduce<{ readonly session: Session; readonly isMatched: boolean; readonly kinds: ReadonlyArray<string> }>(
      ({ session, isMatched, kinds }, action) => {
        const next = advanceSession(BOARDS, session, action);
        const cues = cuesBetween(session, next);
        const expected = next.newlyMemorized.length > 0 ? 'ink' : next.game.alerted.length > 0 ? 'sight' : undefined;
        return { session: next, isMatched: isMatched && cues[1] === expected, kinds: [...kinds, ...cues] };
      },
      { session: start(), isMatched: true, kinds: [] }
    );

    expect(heard.isMatched).toBe(true);
    expect(heard.kinds).toEqual(expect.arrayContaining(['ink', 'sight']));
  });

  it('襟の守りが身代わりになった手と、見つかった手では、その音だけが鳴る', () => {
    // 鬼の前へ出て、守りを使い、続けて見つかる
    const guarded = play(start(), '→');
    expect(guarded.game.guarded).toBe(true);
    expect(cuesBetween(start(), guarded)).toEqual(['guard']);

    const caught = advanceSession(BOARDS, { ...start(), game: createInitialState(FIXED_BOAR_HOUR, { collar: 0, song: 0 }) }, toActions('→')[0]);
    expect(caught.game.status).toBe('caught');
    expect(cuesBetween(start(), caught)).toEqual(['caught']);
  });

  it('歌いながらの手では、足音の代わりに歌が鳴る', () => {
    const session: Session = { ...start(), game: createInitialState(FIXED_BOAR_HOUR, { collar: 1, song: 1 }) };

    expect(cuesBetween(session, play(session, '♪↓'))).toEqual(['song']);
  });

  it('次の刻へ進むと鐘、最後の刻を生き延びると夜明けの音が鳴る', () => {
    const cleared = play(start(), '↓→・↑→→↓↑↑←←↓');
    expect(cleared.game.status).toBe('survived');
    const next = enterNextHour(BOARDS, cleared);

    expect(cuesBetween(cleared, next)).toEqual(['hour']);
    expect(lastCues('↓→・↑→→↓↑↑←←↓', next)).toContain('dawn');
  });

  it('打てなかった手、始めからのやり直し、刻の始めからのやり直しでは、何も鳴らさない', () => {
    const session = play(start(), '↓↓↓');
    expect(cuesBetween(session, play(session, '↓'))).toEqual([]);
    expect(cuesBetween(session, startSession(BOARDS, 'b', 1))).toEqual([]);

    const caught = advanceSession(BOARDS, { ...start(), game: createInitialState(FIXED_BOAR_HOUR, { collar: 0, song: 0 }) }, toActions('→')[0]);
    expect(cuesBetween(caught, retryHour(BOARDS, caught, 'c'))).toEqual([]);
  });
});

describe('closenessOf（妖怪の近さ。0〜2）', () => {
  const boardWith = (x: number, y: number): HourBoard => ({
    ...BOARD_BASE,
    ...FIXED_BOAR_HOUR,
    path: [{ x, y }, { x: x - 1, y }],
    members: [{ yokai: 'kasa', delay: 0 }],
  });

  it.each([
    ['隣（斜めも）', 4, 2, 2],
    ['2マス先', 5, 3, 1],
    ['3マス先', 6, 3, 0],
  ])('%s なら、いちばん近い1体で決まる', (_name, x, y, expected) => {
    const board = boardWith(x, y);
    expect(closenessOf(board, createInitialState(board))).toBe(expected);
  });

  it('遊んでいないときは0', () => {
    expect(closenessOf(FIXED_BOAR_HOUR, playSequence(FIXED_BOAR_HOUR, '→', { collar: 0, song: 0 }))).toBe(0);
  });
});

describe('parseSoundChoice（保存した入・切）', () => {
  it.each([
    [{ on: true }, true],
    [{ on: false }, false],
    [{ on: 'true' }, undefined],
    [true, undefined],
    [null, undefined],
    [undefined, undefined],
  ])('%j は %j として読む', (value, expected) => {
    expect(parseSoundChoice(value)).toBe(expected);
  });
});
