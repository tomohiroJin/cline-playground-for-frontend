import { caveRooms, roomName } from './cave-layout';

describe('caveRooms - 鍵の部屋の割り当て', () => {
  it('1周目は、檻が右下・コウモリが右上・ミミックが左下', () => {
    expect(caveRooms(1)).toEqual({ cage: 9, bat: 4, mimic: 5 });
  });

  it('続く3周のあいだ、どの仕掛けも同じ部屋に来ない', () => {
    for (let loop = 1; loop <= 6; loop++) {
      const rounds = [0, 1, 2].map(i => caveRooms(loop + i));
      for (const gimmick of ['cage', 'bat', 'mimic'] as const) {
        expect(new Set(rounds.map(rooms => rooms[gimmick])).size).toBe(3);
      }
    }
  });

  it('どの周でも、3つの仕掛けが鍵の部屋（4・5・9）に1つずつ入る', () => {
    for (let loop = 1; loop <= 12; loop++) {
      expect(Object.values(caveRooms(loop)).sort()).toEqual([4, 5, 9]);
    }
  });
});

describe('roomName - 部屋の名前', () => {
  it('仕掛けの名前は、入れ替わった先の部屋に付く', () => {
    expect(roomName(1, 4)).toBe('BAT NEST');
    expect(roomName(2, 9)).toBe('BAT NEST');
    expect(roomName(2, 5)).toBe('CAGE ROOM');
    expect(roomName(2, 4)).toBe('MIMIC DEN');
  });

  it('ほかの部屋の名前は変わらない', () => {
    expect(roomName(1, 10)).toBe('THE DOOR');
    expect(roomName(2, 10)).toBe('THE DOOR');
  });
});
