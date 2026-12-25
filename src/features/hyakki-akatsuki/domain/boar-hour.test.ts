import { BOAR_HOUR, isWalkable } from './boar-hour';
import { BOARD_SIZE, isInsideBoard } from './position';
import { createInitialState, resolveTurn } from './turn';
import type { GameState, PlayerAction } from './turn';

const ACTIONS: Readonly<Record<string, PlayerAction>> = {
  '↑': { kind: 'move', direction: 'up' },
  '↓': { kind: 'move', direction: 'down' },
  '←': { kind: 'move', direction: 'left' },
  '→': { kind: 'move', direction: 'right' },
  '・': { kind: 'wait' },
};

// 手を受け付けなくなったら（見つかった・終わった）、そこで止まる
const playBoarHour = (sequence: string): GameState =>
  [...sequence].reduce((state, symbol) => {
    const result = resolveTurn(BOAR_HOUR, state, ACTIONS[symbol]);
    return result.ok ? result.value : state;
  }, createInitialState(BOAR_HOUR));

describe('BOAR_HOUR（亥の刻・美福門の前の盤面）', () => {
  it('手数は12手である', () => {
    expect(BOAR_HOUR.turnLimit).toBe(12);
  });

  it('上の1列は築地塀で、中央だけが門である', () => {
    const topRow = Array.from({ length: BOARD_SIZE }, (_, x) => BOAR_HOUR.terrainAt({ x, y: 0 }));

    expect(topRow).toEqual(['wall', 'wall', 'wall', 'gate', 'wall', 'wall', 'wall']);
  });

  it('塀と門には入れず、それ以外の盤面の中のマスには入れる', () => {
    expect(isWalkable(BOAR_HOUR, { x: 0, y: 0 })).toBe(false);
    expect(isWalkable(BOAR_HOUR, { x: 3, y: 0 })).toBe(false);
    expect(isWalkable(BOAR_HOUR, { x: 3, y: 1 })).toBe(true);
    expect(isWalkable(BOAR_HOUR, { x: 7, y: 3 })).toBe(false);
  });

  it('行列は4体で、名簿の順（鬼・傘・目・狐）に、鬼を先頭にして入る', () => {
    expect(BOAR_HOUR.members.map((member) => member.yokai)).toEqual(['oni', 'kasa', 'me', 'kitsune']);
    expect(BOAR_HOUR.members[0].delay).toBe(0);
  });

  it('出発の時差は後ろの妖怪ほど大きく、全員が12手のうちに盤面へ入る', () => {
    const delays = BOAR_HOUR.members.map((member) => member.delay);

    expect(delays).toEqual([...delays].sort((a, b) => a - b));
    expect(new Set(delays).size).toBe(delays.length);
    expect(Math.max(...delays)).toBeLessThan(BOAR_HOUR.turnLimit);
  });

  it('行列は右端（大宮大路）から入る', () => {
    expect(BOAR_HOUR.path[0].x).toBe(BOARD_SIZE - 1);
  });

  it('道筋は、先頭の鬼が12手のあいだ歩けるだけあり、盤面の中の入れるマスだけを通る', () => {
    const { path } = BOAR_HOUR;

    expect(path.length).toBeGreaterThanOrEqual(BOAR_HOUR.turnLimit + 1);
    expect(path.every((cell) => isInsideBoard(cell) && isWalkable(BOAR_HOUR, cell))).toBe(true);
  });

  it('道筋の隣り合うマスは、上下左右に1マスだけ離れている', () => {
    const { path } = BOAR_HOUR;
    const distances = path.slice(1).map((cell, i) => Math.abs(cell.x - path[i].x) + Math.abs(cell.y - path[i].y));

    expect(distances.every((distance) => distance === 1)).toBe(true);
  });

  it('プレイヤーは入れるマスから始まる', () => {
    expect(isWalkable(BOAR_HOUR, BOAR_HOUR.playerStart)).toBe(true);
  });

  describe('遊んだときの結果（入力列から決まる）', () => {
    it('その場で待ち続けると、見つかる', () => {
      expect(playBoarHour('・・・・・・・・・・・・')).toMatchObject({ status: 'caught', score: 0 });
    });

    it('南の端へ下がって待つだけなら、生き延びるが、得点は刻の 50 点だけである', () => {
      expect(playBoarHour('↓↓↓・・・・・・・・・')).toMatchObject({
        step: 12,
        status: 'survived',
        score: 50,
        memorized: [],
      });
    });

    it('近づけば、傘・目・狐を見覚えて生き延びられる', () => {
      // 4手目に傘、5手目に目、6手目に狐（3手連続）、12手目に傘をもう一度
      expect(playBoarHour('↓→・↑→→↓↑↑←←↓')).toEqual({
        player: { x: 4, y: 3 },
        step: 12,
        status: 'survived',
        score: 100 + (100 + 20) + (100 + 30) + 10 + 50,
        streak: 1,
        memorized: ['kasa', 'me', 'kitsune'],
        alerted: ['kasa'],
      });
    });

    it('見覚えた直後の手で、その妖怪の隣に入ると見つかる', () => {
      // 4手目に (4,3) で傘を見覚える。5手目に左の (3,3) へ動くと、進んできた傘 (3,2) の真下で、気づかれている
      expect(playBoarHour('↓→・↑←')).toMatchObject({ step: 5, status: 'caught', score: 100, memorized: ['kasa'] });
    });
  });
});
