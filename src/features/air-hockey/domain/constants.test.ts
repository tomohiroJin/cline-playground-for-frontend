import { CONSTANTS, getPlayerZone, getPlayerYBounds } from './constants';

const { WIDTH: W, HEIGHT: H } = CONSTANTS.CANVAS;

const MR = CONSTANTS.SIZES.MALLET;

describe('固定解像度', () => {
  it('CONSTANTS が 600x1200 の固定解像度である', () => {
    expect(CONSTANTS.CANVAS.WIDTH).toBe(600);
    expect(CONSTANTS.CANVAS.HEIGHT).toBe(1200);
  });

  it('マレットサイズが 42 である', () => {
    expect(CONSTANTS.SIZES.MALLET).toBe(42);
  });

  it('パックサイズが 21 である', () => {
    expect(CONSTANTS.SIZES.PUCK).toBe(21);
  });

  it('アイテムサイズが 24 である', () => {
    expect(CONSTANTS.SIZES.ITEM).toBe(24);
  });
});

describe('カムバック補正', () => {
  it('カムバック定数が定義されている', () => {
    expect(CONSTANTS.COMEBACK).toBeDefined();
    expect(CONSTANTS.COMEBACK.THRESHOLD).toBe(3);
    expect(CONSTANTS.COMEBACK.MALLET_BONUS).toBe(0.1);
    expect(CONSTANTS.COMEBACK.GOAL_REDUCTION).toBe(0.1);
  });
});

describe('ゾーンの境界', () => {
  it('player1（チーム1・下半分）ゾーンが正しい範囲', () => {
    const zone = getPlayerZone('player1', CONSTANTS);
    expect(zone.minX).toBeGreaterThanOrEqual(MR);
    expect(zone.maxX).toBeLessThanOrEqual(W);
    expect(zone.minY).toBeGreaterThan(H / 2);
    expect(zone.maxY).toBeLessThanOrEqual(H);
  });

  it('player2（チーム1・下半分）は player1 と同じゾーン', () => {
    const z1 = getPlayerZone('player1', CONSTANTS);
    const z2 = getPlayerZone('player2', CONSTANTS);
    expect(z2).toEqual(z1);
  });

  it('player3（チーム2・上半分）ゾーンが正しい範囲', () => {
    const zone = getPlayerZone('player3', CONSTANTS);
    expect(zone.minX).toBeGreaterThanOrEqual(0);
    expect(zone.maxX).toBeLessThanOrEqual(W);
    expect(zone.minY).toBeGreaterThanOrEqual(0);
    expect(zone.maxY).toBeLessThan(H / 2);
  });

  it('player4（チーム2・上半分）は player3 と同じゾーン', () => {
    const z3 = getPlayerZone('player3', CONSTANTS);
    const z4 = getPlayerZone('player4', CONSTANTS);
    expect(z4).toEqual(z3);
  });

  it('チーム1とチーム2のゾーンが Y 軸で分離している', () => {
    const team1 = getPlayerZone('player1', CONSTANTS);
    const team2 = getPlayerZone('player3', CONSTANTS);
    expect(team1.minY).toBeGreaterThan(team2.maxY);
  });

  it('既存の getPlayerYBounds が引き続き動作する', () => {
    const p1 = getPlayerYBounds('player1', CONSTANTS);
    const p2 = getPlayerYBounds('player2', CONSTANTS);
    expect(p1.minY).toBeGreaterThan(H / 2);
    expect(p2.maxY).toBeLessThan(H / 2);
  });
});
