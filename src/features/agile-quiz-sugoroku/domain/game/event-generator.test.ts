/**
 * createEvents - スプリントイベント生成のテスト
 *
 * ランダム依存関数の確定的テスト:
 * randomFn 注入で緊急対応の発生パスと非発生パスの両方を検証
 */
import { createEvents, getEmergencyRate, getVisibleEvents } from './event-generator';
import { CONFIG, EVENTS } from '../constants';

describe('createEvents - スプリントイベント生成', () => {
  it('7つの標準イベントが返される', () => {
    // Arrange & Act
    const events = createEvents(0, 0, Math.random);

    // Assert
    expect(events).toHaveLength(7);
  });

  it('最初のスプリントでは緊急対応が発生しない', () => {
    // Arrange
    const alwaysTrigger = () => 0;

    // Act
    const events = createEvents(0, 0, alwaysTrigger);

    // Assert
    const hasEmergency = events.some((e) => e.id === 'emergency');
    expect(hasEmergency).toBe(false);
  });

  it('2スプリント目以降で確率条件を満たすと緊急対応が挿入される', () => {
    // Arrange
    const alwaysTrigger = () => 0;

    // Act
    const events = createEvents(1, 0, alwaysTrigger);

    // Assert
    const hasEmergency = events.some((e) => e.id === 'emergency');
    expect(hasEmergency).toBe(true);
  });

  it('緊急対応は位置1〜3のいずれかに挿入される', () => {
    // Arrange: randomFn が常に 0 → position = minPosition(1) + floor(0 * 3) = 1
    const alwaysTrigger = () => 0;

    // Act
    const events = createEvents(1, 0, alwaysTrigger);

    // Assert
    expect(events[1].id).toBe('emergency');
  });

  it('確率が低く乱数が高い場合は緊急対応が発生しない', () => {
    // Arrange: 確率は base の 0.05 で、0.99 より小さい
    const neverTrigger = () => 0.99;

    // Act
    const events = createEvents(1, 0, neverTrigger);

    // Assert
    const hasEmergency = events.some((e) => e.id === 'emergency');
    expect(hasEmergency).toBe(false);
  });

  it('負債が高いと緊急対応の確率が上がる', () => {
    // Arrange: debt=100 → 上限の 0.6
    const justUnder = () => 0.59;

    // Act
    const events = createEvents(1, 100, justUnder);

    // Assert
    const hasEmergency = events.some((e) => e.id === 'emergency');
    expect(hasEmergency).toBe(true);
  });

  // ── ランダム依存: 緊急対応の挿入位置制御 ──────────────

  describe('緊急対応の挿入位置が randomFn で制御される', () => {
    it('randomFn=0.0 → position=minPosition(1)', () => {
      // Arrange: 常に0を返す → 発生判定も位置決定も0
      const randomFn = () => 0;

      // Act
      const events = createEvents(1, 0, randomFn);

      // Assert
      expect(events[CONFIG.emergency.minPosition].id).toBe('emergency');
    });

    it('randomFn=0.99 (位置決定時) → position=maxPosition-1', () => {
      // Arrange: 1回目=0(発生), 2回目=0.99(位置)
      let callCount = 0;
      const randomFn = () => {
        callCount++;
        return callCount === 1 ? 0 : 0.99;
      };

      // Act
      const events = createEvents(1, 0, randomFn);

      // Assert: position = 1 + floor(0.99 * 3) = 1 + 2 = 3
      const emergencyIndex = events.findIndex((e) => e.id === 'emergency');
      expect(emergencyIndex).toBeGreaterThanOrEqual(CONFIG.emergency.minPosition);
      expect(emergencyIndex).toBeLessThan(CONFIG.emergency.maxPosition);
    });
  });

  // ── 境界値テスト ──────────────────────────────────

  describe('境界値', () => {
    it('sprintNumber=0 では緊急対応が発生しない（境界値: 最初のスプリント）', () => {
      // Arrange: 必ず発生する乱数でも sprintNumber=0 なら発生しない
      const alwaysTrigger = () => 0;

      // Act
      const events = createEvents(0, 0, alwaysTrigger);

      // Assert
      expect(events.every((e) => e.id !== 'emergency')).toBe(true);
    });

    it('sprintNumber=1 は緊急対応が発生し得る（境界値: 2スプリント目）', () => {
      // Arrange
      const alwaysTrigger = () => 0;

      // Act
      const events = createEvents(1, 0, alwaysTrigger);

      // Assert
      expect(events.some((e) => e.id === 'emergency')).toBe(true);
    });

    it('負債が無ければ、確率は基本の5%', () => {
      const hasEmergency = (random: number) =>
        createEvents(1, 0, () => random).some((e) => e.id === 'emergency');
      expect(hasEmergency(0.049)).toBe(true);
      expect(hasEmergency(0.05)).toBe(false);
    });

    it('負債がいくら多くても、確率は60%で頭打ちになる', () => {
      const hasEmergency = (random: number) =>
        createEvents(1, 200, () => random).some((e) => e.id === 'emergency');
      expect(hasEmergency(0.59)).toBe(true);
      expect(hasEmergency(0.6)).toBe(false);
    });
  });
});

describe('getEmergencyRate - 緊急対応の発生確率', () => {
  it('最初のスプリントでは起きない', () => {
    expect(getEmergencyRate(0, 100, 'extreme')).toBe(0);
  });

  it.each([[0, 0.05], [15, 0.325], [30, 0.6], [60, 0.6]])('Normal の負債 %i なら %f', (debt, rate) => {
    expect(getEmergencyRate(1, debt)).toBeCloseTo(rate);
  });

  it('Hard と Extreme は上乗せがあるが、上限は変わらない', () => {
    expect(getEmergencyRate(1, 0, 'hard')).toBeCloseTo(0.25);
    expect(getEmergencyRate(1, 0, 'extreme')).toBeCloseTo(0.35);
    expect(getEmergencyRate(1, 60, 'extreme')).toBeCloseTo(0.6);
  });

  it('Easy では、同じ負債でも Normal の半分しか起きない', () => {
    [0, 15, 60].forEach((debt) => {
      expect(getEmergencyRate(1, debt, 'easy')).toBeCloseTo(getEmergencyRate(1, debt) / 2);
    });
  });
});

describe('getVisibleEvents - マスの列に見せるイベント', () => {
  /** 3番目のマスが緊急対応のスプリント */
  const events = EVENTS.map((event, i) => (i === 2 ? { ...event, id: 'emergency' } : event));
  const visibleIds = (currentIndex: number) => getVisibleEvents(events, currentIndex).map((e) => e.id);

  it('番が来るまでは、差し替える前の工程として見せる', () => {
    expect(visibleIds(0)).toEqual(EVENTS.map((e) => e.id));
    expect(visibleIds(1)).toEqual(EVENTS.map((e) => e.id));
  });

  it('番が来たときと、過ぎた後は緊急対応として見せる', () => {
    expect(visibleIds(2)[2]).toBe('emergency');
    expect(visibleIds(5)[2]).toBe('emergency');
  });
});
