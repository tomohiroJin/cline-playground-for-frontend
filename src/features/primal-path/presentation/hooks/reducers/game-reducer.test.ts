/**
 * game-reducer のテスト
 */
import { gameReducer } from './game-reducer';
import { makeRun, makeGameState, makeSave } from '../../../__tests__/test-helpers';
import { FRESH_SAVE } from '../../../domain/constants/save';
import { TREE as TREE_DATA } from '../../../domain/constants/tree';
import { EVOS } from '../../../domain/constants/evolution';
import { BOSS } from '../../../domain/constants/battle';
import { DIFFS } from '../../../domain/constants/difficulty';
import { scaleEnemy } from '../../../domain/battle/combat-calculator';
import { calcBoneReward } from '../../../domain/progression/run-service';
import { LOOP_SCALE_FACTOR } from '../../../domain/constants/scaling';
import { initialState } from '../use-game-state';
import { KEYSTONES } from '../../../domain/constants/keystone';

describe('gameReducer 不変条件', () => {
  it('HP が最大HP を超える状態になると不変条件違反', () => {
    // Arrange: hp > mhp の不正な RunState を BATTLE_TICK で注入
    const invalidRun = makeRun({ hp: 200, mhp: 100 });
    const state = makeGameState({ phase: 'battle' });

    // Act & Assert: BATTLE_TICK は nextRun をそのまま適用するため不変条件が検出される
    expect(() =>
      gameReducer(state, { type: 'BATTLE_TICK', nextRun: invalidRun }),
    ).toThrow(/HP.*maxHP/);
  });
});

describe('gameReducer', () => {
  describe('BUY_TREE_NODE バリデーション', () => {
    it('存在しないノードIDでは状態が変化しない', () => {
      const state = makeGameState({ save: { ...FRESH_SAVE, bones: 100, tree: {}, clears: 0, runs: 0, best: {} } });
      const next = gameReducer(state, { type: 'BUY_TREE_NODE', nodeId: 'non_existent_node' });
      expect(next.save.bones).toBe(100);
      expect(next.save.tree).toEqual({});
    });

    it('骨が不足している場合は購入できない', () => {
      const firstNode = TREE_DATA[0];
      if (!firstNode) return; // ツリーが空なら skip
      const state = makeGameState({ save: { ...FRESH_SAVE, bones: 0, tree: {}, clears: 0, runs: 0, best: {} } });
      const next = gameReducer(state, { type: 'BUY_TREE_NODE', nodeId: firstNode.id });
      expect(next.save.bones).toBe(0);
      expect(next.save.tree).toEqual({});
    });

    it('既に購入済みのノードは重複購入できない', () => {
      const firstNode = TREE_DATA[0];
      if (!firstNode) return;
      const state = makeGameState({
        save: { ...FRESH_SAVE, bones: 999, tree: { [firstNode.id]: 1 }, clears: 0, runs: 0, best: {} },
      });
      const next = gameReducer(state, { type: 'BUY_TREE_NODE', nodeId: firstNode.id });
      expect(next.save.bones).toBe(999); // 骨が減らない
    });
  });

  describe('ラン終了後に遅れて届く操作', () => {
    // 演出の待ち時間のあいだに時間切れになると、終了後に届く
    const late = [
      { type: 'PICK_BIOME', biome: 'glacier' },
      { type: 'PROCEED_TO_BATTLE' },
      { type: 'REVIVE_ALLY', allyIndex: 0, pct: 50 },
    ] as const;

    it.each(late)('$type では終わったランが再開しない', action => {
      const state = makeGameState({
        run: makeRun({ bE: 99, al: [{ n: '狩人', hp: 0, mhp: 10, atk: 1, t: 'tech', a: 0 }] }),
        phase: 'over',
        gameResult: false,
        pendingAwk: { id: 'sa_tech', t: 'tech', tier: 1 },
      });
      expect(gameReducer(state, action)).toBe(state);
    });
  });

  describe('ボス戦だけの被ダメージ', () => {
    it('ボス以外から受けた分は記録に含めない', () => {
      const run = makeRun({ dmgTaken: 80 });
      const next = gameReducer(makeGameState({ run, phase: 'over' }), { type: 'RECORD_RUN_END', won: true });
      expect(next.aggregate.lastBossDamageTaken).toBe(0);
    });

    it('ボスから受けた分を記録する', () => {
      const run = makeRun({ dmgTaken: 80, bossDmgTaken: 30 });
      const next = gameReducer(makeGameState({ run, phase: 'over' }), { type: 'RECORD_RUN_END', won: true });
      expect(next.aggregate.lastBossDamageTaken).toBe(30);
    });
  });

  describe('ラン終了から記録までの骨の加算', () => {
    const endings = [
      { name: '敗北', phase: 'battle', action: { type: 'GAME_OVER', won: false } },
      { name: '降伏', phase: 'battle', action: { type: 'SURRENDER' } },
      { name: 'エンドレスの撤退', phase: 'endless_checkpoint', action: { type: 'ENDLESS_RETIRE' } },
    ] as const;

    it.each(endings)('$name では報酬が1回だけ入る', ({ phase, action }) => {
      const state = makeGameState({
        run: makeRun({ bE: 50, bb: 0 }),
        phase,
        save: { ...FRESH_SAVE, bones: 100 },
      });
      const over = gameReducer(state, action);
      const recorded = gameReducer(over, { type: 'RECORD_RUN_END', won: false });

      expect(over.phase).toBe('over');
      expect(over.save.bones).toBeGreaterThan(100);
      expect(recorded.save.bones).toBe(over.save.bones);
    });
  });

  describe('プレイ時間の記録', () => {
    afterEach(() => { jest.restoreAllMocks(); });

    /** 開始から指定した秒数で勝利したときの状態を返す */
    const winAfter = (seconds: number) => {
      const clock = jest.spyOn(Date, 'now').mockReturnValue(1_000_000);
      const started = gameReducer(makeGameState(), { type: 'START_RUN', di: 0, loopOverride: 0, totemId: 'ember' });
      clock.mockReturnValue(1_000_000 + seconds * 1000);
      return gameReducer(started, { type: 'RECORD_RUN_END', won: true });
    };
    const isSpeedRunnerUnlocked = (state: ReturnType<typeof winAfter>) =>
      state.achievementStates.some(a => a.id === 'speed_runner' && a.unlocked);

    it('ランの開始から終了までの秒数を記録する', () => {
      const next = winAfter(400);
      expect(next.runStats[next.runStats.length - 1].playtimeSeconds).toBe(400);
    });

    it('5分を超えたクリアでは「疾風のごとく」を解除しない', () => {
      expect(isSpeedRunnerUnlocked(winAfter(301))).toBe(false);
    });

    it('5分以内のクリアで「疾風のごとく」を解除する', () => {
      expect(isSpeedRunnerUnlocked(winAfter(300))).toBe(true);
    });
  });

  describe('SELECT_EVO maxEvo ガード', () => {
    it('maxEvo に達している場合、進化をスキップしてバトルへ直行する', () => {
      const evo = EVOS[0];
      const run = makeRun({
        maxEvo: 5,
        evs: [evo, evo, evo, evo, evo], // 既に5回進化済み
        en: { n: 'テスト', hp: 10, mhp: 10, atk: 5, def: 0, bone: 3 },
      });
      const state = makeGameState({ run, phase: 'evo' as const });
      const next = gameReducer(state, { type: 'SELECT_EVO', evo });

      // maxEvo に達しているので進化が適用されず、バトルフェーズへ直行
      expect(next.phase).toBe('battle');
      // 進化は追加されていない（evs.length は変わらない）
      expect(next.run!.evs.length).toBe(5);
      // ログに上限メッセージが含まれる
      expect(next.run!.log.some(l => l.x.includes('進化上限'))).toBe(true);
    });

    it('maxEvo 未設定の場合は通常通り進化が適用される', () => {
      const evo = EVOS[0];
      const run = makeRun({
        evs: [evo, evo],
        en: { n: 'テスト', hp: 10, mhp: 10, atk: 5, def: 0, bone: 3 },
      });
      const state = makeGameState({ run, phase: 'evo' as const });
      const next = gameReducer(state, { type: 'SELECT_EVO', evo });

      expect(next.phase).toBe('battle');
      // 進化が適用されている
      expect(next.run!.evs.length).toBe(3);
    });

    it('maxEvo 未到達の場合は通常通り進化が適用される', () => {
      const evo = EVOS[0];
      const run = makeRun({
        maxEvo: 5,
        evs: [evo, evo], // まだ2回
        en: { n: 'テスト', hp: 10, mhp: 10, atk: 5, def: 0, bone: 3 },
      });
      const state = makeGameState({ run, phase: 'evo' as const });
      const next = gameReducer(state, { type: 'SELECT_EVO', evo });

      expect(next.phase).toBe('battle');
      expect(next.run!.evs.length).toBe(3);
    });
  });

  describe('SKIP_EVO アクション', () => {
    it('SKIP_EVO でバトルフェーズに遷移する', () => {
      const run = makeRun({
        maxEvo: 5,
        evs: Array(5).fill(EVOS[0]),
        en: { n: 'テスト', hp: 10, mhp: 10, atk: 5, def: 0, bone: 3 },
      });
      const state = makeGameState({ run, phase: 'evo' as const });
      const next = gameReducer(state, { type: 'SKIP_EVO' });

      expect(next.phase).toBe('battle');
      // startBattle によって enemy が設定される
      expect(next.run!.en).not.toBeNull();
    });

    it('run が null の場合は状態が変化しない', () => {
      const state = makeGameState({ run: null });
      const next = gameReducer(state, { type: 'SKIP_EVO' });

      expect(next).toEqual(state);
    });
  });

  describe('FINAL_BOSS_KILLED 最終ボス連戦', () => {
    it('連戦継続時にphaseがbattleのまま維持される（氷河期 bb=2）', () => {
      // Arrange: 氷河期のPhase 1撃破
      const dd = DIFFS[1];
      const boss = scaleEnemy(BOSS['ft'], dd.hm, dd.am, 1);
      const run = makeRun({
        di: 1, dd,
        _fPhase: 1, _fbk: 'ft',
        cBT: 'final', cW: 5, wpb: 4,
        en: { ...boss, hp: 0 },
      });
      const state = makeGameState({ run, phase: 'battle' as const, finalMode: true });
      const next = gameReducer(state, { type: 'FINAL_BOSS_KILLED' });

      // Assert
      expect(next.phase).toBe('battle');
      expect(next.run!._fPhase).toBe(2);
      expect(next.run!.en).not.toBeNull();
      expect(next.run!.en!.hp).toBeGreaterThan(0);
    });

    it('連戦継続時にログに連戦メッセージが追加される', () => {
      // Arrange
      const dd = DIFFS[1];
      const boss = scaleEnemy(BOSS['ft'], dd.hm, dd.am, 1);
      const run = makeRun({
        di: 1, dd,
        _fPhase: 1, _fbk: 'ft',
        cBT: 'final', cW: 5, wpb: 4,
        en: { ...boss, hp: 0 },
      });
      const state = makeGameState({ run, phase: 'battle' as const, finalMode: true });
      const next = gameReducer(state, { type: 'FINAL_BOSS_KILLED' });

      // Assert: ログに連戦メッセージが含まれる
      const chainLog = next.run!.log.find(l => l.x.includes('最終ボス連戦'));
      expect(chainLog).toBeDefined();
      expect(chainLog!.x).toContain('2/2');
    });

    it('最終撃破で勝利となる（氷河期 bb=2, Phase 2）', () => {
      const dd = DIFFS[1];
      const boss = scaleEnemy(BOSS['fl'], dd.hm, dd.am, 1);
      const run = makeRun({
        di: 1, dd,
        _fPhase: 2, _fbk: 'ft',
        cBT: 'final', cW: 5, wpb: 4,
        en: { ...boss, hp: 0 },
      });
      const state = makeGameState({ run, phase: 'battle' as const, finalMode: true });
      const next = gameReducer(state, { type: 'FINAL_BOSS_KILLED' });

      expect(next.phase).toBe('over');
      expect(next.gameResult).toBe(true);
    });

    it('原始（bb=1）のPhase 1撃破で即勝利', () => {
      const dd = DIFFS[0];
      const boss = scaleEnemy(BOSS['ft'], dd.hm, dd.am, 1);
      const run = makeRun({
        di: 0, dd,
        _fPhase: 1, _fbk: 'ft',
        cBT: 'final', cW: 5, wpb: 4,
        en: { ...boss, hp: 0 },
      });
      const state = makeGameState({ run, phase: 'battle' as const, finalMode: true });
      const next = gameReducer(state, { type: 'FINAL_BOSS_KILLED' });

      expect(next.phase).toBe('over');
      expect(next.gameResult).toBe(true);
    });
  });

  describe('AFTER_BATTLE ボス撃破で連戦なし', () => {
    it('ボス撃破時にbattle以外のフェーズに遷移する（連戦なし）', () => {
      // Arrange: 氷河期のバイオームボス撃破
      const run = makeRun({
        di: 1, dd: DIFFS[1],
        cW: 5, wpb: 4, bc: 0, cBT: 'glacier',
        hp: 60, mhp: 100,
        en: { n: 'マンモス', hp: 0, mhp: 160, atk: 16, def: 6, bone: 6 },
      });
      const state = makeGameState({ phase: 'battle' as const, run, finalMode: false });

      // Act
      const next = gameReducer(state, { type: 'AFTER_BATTLE' });

      // Assert: battleではないフェーズに遷移（ally_revive, evo, biome, prefinal のいずれか）
      expect(next.phase).not.toBe('battle');
      expect(next.run!.bc).toBe(1);
    });
  });

  describe('RESET_SAVE', () => {
    it('FRESH_SAVE と同じ構造にリセットされる', () => {
      const state = makeGameState({
        save: { ...FRESH_SAVE, bones: 500, tree: { t1: 1 }, clears: 10, runs: 20, best: { 0: 1 } },
      });
      const next = gameReducer(state, { type: 'RESET_SAVE' });
      // FRESH_SAVE のキーをすべて含むことを確認
      expect(Object.keys(next.save)).toEqual(expect.arrayContaining(Object.keys(FRESH_SAVE)));
      expect(next.save.bones).toBe(0);
      expect(next.save.clears).toBe(0);
      expect(next.save.runs).toBe(0);
    });
  });
});

describe('FB#11: 周回システム', () => {
  it('FRESH_SAVE に loopCount: 0 が含まれる', () => {
    expect(FRESH_SAVE.loopCount).toBe(0);
  });

  it('FINAL_BOSS_KILLED（di===3）で勝利時に save.loopCount がインクリメントされる', () => {
    // Arrange: 神話世界（di=3）の最終ボス戦、bb=1 で即勝利する設定
    const dd = { ...DIFFS[3], bb: 1 };
    const run = makeRun({
      di: 3, dd, _fPhase: 1, _fbk: 'ft',
      hp: 200, mhp: 200, cBT: 'final', cW: 5, wpb: 4,
      en: { n: '氷の神獣', hp: 0, mhp: 320, atk: 30, def: 7, bone: 10 },
      bE: 50, loopCount: 0,
    });
    const save = makeSave({ loopCount: 0 });
    const state = makeGameState({
      run, save, phase: 'battle', finalMode: true,
    });

    // Act
    const next = gameReducer(state, { type: 'FINAL_BOSS_KILLED' });

    // Assert: ゲームクリア時に loopCount が +1
    expect(next.save.loopCount).toBe(1);
  });

  it('FINAL_BOSS_KILLED（di!==3）では save.loopCount が変化しない', () => {
    // Arrange: 原始（di=0）の最終ボス戦
    const dd = { ...DIFFS[0], bb: 1 };
    const run = makeRun({
      di: 0, dd, _fPhase: 1, _fbk: 'ft',
      hp: 200, mhp: 200, cBT: 'final', cW: 5, wpb: 4,
      en: { n: '氷の神獣', hp: 0, mhp: 320, atk: 30, def: 7, bone: 10 },
      bE: 50, loopCount: 0,
    });
    const save = makeSave({ loopCount: 2 });
    const state = makeGameState({
      run, save, phase: 'battle', finalMode: true,
    });

    // Act
    const next = gameReducer(state, { type: 'FINAL_BOSS_KILLED' });

    // Assert: di===0 なので loopCount は変わらない
    expect(next.save.loopCount).toBe(2);
  });
});

describe('FB#4: エンドレスチャレンジ (reducer)', () => {
  it('START_CHALLENGE で endless チャレンジを開始できる', () => {
    const save = makeSave({ bones: 100, runs: 0 });
    const state = makeGameState({ save });

    const next = gameReducer(state, { type: 'START_CHALLENGE', challengeId: 'endless', di: 0, totemId: 'blood' });

    expect(next.run).not.toBeNull();
    expect(next.run!.isEndless).toBe(true);
    expect(next.run!.endlessWave).toBe(0);
    expect(next.run!.challengeId).toBe('endless');
  });

  it('エンドレスモードで bc>=3 時に endless_checkpoint に遷移する', () => {
    // Arrange: bc=3 到達、エンドレスモード
    const bossRun = makeRun({
      bc: 3, isEndless: true, endlessWave: 0,
      bms: ['grassland', 'glacier', 'volcano'],
      cBT: 'volcano', cB: 3,
      cW: 5, wpb: 4,
      en: { n: 'テストボス', hp: 0, mhp: 100, atk: 10, def: 0, bone: 5 },
      btlCount: 5,
    });
    const bossState = makeGameState({
      run: bossRun, phase: 'battle', finalMode: false,
    });

    // Act
    const next = gameReducer(bossState, { type: 'AFTER_BATTLE' });

    // Assert: prefinal ではなく endless_checkpoint に遷移
    expect(next.phase).toBe('endless_checkpoint');
  });

  it('ENDLESS_CONTINUE でリループして evo に遷移する', () => {
    const run = makeRun({
      bc: 3, isEndless: true, endlessWave: 1,
      bms: ['grassland', 'glacier', 'volcano'],
      cBT: 'volcano', cB: 3,
    });
    const state = makeGameState({
      run, phase: 'endless_checkpoint', finalMode: false,
    });

    const next = gameReducer(state, { type: 'ENDLESS_CONTINUE' });

    // Assert: evo に遷移、endlessWave +1、bc リセット
    expect(next.phase).toBe('evo');
    expect(next.run!.endlessWave).toBe(2);
    expect(next.run!.bc).toBe(0);
  });

  it('ENDLESS_RETIRE で over に遷移し骨削減なし', () => {
    const run = makeRun({
      bc: 3, isEndless: true, endlessWave: 3,
      bms: ['grassland', 'glacier', 'volcano'],
      cBT: 'volcano', bE: 50, bb: 10,
    });
    const state = makeGameState({
      run, phase: 'endless_checkpoint', finalMode: false,
      save: makeSave({ bones: 100 }),
    });

    const next = gameReducer(state, { type: 'ENDLESS_RETIRE' });

    // Assert: over に遷移
    expect(next.phase).toBe('over');
    expect(next.gameResult).toBe(false);
    // 骨がペナルティなしで加算される
    const expectedBone = calcBoneReward(run, false);
    expect(next.save.bones).toBe(100 + expectedBone);
  });

  it('ENDLESS_RETIRE は SURRENDER より多くの骨を獲得する', () => {
    const run = makeRun({
      bc: 3, isEndless: true, endlessWave: 3,
      bms: ['grassland', 'glacier', 'volcano'],
      cBT: 'volcano', bE: 50, bb: 10,
    });
    const save = makeSave({ bones: 0 });

    // ENDLESS_RETIRE
    const retireState = makeGameState({ run, phase: 'endless_checkpoint', save });
    const retireNext = gameReducer(retireState, { type: 'ENDLESS_RETIRE' });

    // SURRENDER（骨を50%削減）
    const surrenderState = makeGameState({ run, phase: 'battle', save });
    const surrenderNext = gameReducer(surrenderState, { type: 'SURRENDER' });

    // Assert: RETIRE のほうが骨が多い
    expect(retireNext.save.bones).toBeGreaterThan(surrenderNext.save.bones);
  });
});

describe('FB#12: START_RUN loopOverride（周回数選択）', () => {
  it('loopOverride: 0 → スケーリングなし（loopCount=0 として開始）', () => {
    const save = makeSave({ loopCount: 3, runs: 0 });
    const state = makeGameState({ save });

    const next = gameReducer(state, { type: 'START_RUN', di: 0, loopOverride: 0, totemId: 'blood' });

    expect(next.run).not.toBeNull();
    // loopOverride=0 なので RunState の loopCount は 0
    expect(next.run!.loopCount).toBe(0);
    // 敵のスケーリングは loopCount=0 相当（dd.hm === DIFFS[0].hm）
    expect(next.run!.dd.hm).toBe(DIFFS[0].hm);
    expect(next.run!.dd.am).toBe(DIFFS[0].am);
  });

  it('loopOverride < save.loopCount → 中間値でスケーリング', () => {
    const save = makeSave({ loopCount: 4, runs: 0 });
    const state = makeGameState({ save });

    const next = gameReducer(state, { type: 'START_RUN', di: 0, loopOverride: 2, totemId: 'blood' });

    expect(next.run).not.toBeNull();
    expect(next.run!.loopCount).toBe(2);
    // loopOverride=2 → スケール倍率 = 1 + 2 * 0.5 = 2.0
    const expectedHm = DIFFS[0].hm * (1 + 2 * LOOP_SCALE_FACTOR);
    expect(next.run!.dd.hm).toBeCloseTo(expectedHm);
  });

  it('loopOverride === save.loopCount → 最大スケーリング（既存動作相当）', () => {
    const save = makeSave({ loopCount: 3, runs: 0 });
    const state = makeGameState({ save });

    const next = gameReducer(state, { type: 'START_RUN', di: 0, loopOverride: 3, totemId: 'blood' });

    expect(next.run).not.toBeNull();
    expect(next.run!.loopCount).toBe(3);
    const expectedHm = DIFFS[0].hm * (1 + 3 * LOOP_SCALE_FACTOR);
    expect(next.run!.dd.hm).toBeCloseTo(expectedHm);
  });
});

describe('開いた周回数の保存', () => {
  /** 神話世界の最終ボスを、指定の周回で倒した状態 */
  const clearMythAt = (runLoop: number, savedLoop: number) => gameReducer(makeGameState({
    phase: 'battle', finalMode: true, save: makeSave({ loopCount: savedLoop }),
    run: makeRun({ di: 3, dd: { ...DIFFS[3], bb: 1 }, _fPhase: 1, _fbk: 'ft', cBT: 'final', loopCount: runLoop }),
  }), { type: 'FINAL_BOSS_KILLED' }).save.loopCount;

  it('低い周回を選んで始めても、保存した周回数は下がらない', () => {
    const state = makeGameState({ save: makeSave({ loopCount: 3 }) });
    const next = gameReducer(state, { type: 'START_RUN', di: 0, loopOverride: 1, totemId: 'blood' });
    expect(next.save.loopCount).toBe(3);
    expect(next.run?.loopCount).toBe(1);
  });

  it('いちばん高い周回で神話世界をクリアすると次が開き、低い周回では変わらない', () => {
    expect(clearMythAt(3, 3)).toBe(4);
    expect(clearMythAt(1, 3)).toBe(3);
  });
});

describe('降伏の骨', () => {
  it('集めた骨の半分だけが、結果の記録まで含めて1回入る', () => {
    const state = makeGameState({ phase: 'battle', run: makeRun({ bE: 40 }), save: makeSave({ bones: 100 }) });
    const over = gameReducer(state, { type: 'SURRENDER' });
    const recorded = gameReducer(over, { type: 'RECORD_RUN_END', won: false });
    expect(recorded.save.bones).toBe(120);
    expect(recorded.runStats[recorded.runStats.length - 1].boneEarned).toBe(20);
  });
});

describe('キーストーン節目フロー', () => {
  it('バイオーム踏破で未取得があれば keystone フェーズへ遷移し3択を持つ', () => {
    const run = makeRun({ bc: 1, keystones: [], bms: ['grassland', 'glacier', 'volcano'], cBT: 'grassland' });
    const s0 = { ...initialState(), phase: 'battle' as const, run };
    const s1 = gameReducer(s0, { type: 'BIOME_CLEARED' });
    expect(s1.phase).toBe('keystone');
    expect(s1.keystonePicks && s1.keystonePicks.length).toBeGreaterThan(0);
  });

  it('SELECT_KEYSTONE で applyKeystone され、節目フェーズを抜ける', () => {
    const run = makeRun({ bc: 1, keystones: [], bms: ['grassland', 'glacier', 'volcano'], cBT: 'grassland' });
    const s0 = { ...initialState(), phase: 'keystone' as const, run,
      keystonePicks: KEYSTONES.slice(0, 3) };
    const s1 = gameReducer(s0, { type: 'SELECT_KEYSTONE', id: KEYSTONES[0].id });
    expect(s1.run?.keystones).toContain(KEYSTONES[0].id);
    expect(s1.phase).not.toBe('keystone');
  });

  it('全キーストーン取得済みなら keystone フェーズをスキップして通常遷移', () => {
    const run = makeRun({ bc: 1, keystones: KEYSTONES.map(k => k.id),
      bms: ['grassland', 'glacier', 'volcano'], cBT: 'grassland' });
    const s0 = { ...initialState(), phase: 'battle' as const, run };
    const s1 = gameReducer(s0, { type: 'BIOME_CLEARED' });
    expect(s1.phase).not.toBe('keystone');
  });
});

describe('トーテム開始フロー', () => {
  it('GO_TOTEM で phase=totem になり pendingStart が記録される', () => {
    const s0 = { ...initialState(), phase: 'diff' as const };
    const s1 = gameReducer(s0, { type: 'GO_TOTEM', di: 1, loopOverride: 0 });
    expect(s1.phase).toBe('totem');
    expect(s1.pendingStart).toEqual({ di: 1, loopOverride: 0, challengeId: undefined });
  });

  it('START_RUN に totemId を渡すと run.totemId が設定される', () => {
    const s0 = { ...initialState(), phase: 'totem' as const,
      pendingStart: { di: 0, loopOverride: 0 } };
    const s1 = gameReducer(s0, { type: 'START_RUN', di: 0, loopOverride: 0, totemId: 'blood' });
    expect(s1.run).not.toBeNull();
    expect(s1.run!.totemId).toBe('blood');
    expect(s1.pendingStart).toBeNull();
  });
});

describe('ドラフトキーストーン選択', () => {
  it('SELECT_DRAFT_KEYSTONE で applyKeystone されバトルへ遷移する', () => {
    // バトル開始に必要なフィールドを持つランを用意
    const run = makeRun({ keystones: [], cBT: 'grassland', cW: 0, wpb: 5 });
    const s0 = { ...initialState(), phase: 'evo' as const, run,
      evoKeystone: KEYSTONES[0] };
    const s1 = gameReducer(s0, { type: 'SELECT_DRAFT_KEYSTONE', id: KEYSTONES[0].id });
    expect(s1.run?.keystones).toContain(KEYSTONES[0].id);
    expect(s1.phase).toBe('battle');
    expect(s1.evoKeystone).toBeUndefined();
  });
});
