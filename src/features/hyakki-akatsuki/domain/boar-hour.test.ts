import { BOAR_HOUR_ROSTER, createBoarHour, isWalkable } from './boar-hour';
import { BOARD_SIZE } from './position';
import { NO_CHARMS } from './turn';
import { FIXED_BOAR_HOUR, playSequence } from '../test-helpers';

const board = createBoarHour(
  [
    { x: 6, y: 2 },
    { x: 5, y: 2 },
  ],
  [0, 1, 3, 6]
);

describe('boar-hour（亥の刻・美福門の前の盤面）', () => {
  it('手数は12手で、プレイヤーは中央から始まる', () => {
    expect(board.turnLimit).toBe(12);
    expect(board.playerStart).toEqual({ x: 3, y: 3 });
  });

  it('上の1列は築地塀で、中央だけが門である', () => {
    const topRow = Array.from({ length: BOARD_SIZE }, (_, x) => board.terrainAt({ x, y: 0 }));

    expect(topRow).toEqual(['wall', 'wall', 'wall', 'gate', 'wall', 'wall', 'wall']);
  });

  it('塀と門には入れず、それ以外の盤面の中のマスには入れる', () => {
    expect(isWalkable(board, { x: 0, y: 0 })).toBe(false);
    expect(isWalkable(board, { x: 3, y: 0 })).toBe(false);
    expect(isWalkable(board, { x: 3, y: 1 })).toBe(true);
    expect(isWalkable(board, { x: 7, y: 3 })).toBe(false);
  });

  it('行列は4体で、名簿の順（鬼・傘・目・狐）に並ぶ', () => {
    expect(BOAR_HOUR_ROSTER).toEqual(['oni', 'kasa', 'me', 'kitsune']);
  });

  it('渡した道筋と、名簿の順の出発の時差から盤面を作る', () => {
    expect(board.path).toEqual([
      { x: 6, y: 2 },
      { x: 5, y: 2 },
    ]);
    expect(board.members).toEqual([
      { yokai: 'oni', delay: 0 },
      { yokai: 'kasa', delay: 1 },
      { yokai: 'me', delay: 3 },
      { yokai: 'kitsune', delay: 6 },
    ]);
  });

  describe('固定の盤面で遊んだときの結果（入力列から決まる）', () => {
    it('その場で待ち続けると、見つかる', () => {
      expect(playSequence(FIXED_BOAR_HOUR, '・・・・・・・・・・・・', NO_CHARMS)).toMatchObject({ status: 'caught', score: 0 });
    });

    it('南の端へ下がって待つだけなら、生き延びるが、得点は刻の 50 点だけである', () => {
      expect(playSequence(FIXED_BOAR_HOUR, '↓↓↓・・・・・・・・・')).toMatchObject({
        step: 12,
        status: 'survived',
        score: 50,
        memorized: [],
      });
    });

    it('近づけば、傘・目・狐を見覚えて生き延びられる', () => {
      // 4手目に傘、5手目に目、6手目に狐（3手連続）、12手目に傘をもう一度
      expect(playSequence(FIXED_BOAR_HOUR, '↓→・↑→→↓↑↑←←↓')).toEqual({
        player: { x: 4, y: 3 },
        step: 12,
        status: 'survived',
        score: 100 + (100 + 20) + (100 + 30) + 10 + 50,
        streak: 1,
        memorized: ['kasa', 'me', 'kitsune'],
        alerted: ['kasa'],
        // 3体そろったので、歌を1回分もらっている。守りは使っていない
        charms: { collar: 1, song: 1 },
        guarded: false,
      });
    });

    it('見覚えた直後の手で、その妖怪の隣に入ると見つかる', () => {
      // 4手目に (4,3) で傘を見覚える。5手目に左の (3,3) へ動くと、進んできた傘 (3,2) の真下で、気づかれている
      expect(playSequence(FIXED_BOAR_HOUR, '↓→・↑←', NO_CHARMS)).toMatchObject({
        step: 5,
        status: 'caught',
        score: 100,
        memorized: ['kasa'],
      });
    });

    it('同じ手でも、襟の守りがあれば身代わりになって続く', () => {
      expect(playSequence(FIXED_BOAR_HOUR, '↓→・↑←')).toMatchObject({
        step: 5,
        status: 'playing',
        charms: { collar: 0, song: 0 },
        guarded: true,
      });
    });
  });
});
