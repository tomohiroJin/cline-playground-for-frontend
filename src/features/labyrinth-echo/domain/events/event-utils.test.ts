/**
 * イベント選択の決定論的テスト
 */
import { pickEvent, findChainEvent, processChoice } from './event-utils';
import { SeededRandomSource } from './random';
import { createTestEvent, createTestFx, createTestPlayer } from '../../__tests__/helpers/factories';
import { createMetaState } from '../models/meta-state';
import type { GameEvent } from './event-utils';
import type { StatusEffectId } from '../models/player';

describe('pickEvent', () => {
  describe('決定論的選出', () => {
    it('同一seed + 同一プールで毎回同じイベントが選出される', () => {
      // Arrange
      const events: GameEvent[] = [
        createTestEvent({ id: 'e001', fl: [1] }),
        createTestEvent({ id: 'e002', fl: [1] }),
        createTestEvent({ id: 'e003', fl: [1] }),
      ];
      const meta = createMetaState();
      const fx = createTestFx();

      // Act
      const rng1 = new SeededRandomSource(42);
      const rng2 = new SeededRandomSource(42);
      const result1 = pickEvent({ events, floor: 1, usedIds: [], meta, fx, rng: rng1 });
      const result2 = pickEvent({ events, floor: 1, usedIds: [], meta, fx, rng: rng2 });

      // Assert
      expect(result1).not.toBeNull();
      expect(result1!.id).toBe(result2!.id);
    });
  });

  describe('フィルタリング', () => {
    it('フロアに含まれないイベントは除外される', () => {
      // Arrange
      const events: GameEvent[] = [
        createTestEvent({ id: 'e001', fl: [2] }), // フロア2のみ
      ];
      const meta = createMetaState();
      const fx = createTestFx();
      const rng = new SeededRandomSource(42);

      // Act
      const result = pickEvent({ events, floor: 1, usedIds: [], meta, fx, rng });

      // Assert
      expect(result).toBeNull();
    });

    it('使用済みIDのイベントは除外される', () => {
      // Arrange
      const events: GameEvent[] = [
        createTestEvent({ id: 'e001', fl: [1] }),
      ];
      const meta = createMetaState();
      const fx = createTestFx();
      const rng = new SeededRandomSource(42);

      // Act
      const result = pickEvent({ events, floor: 1, usedIds: ['e001'], meta, fx, rng });

      // Assert
      expect(result).toBeNull();
    });

    it('chainOnlyイベントは除外される', () => {
      // Arrange
      const events: GameEvent[] = [
        createTestEvent({ id: 'e001', fl: [1], chainOnly: true }),
      ];
      const meta = createMetaState();
      const fx = createTestFx();
      const rng = new SeededRandomSource(42);

      // Act
      const result = pickEvent({ events, floor: 1, usedIds: [], meta, fx, rng });

      // Assert
      expect(result).toBeNull();
    });

    it('metaCondが偽のイベントは除外される', () => {
      // Arrange
      const events: GameEvent[] = [
        createTestEvent({ id: 'e001', fl: [1], metaCond: () => false }),
      ];
      const meta = createMetaState();
      const fx = createTestFx();
      const rng = new SeededRandomSource(42);

      // Act
      const result = pickEvent({ events, floor: 1, usedIds: [], meta, fx, rng });

      // Assert
      expect(result).toBeNull();
    });

    it('metaCondが真のイベントは選出対象になる', () => {
      // Arrange
      const events: GameEvent[] = [
        createTestEvent({ id: 'e001', fl: [1], metaCond: () => true }),
      ];
      const meta = createMetaState();
      const fx = createTestFx();
      const rng = new SeededRandomSource(42);

      // Act
      const result = pickEvent({ events, floor: 1, usedIds: [], meta, fx, rng });

      // Assert
      expect(result).not.toBeNull();
      expect(result!.id).toBe('e001');
    });
  });

  // 確率分布検証のため、複数の seed で意図的に反復テストを実施
  describe('重み付け', () => {
    it('安息イベントの出現確率が上がる（重み2倍）', () => {
      // Arrange — 多数回実行して安息イベントの比率を確認
      const events: GameEvent[] = [
        createTestEvent({ id: 'e001', fl: [1], tp: 'exploration' }),
        createTestEvent({ id: 'e002', fl: [1], tp: 'rest' }),
      ];
      const meta = createMetaState();
      const fx = createTestFx();

      // Act — 100回試行
      const counts: Record<string, number> = { e001: 0, e002: 0 };
      for (let i = 1; i <= 100; i++) {
        const rng = new SeededRandomSource(i);
        const result = pickEvent({ events, floor: 1, usedIds: [], meta, fx, rng });
        if (result) counts[result.id]++;
      }

      // Assert — 安息イベントが通常より多く選ばれる
      expect(counts['e002']).toBeGreaterThan(counts['e001']);
    });

    it('chainBoostでチェインイベントの重みが増加する', () => {
      // Arrange
      const events: GameEvent[] = [
        createTestEvent({ id: 'e001', fl: [1], ch: [{ t: '通常', o: [{ c: 'default', r: '結果' }] }] }),
        createTestEvent({ id: 'e002', fl: [1], ch: [{ t: 'チェイン', o: [{ c: 'default', r: '結果', fl: 'chain:e100' }] }] }),
      ];
      const meta = createMetaState();
      const fx = createTestFx({ chainBoost: true });

      // Act — 100回試行
      const counts: Record<string, number> = { e001: 0, e002: 0 };
      for (let i = 1; i <= 100; i++) {
        const rng = new SeededRandomSource(i);
        const result = pickEvent({ events, floor: 1, usedIds: [], meta, fx, rng });
        if (result) counts[result.id]++;
      }

      // Assert — チェインイベントがより多く選ばれる
      expect(counts['e002']).toBeGreaterThan(counts['e001']);
    });
  });

  describe('境界値', () => {
    it('プール空時にnullを返す', () => {
      // Arrange
      const events: GameEvent[] = [];
      const meta = createMetaState();
      const fx = createTestFx();
      const rng = new SeededRandomSource(42);

      // Act
      const result = pickEvent({ events, floor: 1, usedIds: [], meta, fx, rng });

      // Assert
      expect(result).toBeNull();
    });

    it('プール1件時にそのイベントを返す', () => {
      // Arrange
      const events: GameEvent[] = [
        createTestEvent({ id: 'e001', fl: [1] }),
      ];
      const meta = createMetaState();
      const fx = createTestFx();
      const rng = new SeededRandomSource(42);

      // Act
      const result = pickEvent({ events, floor: 1, usedIds: [], meta, fx, rng });

      // Assert
      expect(result!.id).toBe('e001');
    });
  });
});

describe('findChainEvent', () => {
  it('IDに一致するイベントを返す', () => {
    // Arrange
    const events: GameEvent[] = [
      createTestEvent({ id: 'e001' }),
      createTestEvent({ id: 'e002' }),
    ];

    // Act
    const result = findChainEvent(events, 'e002');

    // Assert
    expect(result).not.toBeNull();
    expect(result!.id).toBe('e002');
  });

  it('IDに一致するイベントがない場合はnullを返す', () => {
    const events: GameEvent[] = [createTestEvent({ id: 'e001' })];
    const result = findChainEvent(events, 'nonexistent');
    expect(result).toBeNull();
  });
});

describe('processChoice の脱出', () => {
  const makeEvent = (fl?: string): GameEvent => createTestEvent({
    ch: [{ t: '扉を破る', o: [{ c: 'default', r: '', hp: -30, mn: -30, inf: 0, fl }] }],
  });
  const player = { hp: 20, maxHp: 28, mn: 10, maxMn: 13, inf: 0, statuses: [] };

  it('脱出の代償で体力・精神が尽きても、1 は残る', () => {
    const { drained } = processChoice({ event: makeEvent('escape'), choiceIdx: 0, player, fx: createTestFx(), diff: null });
    expect(drained).toMatchObject({ hp: 1, mn: 1 });
  });

  it('脱出でなければ 0 になる', () => {
    const { drained } = processChoice({ event: makeEvent(), choiceIdx: 0, player, fx: createTestFx(), diff: null });
    expect(drained).toMatchObject({ hp: 0, mn: 0 });
  });
});

describe('pickEvent の種別の絞り込み（道）', () => {
  const events: GameEvent[] = [
    createTestEvent({ id: 'a', fl: [1], tp: 'exploration' }),
    createTestEvent({ id: 'b', fl: [1], tp: 'trap' }),
  ];
  const pick = (extra: { types?: string[]; exceptType?: string | null }) =>
    [101, 2002, 30003, 400004, 5000005, 60000006].map(seed => pickEvent({
      events, floor: 1, usedIds: [], meta: createMetaState(), fx: createTestFx(), rng: new SeededRandomSource(seed), ...extra,
    })?.id);

  it('types を渡すと、その種別だけから選ぶ', () => {
    expect(new Set(pick({ types: ['trap'] }))).toEqual(new Set(['b']));
  });

  it('exceptType を渡すと、その種別を出さない', () => {
    expect(new Set(pick({ exceptType: 'trap' }))).toEqual(new Set(['a']));
    expect(new Set(pick({ exceptType: null }))).toEqual(new Set(['a', 'b']));
  });
});

describe('processChoice の損失の揺らぎ', () => {
  const event = createTestEvent({ ch: [{ t: '進む', o: [{ c: 'default', r: '', hp: -10, mn: 10, inf: 10 }] }] });
  const player = { hp: 50, maxHp: 50, mn: 10, maxMn: 50, inf: 0, statuses: [] };

  it('体力の減少だけが揺れ、回復と情報は変わらない', () => {
    const { mods } = processChoice({ event, choiceIdx: 0, player, fx: createTestFx(), diff: null, damageSwing: 1.3 });
    expect(mods).toEqual({ hp: -13, mn: 10, inf: 10 });
  });
});

describe('processChoice の画面に出すフラグ', () => {
  const shownFlag = (fl: string, statuses: StatusEffectId[] = [], fx = createTestFx()) =>
    processChoice({
      event: createTestEvent({ ch: [{ t: '休む', o: [{ c: 'default', r: '休んだ。', hp: 5, fl }] }] }),
      choiceIdx: 0, player: createTestPlayer({ statuses }), fx, diff: null,
    }).shownFlag;

  it('かかっている状態異常が治った時だけ、回復を伝える', () => {
    expect(shownFlag('remove:負傷', ['負傷', '混乱'])).toBe('remove:負傷');
    expect(shownFlag('remove:負傷', ['混乱'])).toBeUndefined();
  });

  it('新しくかかった状態異常だけを伝える（かかり済み・呪い耐性では出さない）', () => {
    expect(shownFlag('add:呪い')).toBe('add:呪い');
    expect(shownFlag('add:呪い', ['呪い'])).toBeUndefined();
    expect(shownFlag('add:呪い', [], createTestFx({ curseImmune: true }))).toBeUndefined();
  });

  it.each(['escape', 'shortcut', 'chain:e166', 'frag:f_lian_1'])('状態異常でないフラグ %s は、そのまま渡す', fl => {
    expect(shownFlag(fl)).toBe(fl);
  });
});
