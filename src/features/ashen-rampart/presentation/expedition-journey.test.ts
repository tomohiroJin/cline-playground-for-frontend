/**
 * 遠征の道のり（結果画面の振り返り。Issue #219 候補4）
 */
import { expeditionJourney, journeyRowText, defeatedText, leaksText } from './expedition-journey';
import { PRESET_DECKS } from '../domain/cards/card-pool';
import {
  chooseAcquisition,
  completeStage,
  presentOffer,
  type ExpeditionState,
  type StageResult,
} from '../domain/expedition/expedition-state';
import { startExpedition } from '../application/use-cases/start-expedition';
import { createSeededRandom } from '../infrastructure/random/seeded-random';

const start = () => startExpedition([...PRESET_DECKS.swift!.cards], 42, createSeededRandom);
const win = (exp: ExpeditionState, result: StageResult): ExpeditionState => {
  const done = completeStage(exp, result);
  return done.phase === 'offer' ? chooseAcquisition(presentOffer(done, ['arrow-tower']), 'arrow-tower') : done;
};

describe('expeditionJourney', () => {
  it('層2 で敗れた遠征: 守り切った層・潰えた層・届かなかった層を言い分ける', () => {
    const exp = completeStage(win(start(), { won: true, lifeLeft: 9, enemiesDefeated: 20 }), {
      won: false,
      lifeLeft: 0,
      enemiesDefeated: 7,
    });

    const journey = expeditionJourney(exp);

    expect(journey.rows).toEqual([
      { tier: 1, name: exp.stages[0]!.name, status: 'held', lifeLeft: 9 },
      { tier: 2, name: exp.stages[1]!.name, status: 'fallen' },
      { tier: 3, name: exp.stages[2]!.name, status: 'unreached' },
    ]);
    expect(journey.enemiesDefeated).toBe(27);
  });

  it('踏破した遠征: 3層とも守り切り、決着時点の砦の体力（回復の前）を持つ', () => {
    const exp = win(
      win(win(start(), { won: true, lifeLeft: 12, enemiesDefeated: 10 }), { won: true, lifeLeft: 6, enemiesDefeated: 11 }),
      { won: true, lifeLeft: 2, enemiesDefeated: 12 }
    );

    const journey = expeditionJourney(exp);

    expect(journey.rows.map((row) => row.status)).toEqual(['held', 'held', 'held']);
    expect(journey.rows.map((row) => row.lifeLeft)).toEqual([12, 6, 2]);
    expect(journey.enemiesDefeated).toBe(33);
  });

  it('倒した数を持たない決着が1つでもあれば、合計は出さない（半端な数を見せない）', () => {
    const exp = completeStage(win(start(), { won: true, lifeLeft: 9, enemiesDefeated: 20 }), { won: false, lifeLeft: 0 });

    expect(expeditionJourney(exp).enemiesDefeated).toBeUndefined();
  });
});

describe('道のりの文言', () => {
  it('守り切った層は残った砦の体力を添える', () => {
    expect(journeyRowText({ tier: 1, name: '涸れ沢', status: 'held', lifeLeft: 9 })).toBe(
      '層1 涸れ沢: 守り切った（砦 9 / 12）'
    );
  });

  it('潰えた層・届かなかった層', () => {
    expect(journeyRowText({ tier: 2, name: '隘路', status: 'fallen' })).toBe('層2 隘路: 潰えた');
    expect(journeyRowText({ tier: 3, name: '城下', status: 'unreached' })).toBe('層3 城下: 届かず');
  });

  it('倒した敵の数', () => {
    expect(defeatedText(27)).toBe('倒した敵: 27体');
  });
});

describe('砦に通した敵（Issue #460）', () => {
  const SWARM = { laneIndex: 0, enemyId: 'swarm', count: 7 };
  const RUNNER = { laneIndex: 0, enemyId: 'runner', count: 1 };

  it('層ごとの内訳と、遠征の合計を持つ', () => {
    const exp = completeStage(win(start(), { won: true, lifeLeft: 9, leaks: [RUNNER] }), {
      won: false,
      lifeLeft: 0,
      leaks: [SWARM, RUNNER],
    });
    const journey = expeditionJourney(exp);
    expect(journey.rows.map((row) => row.leaks)).toEqual([[RUNNER], [SWARM, RUNNER], undefined]);
    expect(journey.enemiesLeaked).toBe(9);
  });

  it('内訳を持たない決着が1つでもあれば、合計は出さない', () => {
    const exp = completeStage(win(start(), { won: true, lifeLeft: 9, leaks: [] }), { won: false, lifeLeft: 0 });
    expect(expeditionJourney(exp).enemiesLeaked).toBeUndefined();
  });

  it('文言は、道ごとに種類と数を並べる。通していなければ出さない', () => {
    const lanes = ['北', '南'];
    expect(leaksText([SWARM, RUNNER, { laneIndex: 1, enemyId: 'raven', count: 2 }], lanes)).toBe(
      '通した敵: 北 群れ7・俊足1 / 南 鴉2'
    );
    expect(leaksText([], lanes)).toBeUndefined();
    expect(leaksText(undefined, lanes)).toBeUndefined();
  });
});
