/**
 * 速攻型の通し遊びの台本を作る（ASHEN_RAMPART_PLAYTHROUGH=1 のときだけ走る）
 *
 * 較正（iteration8-gates）はドメインの関数を直接回すだけで、画面を通らない。この台本は、
 * 速攻型プリセットで遠征を最後まで（強化あり）素直な戦略で回した操作と結果を書き出し、
 * E2E（e2e/ashen-rampart/swift-playthrough.spec.ts）が**実際の画面を押して**同じ結果になるかを確かめる。
 *
 * 台本の tick はステージの開始からの相対（e2e-fixtures.manual.test.ts と同じ約束）。
 * 強化は3択の先頭を選ぶ。
 *
 * 実行:
 *   ASHEN_RAMPART_PLAYTHROUGH=1 ASHEN_RAMPART_PLAYTHROUGH_SEEDS=1-12 \
 *   npx jest swift-playthrough.manual
 */
import * as fs from 'fs';
import * as path from 'path';
import { getCardDefinition, PRESET_DECKS } from '../../domain/cards/card-pool';
import type { CombatState } from '../../domain/combat/combat-state';
import { greedyStrategy, SIMULATION_MAX_TICKS } from '../../domain/combat/run-simulation';
import { stepTick } from '../../domain/combat/step-tick';
import {
  chooseAcquisition, currentStage, type ExpeditionState,
} from '../../domain/expedition/expedition-state';
import type { StageDefinition } from '../../domain/expedition/stage-definition';
import { createSeededRandom } from '../../infrastructure/random/seeded-random';
import { advanceStage } from '../use-cases/advance-stage';
import { startExpedition, startStage } from '../use-cases/start-expedition';

const isEnabled = process.env.ASHEN_RAMPART_PLAYTHROUGH === '1';
const FIXTURE_PATH = path.resolve(__dirname, '../../../../../e2e/ashen-rampart/fixtures/swift-playthrough.json');
const TIMEOUT_MS = 10 * 60 * 1000;

/** 画面で再生できる操作。place = 札を押してセルを押す／cast = 札を押すだけ（呪文）／discard = 札の「×」 */
type PlaythroughAction =
  | { tick: number; kind: 'place'; cardName: string; cell: { x: number; y: number } }
  | { tick: number; kind: 'cast'; cardName: string }
  | { tick: number; kind: 'discard'; cardName: string };

interface StagePlaythrough {
  stageId: string;
  stageName: string;
  tier: number;
  actions: PlaythroughAction[];
  won: boolean;
  /** 決着した時点の砦の体力 */
  lifeLeft: number;
  /** 決着の tick（ステージの開始から） */
  endTick: number;
  enemiesDefeated: number;
  /** 勝って次がある層だけ: 3択の先頭の札の名前（画面のボタンは「<名前>を強化」） */
  upgradeCardName?: string;
}

interface ExpeditionPlaythrough {
  seed: number;
  cleared: boolean;
  stages: StagePlaythrough[];
}

const nameOf = (cardId: string): string => getCardDefinition(cardId).name;

/** 1ステージを素直な戦略で回し、操作と結果を記録する */
const playStage = (initial: CombatState, stage: StageDefinition): Omit<StagePlaythrough, 'upgradeCardName'> => {
  let state = initial;
  const actions: PlaythroughAction[] = [];
  let enemiesDefeated = 0;
  while (state.outcome === 'playing' && state.tick < SIMULATION_MAX_TICKS) {
    const planned = greedyStrategy(state, stage.map);
    const tick = state.tick - initial.tick;
    planned.forEach((action) => {
      if (action.kind !== 'play-card' && action.kind !== 'discard') {
        throw new Error(`画面で再生できない操作: ${action.kind}（速攻型には燠火も徴発も無いはず）`);
      }
      const cardId = state.deck.hand[action.handIndex];
      if (cardId === undefined) throw new Error('手札に無い札の操作');
      const cardName = nameOf(cardId);
      if (action.kind === 'discard') actions.push({ tick, kind: 'discard', cardName });
      else if (action.pos === undefined) actions.push({ tick, kind: 'cast', cardName });
      else actions.push({ tick, kind: 'place', cardName, cell: action.pos });
    });
    state = stepTick(state, planned, stage.map);
    enemiesDefeated += state.events.filter((event) => event.kind === 'defeat').length;
  }
  if (state.outcome === 'playing') throw new Error(`打ち切り: ${stage.id}`);
  return {
    stageId: stage.id, stageName: stage.name, tier: stage.tier, actions,
    won: state.outcome === 'won', lifeLeft: state.life, endTick: state.tick - initial.tick, enemiesDefeated,
  };
};

const playExpedition = (seed: number): ExpeditionPlaythrough => {
  let exp: ExpeditionState = startExpedition([...PRESET_DECKS.swift!.cards], seed, createSeededRandom);
  const stages: StagePlaythrough[] = [];
  while (exp.phase !== 'ended') {
    const stage = currentStage(exp);
    if (stage === undefined) throw new Error('ステージが無い');
    const played = playStage(startStage(exp, createSeededRandom), stage);
    exp = advanceStage(exp, { won: played.won, lifeLeft: played.lifeLeft }, createSeededRandom);
    if (exp.phase === 'offer') {
      const pick = exp.offer[0];
      if (pick === undefined) throw new Error('3択が空（画面は自動で辞退するが、台本は想定していない）');
      stages.push({ ...played, upgradeCardName: nameOf(pick) });
      exp = chooseAcquisition(exp, pick);
    } else {
      stages.push(played);
    }
  }
  return { seed, cleared: exp.outcome === 'cleared', stages };
};

(isEnabled ? describe : describe.skip)('速攻型の通し遊びの台本', () => {
  it('台本を JSON に書き出す', () => {
    const match = /^(\d+)-(\d+)$/.exec(process.env.ASHEN_RAMPART_PLAYTHROUGH_SEEDS ?? '');
    if (!match) throw new Error('ASHEN_RAMPART_PLAYTHROUGH_SEEDS が無い（例: 1-12）');
    const from = Number(match[1]);
    const to = Number(match[2]);
    const expeditions = Array.from({ length: to - from + 1 }, (_unused, i) => playExpedition(from + i));
    fs.writeFileSync(FIXTURE_PATH, `${JSON.stringify({ deck: 'swift', strategy: 'greedyStrategy', expeditions })}\n`);
    expect(fs.existsSync(FIXTURE_PATH)).toBe(true);
  }, TIMEOUT_MS);
});
