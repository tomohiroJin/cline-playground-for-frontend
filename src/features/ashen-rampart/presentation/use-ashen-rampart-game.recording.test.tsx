/**
 * 種と時刻を固定した操作で、ゲームループを通しで進めた結果の記録
 *
 * 毎 tick の戻り値と行動ログの並びの要約を比べる。同じコミットの中での effect の順番が
 * 変わると、ログの並びか集計がずれて失敗する。
 */
import { createHash } from 'crypto';
import { StrictMode } from 'react';
import { act, renderHook } from '@testing-library/react';
import { createSeededRandom } from '../../../tests/seeded-random';
import type { PlayLogEventBody, PlayLogPort } from '../application/ports/play-log-port';
import { CARD_IDS, getCardDefinition, PRESET_DECKS, UPGRADED_CARD_IDS } from '../domain/cards/card-pool';
import { createDeck } from '../domain/cards/deck';
import { createCombatState } from '../domain/combat/combat-state';
import { STAGES } from '../domain/expedition/stage-pool';
import { SeededRandom } from '../infrastructure/random/seeded-random';
import { TICK_INTERVAL_MS, useAshenRampartGame } from './use-ashen-rampart-game';

type Game = ReturnType<typeof useAshenRampartGame>;

const ALL_CARDS = [...CARD_IDS, ...UPGRADED_CARD_IDS];
/** 戻り値のうち、毎 tick 変わらず大きいもの */
const STATIC_FIELDS: readonly string[] = ['map', 'waves'];

const createMockPlayLog = (): PlayLogPort & { events: PlayLogEventBody[] } => {
  const events: PlayLogEventBody[] = [];
  return {
    events,
    record: event => {
      events.push(event);
    },
    exportAll: () => ({ version: 3, events: events.map(event => ({ ...event, at: 0 })) }),
  };
};

/** 1 tick の間に行う操作を決めて行う */
const operate = (game: Game, random: () => number): void => {
  const pick = <T,>(values: readonly T[]): T | undefined => values[Math.floor(random() * values.length)];
  const { state, map } = game;
  if (game.isPaused) {
    if (random() < 0.3) game.togglePause();
    return;
  }
  if (game.levyOptions.length > 0 && random() < 0.5) return game.chooseLevy(0);
  const roll = random();
  if (game.selectedIndex !== null && roll < 0.6) {
    const cell = pick(game.visiblePlaceableCells);
    if (cell) game.interactCell(cell);
    return;
  }
  const cell = { x: Math.floor(random() * map.width), y: Math.floor(random() * map.height) };
  const placed = pick([...state.units, ...state.reactors, ...state.embers]);
  const enemy = pick(state.enemies.filter(({ alive }) => alive));
  if (roll < 0.2) {
    const affordable = state.deck.hand.findIndex(id => getCardDefinition(id).cost <= state.mana);
    if (affordable !== -1) game.selectCard(affordable);
  } else if (roll < 0.23) game.selectCard(Math.floor(random() * 6));
  else if (roll < 0.25) game.discardCard(Math.floor(random() * 6));
  else if (roll < 0.35 && placed) game.interactCell(placed.pos);
  else if (roll < 0.4 && enemy) {
    const lane = map.lanes[enemy.laneIndex];
    const at = lane?.[Math.floor(enemy.progress)];
    if (at) game.interactCell(at);
  } else if (roll < 0.42 && enemy) game.inspectEnemy(enemy.enemyId);
  else if (roll < 0.45) game.interactCell(cell);
  else if (roll < 0.46) game.togglePause();
};

const mockReducedMotion = (matches: boolean): void => {
  Object.defineProperty(window, 'matchMedia', {
    writable: true,
    configurable: true,
    value: () => ({ matches, addEventListener: jest.fn(), removeEventListener: jest.fn() }),
  });
};

describe('ゲームループを通しで進めた結果の記録', () => {
  beforeEach(() => {
    jest.useFakeTimers({ now: new Date('2026-12-25T00:00:00Z') });
  });

  afterEach(() => {
    jest.restoreAllMocks();
    jest.useRealTimers();
  });

  /** 決着まで進めて結果を要約する。続けてもう1ランを始めて、初期化も確かめる */
  const play = (options: { seed: number; stageIndex?: number; strict?: boolean; reducedMotion?: boolean; mana?: number }) => {
    const { seed, stageIndex, strict, reducedMotion, mana } = options;
    mockReducedMotion(reducedMotion ?? false);
    const random = createSeededRandom(seed);
    jest.spyOn(Math, 'random').mockImplementation(createSeededRandom(seed + 1000));
    const playLog = createMockPlayLog();
    const stage = stageIndex === undefined ? undefined : STAGES[stageIndex];
    const deckRandom = new SeededRandom(seed);
    // 構築規則を満たすデッキ。ステージ指定のときは、開始時の山札だけ全種類の札に差し替える
    const cards = PRESET_DECKS.balanced!.cards;
    const initialState = stage && {
      ...createCombatState(createDeck(ALL_CARDS, () => deckRandom.random()), stage.waves),
      ...(mana === undefined ? {} : { mana }),
    };
    const { result } = renderHook(
      () => useAshenRampartGame({ cards, seed, playLog, initialState, map: stage?.map, expeditionId: stage && 'exp', stageIndex }),
      { wrapper: strict ? StrictMode : undefined }
    );
    const digest = createHash('sha256');
    const notices = new Set<string>();
    const record = () => {
      const game = result.current;
      const entries = Object.entries(game).filter(([, value]) => typeof value !== 'function');
      digest.update(JSON.stringify(entries.sort(([a], [b]) => (a < b ? -1 : 1)), (field, value: unknown) =>
        STATIC_FIELDS.includes(field) ? undefined : value
      ));
      for (const text of [game.overflowNotice, game.announcement, game.rejectionNotice, game.lifeLossReason]) {
        if (text) notices.add(text);
      }
    };
    const runToEnd = (limit: number) => {
      for (let tick = 0; tick < limit && result.current.state.outcome === 'playing'; tick++) {
        act(() => operate(result.current, random));
        record();
        act(() => {
          jest.advanceTimersByTime(TICK_INTERVAL_MS);
        });
        record();
      }
    };
    runToEnd(3000);
    const { outcome, tick, life } = result.current.state;
    act(() => {
      result.current.noteRun('メモ');
      result.current.restart(seed + 1);
    });
    record();
    runToEnd(60);
    const kinds: Record<string, number> = {};
    for (const { kind } of playLog.events) kinds[kind] = (kinds[kind] ?? 0) + 1;
    return {
      outcome,
      tick,
      life,
      runTally: playLog.events.find(({ kind }) => kind === 'run_tally'),
      kinds,
      notices: [...notices],
      digest: digest.digest('hex').slice(0, 16),
      logOrder: createHash('sha256').update(JSON.stringify(playLog.events)).digest('hex').slice(0, 16),
    };
  };

  it.each([
    { name: '単発のラン', seed: 1 },
    { name: '隘路', seed: 2, stageIndex: 0 },
    { name: '鴉の谷（マナに余裕がある）', seed: 3, stageIndex: 3, mana: 120 },
    { name: '城下（StrictMode）', seed: 4, stageIndex: 4, mana: 120, strict: true },
    { name: '灰の丘（動きを減らす設定）', seed: 5, stageIndex: 5, mana: 200, reducedMotion: true },
  ])('$name', ({ name: _name, ...options }) => {
    expect(play(options)).toMatchSnapshot();
  }, 60000);
});
