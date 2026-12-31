import { advanceSession, enterNextHour, hourScoresOf, nightStatusOf, startSession, toPlayLog } from './session';
import type { Session } from './session';
import type { HourBoard } from '../domain/hour-board';
import { adoptNight } from '../domain/evaluate';
import { sumGains } from '../domain/score';
import { NO_CHARMS } from '../domain/turn';
import type { PlayerAction } from '../domain/turn';
import { BOARD_BASE, toActions } from '../test-helpers';

// 狐（斜め4マスが危険）が3行目を右から左へ歩く
const foxBoard: HourBoard = {
  ...BOARD_BASE,
  turnLimit: 5,
  playerStart: { x: 5, y: 5 },
  terrainAt: () => 'ground',
  path: [
    { x: 6, y: 3 },
    { x: 5, y: 3 },
    { x: 4, y: 3 },
  ],
  members: [{ yokai: 'kitsune', delay: 0 }],
};

const BOARDS = [foxBoard, foxBoard];
const UP: PlayerAction = { kind: 'move', direction: 'up' };
const DOWN: PlayerAction = { kind: 'move', direction: 'down' };
const WAIT: PlayerAction = { kind: 'wait' };

const start = (board: HourBoard = foxBoard): Session => startSession([board, board], 'play-1', 7);

describe('session（1回のプレイと、その記録）', () => {
  it('始めたときは、最初の刻の最初の状態で、手番の記録は空である', () => {
    expect(start()).toMatchObject({
      playId: 'play-1',
      seed: 7,
      hourIndex: 0,
      hourCount: 2,
      game: { step: 0, status: 'playing' },
      turns: [],
    });
  });

  it('手を打つと、状態が進み、その手番の記録が1つ増える', () => {
    const session = advanceSession(BOARDS, start(), { kind: 'move', direction: 'up' });

    expect(session.game).toMatchObject({ step: 1, memorized: ['kitsune'] });
    expect(session.turns).toEqual([
      { hour: 'boar', step: 1, action: 'up', safeMoves: 5, memorizeMoves: 1, sighted: ['kitsune'] },
    ]);
  });

  it('解決できない手（入れないマス）では、何も変わらない', () => {
    const cornered = { ...foxBoard, playerStart: { x: 0, y: 6 } };
    const session = start(cornered);

    expect(advanceSession([cornered, cornered], session, { kind: 'move', direction: 'down' })).toBe(session);
  });

  it('プレイログに直すと、id・盤面の番号・結果・得点・手番の記録がそろう', () => {
    const session = advanceSession(BOARDS, start(), { kind: 'move', direction: 'up' });

    expect(toPlayLog(session)).toEqual({ id: 'play-1', seed: 7, status: 'playing', score: 100, turns: session.turns });
  });

  describe('刻の変わり目', () => {
    // 1手目に狐を見覚え、あとは下がって待つ（5手で刻が終わる）
    const clearHour = (session: Session): Session =>
      [UP, DOWN, DOWN, WAIT, WAIT].reduce((current, action) => advanceSession(BOARDS, current, action), session);

    it('遊んでいるあいだは playing、刻を生き延びると hour-cleared になる', () => {
      expect(nightStatusOf(start())).toBe('playing');
      expect(nightStatusOf(clearHour(start()))).toBe('hour-cleared');
    });

    it('刻を生き延びたあとは、次の刻へ移るまで手を打てない', () => {
      const cleared = clearHour(start());

      expect(advanceSession(BOARDS, cleared, WAIT)).toBe(cleared);
    });

    it('次の刻へ移ると、開始位置と0手目に戻り、得点・見覚えた種・御札を持ち越す', () => {
      const cleared = clearHour(start());
      const next = enterNextHour(BOARDS, cleared);

      expect(next).toMatchObject({
        hourIndex: 1,
        game: {
          player: foxBoard.playerStart,
          step: 0,
          status: 'playing',
          score: cleared.game.score,
          streak: 0,
          memorized: ['kitsune'],
          charms: cleared.game.charms,
        },
      });
      expect(next.turns).toEqual(cleared.turns);
    });

    it('遊んでいる途中や、見つかったあとは、次の刻へ移れない', () => {
      const playing = start();

      expect(enterNextHour(BOARDS, playing)).toBe(playing);
    });

    it('最後の刻を生き延びると survived（夜明け）になり、その先へは移れない', () => {
      const dawn = clearHour(enterNextHour(BOARDS, clearHour(start())));

      expect(nightStatusOf(dawn)).toBe('survived');
      expect(enterNextHour(BOARDS, dawn)).toBe(dawn);
      expect(dawn.turns).toHaveLength(10);
    });

    it('プレイログの結果は、刻の変わり目では playing、夜明けでは survived になる', () => {
      const cleared = clearHour(start());

      expect(toPlayLog(cleared).status).toBe('playing');
      expect(toPlayLog(clearHour(enterNextHour(BOARDS, cleared))).status).toBe('survived');
    });

    it('2つ目の刻では、前の刻で見覚えた種は 10 点にしかならない', () => {
      const second = advanceSession(BOARDS, enterNextHour(BOARDS, clearHour(start())), UP);

      expect(second.game.score - clearHour(start()).game.score).toBe(10);
    });
  });

  describe('図鑑文と、見つかったときの一言のための印', () => {
    it('今夜はじめて見覚えた手では、その妖怪を newlyMemorized に入れる', () => {
      expect(advanceSession(BOARDS, start(), UP).newlyMemorized).toEqual(['kitsune']);
    });

    it('次の手で新しい見覚えがなければ、空に戻る', () => {
      const session = [UP, DOWN].reduce((current, action) => advanceSession(BOARDS, current, action), start());

      expect(session.newlyMemorized).toEqual([]);
    });

    it('前の刻で見覚えた妖怪にもう一度会っても、入れない', () => {
      const cleared = [UP, DOWN, DOWN, WAIT, WAIT].reduce((current, action) => advanceSession(BOARDS, current, action), start());
      const next = enterNextHour(BOARDS, cleared);

      expect(next.newlyMemorized).toEqual([]);
      expect(advanceSession(BOARDS, next, UP).newlyMemorized).toEqual([]);
    });

    it('見つかって終わったら、見つけた妖怪を caughtBy に入れる', () => {
      // 襟の守りなしで、1手目に狐の真下で見覚え、2手目も隣へついて行く（気づかれているので見つかる）
      const unguarded: Session = { ...start(), game: { ...start().game, charms: NO_CHARMS } };
      const caught = [UP, { kind: 'move', direction: 'left' } as const].reduce(
        (current, action) => advanceSession(BOARDS, current, action),
        unguarded
      );

      expect(caught.game.status).toBe('caught');
      expect(caught.caughtBy).toBe('kitsune');
    });

    it('遊んでいるあいだは caughtBy は undefined', () => {
      expect(advanceSession(BOARDS, start(), UP).caughtBy).toBeUndefined();
    });
  });

  describe('得点の理由と、刻ごとの成績（番号 20261225 の四刻）', () => {
    const night = (adoptNight(20261225) ?? []).map(({ board }) => board);
    // 手を順に打ち、刻を生き延びたら次の刻へ進みながら、1手ごとの session を残す
    const playNight = (sequences: ReadonlyArray<string>): ReadonlyArray<Session> =>
      sequences.reduce<ReadonlyArray<Session>>(
        (played, sequence) =>
          toActions(sequence).reduce((sessions, action) => [...sessions, advanceSession(night, sessions[sessions.length - 1], action)], [
            ...played,
            enterNextHour(night, played[played.length - 1]),
          ]),
        [startSession(night, 'play-1', 20261225)]
      );
    const BEST = ['↓↓→↑・・→→↑↑・↑', '↑♪↓→→・→←←・↑↑↑↓↑', '・・→↑→・→↓←↑↓↓←・←↓', '↓←↓・←♪↑↑♪・↑・・←↓↓↑↓↑↓'];

    it.each([
      ['最善の手順（夜明けまで）', BEST, { status: 'survived', score: 2310 }],
      ['身代わりをはさんで見つかる手順', [BEST[0], '・・・・・・・・・・・・・・'], { status: 'caught', charms: { collar: 0, song: 1 } }],
    ])('%s のどの手でも、理由の点の合計が、増えた得点と一致する', (_name, sequences, expected) => {
      const sessions = playNight(sequences);
      const last = sessions[sessions.length - 1];

      expect(sessions.slice(1).map(({ gains }) => sumGains(gains))).toEqual(
        sessions.slice(1).map(({ game }, index) => game.score - sessions[index].game.score)
      );
      expect(last.game).toMatchObject(expected);
    });

    it('次の刻へ移ると、理由は消える', () => {
      const sessions = playNight([BEST[0], '']);

      expect(sessions[sessions.length - 2].gains).not.toEqual([]);
      expect(sessions[sessions.length - 1]).toMatchObject({ hourIndex: 1, gains: [] });
    });

    it('刻ごとの成績は、始めた刻だけを並べ、合計がいまの得点と見覚えの数になる', () => {
      const sessions = playNight([BEST[0], BEST[1].slice(0, 8)]);
      const last = sessions[sessions.length - 1];
      const hours = hourScoresOf(night, last);

      expect(hours.map(({ hour }) => hour)).toEqual(['boar', 'rat']);
      expect(hours[0]).toEqual({ hour: 'boar', score: 410, memorized: 3 });
      expect(hours.reduce((total, { score }) => total + score, 0)).toBe(last.game.score);
      expect(hours.reduce((total, { memorized }) => total + memorized, 0)).toBe(last.game.memorized.length);
    });

    it('見つかって終わったら、見つけた妖怪の危険マスを caughtCells に残し、自分のマスを含む', () => {
      const sessions = playNight(['・・・']);
      const last = sessions[sessions.length - 1];

      expect(last).toMatchObject({ game: { status: 'caught' }, caughtBy: 'oni' });
      expect(last.caughtCells).toContainEqual(last.game.player);
      expect(sessions[sessions.length - 2].caughtCells).toEqual([]);
    });
  });
});
