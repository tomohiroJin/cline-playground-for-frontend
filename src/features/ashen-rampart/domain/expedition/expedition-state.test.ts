import {
  createExpedition, currentStage, completeStage, presentOffer, chooseAcquisition, declineOffer,
} from './expedition-state';
import { STAGES } from './stage-pool';
import { LIFE_INITIAL, STAGE_CLEAR_HEAL } from '../combat/combat-state';

const stages = [STAGES[0]!, STAGES[2]!, STAGES[4]!];
const deck12 = [
  'reactor','reactor','reactor','stone-wall','stone-wall','arrow-tower',
  'arrow-tower','ballista','ballista','cannon-tower','spike-trap','piercer',
];
const start = () => createExpedition(1234, deck12, stages);

describe('遠征の開始', () => {
  it('層1 のステージから始まる', () => {
    const exp = start();
    expect(exp.stageIndex).toBe(0);
    expect(exp.phase).toBe('stage');
    expect(exp.outcome).toBe('running');
    expect(currentStage(exp)?.id).toBe(stages[0]!.id);
  });

  it('ライフは LIFE_INITIAL、デッキは渡したもの、獲得は空', () => {
    const exp = start();
    expect(exp.life).toBe(LIFE_INITIAL);
    expect(exp.deckCards).toEqual(deck12);
    expect(exp.initialDeckCards).toEqual(deck12);
    expect(exp.acquired).toEqual([]);
    expect(exp.offer).toEqual([]);
  });

  it('強化しても initialDeckCards は変わらない（シャッフルの基底）', () => {
    let exp = completeStage(start(), { won: true, lifeLeft: 8 });
    exp = chooseAcquisition(presentOffer(exp, ['ballista']), 'ballista');
    expect(exp.initialDeckCards).toEqual(deck12);
    expect(exp.deckCards).toHaveLength(deck12.length);
    expect(exp.deckCards).toContain('ballista+');
  });
});

describe('ステージの決着', () => {
  it('勝つと offer フェーズへ進み、ライフが持ち越されて回復する', () => {
    const after = completeStage(start(), { won: true, lifeLeft: 8 });
    expect(after.phase).toBe('offer');
    expect(after.stageIndex).toBe(1);
    expect(after.life).toBe(8 + STAGE_CLEAR_HEAL);
  });

  it('回復は LIFE_INITIAL を超えない（際限なく増えない）', () => {
    const after = completeStage(start(), { won: true, lifeLeft: LIFE_INITIAL });
    expect(after.life).toBe(LIFE_INITIAL);
  });

  it('負けると遠征が終わる（outcome: failed）', () => {
    const after = completeStage(start(), { won: false, lifeLeft: 0 });
    expect(after.phase).toBe('ended');
    expect(after.outcome).toBe('failed');
  });

  it('最終ステージに勝つと踏破（outcome: cleared・獲得の提示は無い）', () => {
    let exp = start();
    exp = completeStage(exp, { won: true, lifeLeft: 9 });
    exp = chooseAcquisition(presentOffer(exp, ['ballista']), 'ballista');
    exp = completeStage(exp, { won: true, lifeLeft: 6 });
    exp = chooseAcquisition(presentOffer(exp, ['reactor']), 'reactor');
    exp = completeStage(exp, { won: true, lifeLeft: 4 });
    expect(exp.phase).toBe('ended');
    expect(exp.outcome).toBe('cleared');
    // 強化は置き換えなので、2回強化しても12枚のまま
    expect(exp.deckCards).toHaveLength(deck12.length);
    expect(exp.acquired).toEqual(['ballista', 'reactor']);
  });

  it('終わった遠征をさらに進めようとすると契約違反', () => {
    const ended = completeStage(start(), { won: false, lifeLeft: 0 });
    expect(() => completeStage(ended, { won: true, lifeLeft: 5 })).toThrow('遠征は既に終了しています');
  });

  it('終了した遠征に提示しようとすると契約違反（復活させない）', () => {
    const ended = completeStage(start(), { won: false, lifeLeft: 0 });
    expect(() => presentOffer(ended, ['beacon'])).toThrow('獲得の提示中ではありません');
  });

  it('獲得の選択待ちの最中にステージを決着させようとすると契約違反', () => {
    const offered = presentOffer(completeStage(start(), { won: true, lifeLeft: 8 }), ['beacon']);
    expect(() => completeStage(offered, { won: true, lifeLeft: 6 })).toThrow();
  });
});

describe('獲得', () => {
  it('提示を受け取ると offer に載る', () => {
    const exp = presentOffer(completeStage(start(), { won: true, lifeLeft: 8 }), ['beacon', 'forge', 'catapult']);
    expect(exp.offer).toEqual(['beacon', 'forge', 'catapult']);
    expect(exp.phase).toBe('offer');
  });

  it('選ぶとその名前の札がすべて強化され（枚数は同じ）、stage フェーズへ戻り、offer が空になる', () => {
    let exp = presentOffer(completeStage(start(), { won: true, lifeLeft: 8 }), ['ballista', 'reactor', 'piercer']);
    exp = chooseAcquisition(exp, 'ballista');
    expect(exp.deckCards).toHaveLength(deck12.length);
    expect(exp.deckCards.filter((id) => id === 'ballista+')).toHaveLength(2);
    expect(exp.deckCards).not.toContain('ballista');
    expect(exp.acquired).toEqual(['ballista']);
    expect(exp.phase).toBe('stage');
    expect(exp.offer).toEqual([]);
  });

  it('2回強化すると deckCards は12枚のまま・acquired は2件', () => {
    let exp = presentOffer(completeStage(start(), { won: true, lifeLeft: 8 }), ['ballista', 'reactor']);
    exp = chooseAcquisition(exp, 'ballista');
    exp = presentOffer(completeStage(exp, { won: true, lifeLeft: 8 }), ['reactor', 'piercer']);
    exp = chooseAcquisition(exp, 'reactor');
    expect(exp.deckCards).toHaveLength(12);
    expect(exp.acquired).toEqual(['ballista', 'reactor']);
    expect(exp.deckCards.filter((id) => id === 'reactor+')).toHaveLength(3);
    expect(exp.deckCards.filter((id) => id === 'ballista+')).toHaveLength(2);
  });

  it('stage フェーズで獲得しようとすると契約違反', () => {
    expect(() => chooseAcquisition(start(), 'forge')).toThrow('獲得の提示中ではありません');
  });

  it('提示に無い札を選ぶと契約違反', () => {
    const exp = presentOffer(completeStage(start(), { won: true, lifeLeft: 8 }), ['beacon']);
    expect(() => chooseAcquisition(exp, 'catapult')).toThrow('提示されていないカードです');
  });
});

describe('提示を断る（較正の noAcquire 用）', () => {
  it('デッキが増えずに stage フェーズへ戻る', () => {
    const offered = presentOffer(completeStage(start(), { won: true, lifeLeft: 8 }), ['beacon']);
    const after = declineOffer(offered);
    expect(after.deckCards).toHaveLength(deck12.length);
    expect(after.acquired).toEqual([]);
    expect(after.phase).toBe('stage');
    expect(after.offer).toEqual([]);
  });

  it('stage フェーズで断ろうとすると契約違反', () => {
    expect(() => declineOffer(start())).toThrow('獲得の提示中ではありません');
  });
});

describe('ステージごとの決着の記録（結果画面の振り返り。Issue #219 候補4）', () => {
  it('開始時は空', () => {
    expect(start().stageResults).toEqual([]);
  });

  it('勝っても負けても、渡した決着をそのまま順に積む（回復の前の体力）', () => {
    const won = completeStage(start(), { won: true, lifeLeft: 8, enemiesDefeated: 14 });
    expect(won.stageResults).toEqual([{ won: true, lifeLeft: 8, enemiesDefeated: 14 }]);

    const lost = completeStage(chooseAcquisition(presentOffer(won, ['ballista']), 'ballista'), {
      won: false,
      lifeLeft: 0,
      enemiesDefeated: 3,
    });
    expect(lost.stageResults).toEqual([
      { won: true, lifeLeft: 8, enemiesDefeated: 14 },
      { won: false, lifeLeft: 0, enemiesDefeated: 3 },
    ]);
  });
});
