/**
 * E2E の固定値を探す（ASHEN_RAMPART_E2E_FIXTURES=1 のときだけ走る）
 *
 * 反復7 画面の寸法の計画 Task 7 Step 6。手札が6枚（HAND_LIMIT に魔力炉が1枚超えて入る）に
 * なるシードを探し、E2E（screen-layout.spec.ts）が読む JSON に書く。
 *
 * デッキは札の**名前**をキーにし、その挿入順で配列を組む。E2E はこの順で ＋ を押し
 * （DeckBuilder は押した順に配列へ足す）、山札は配列の順を元にシャッフルするので、
 * 順が違うと同じシードでも手札が変わる。
 *
 * CI には常駐させない。実行するには:
 *   ASHEN_RAMPART_E2E_FIXTURES=1 npx jest src/features/ashen-rampart/application/simulation/e2e-fixtures.manual.test.ts -t "6枚"
 */
import * as fs from 'fs';
import * as path from 'path';
import { CARD_IDS, getCardDefinition } from '../../domain/cards/card-pool';
import { validateDeck } from '../../domain/cards/deck-builder';
import { HAND_LIMIT } from '../../domain/cards/deck';
import type { CombatState } from '../../domain/combat/combat-state';
import { SIMULATION_MAX_TICKS } from '../../domain/combat/run-simulation';
import { stepTick } from '../../domain/combat/step-tick';
import { currentStage } from '../../domain/expedition/expedition-state';
import { createSeededRandom } from '../../infrastructure/random/seeded-random';
import { startExpedition, startStage } from '../use-cases/start-expedition';

const describeIfEnabled = process.env.ASHEN_RAMPART_E2E_FIXTURES === '1' ? describe : describe.skip;

/** 探すシードの範囲（計画 Task 7 Step 6） */
const SEED_FROM = 1;
const SEED_TO = 10_000;
/** 手札の枚数の最大（魔力炉は手札に魔力炉が無いとき上限を1枚超えて入る。deck.ts の drawOne） */
const SIX_CARDS = HAND_LIMIT + 1;
const REACTOR_ID = 'reactor';
/** 見つけた固定値を置く場所（リポジトリの e2e/ashen-rampart/fixtures） */
const FIXTURES_DIR = path.resolve(__dirname, '../../../../../e2e/ashen-rampart/fixtures');
/** 1シードの探索は早く終わるが、10,000 シードを回しきる場合に備えて長めにとる */
const SEARCH_TIMEOUT_MS = 30 * 60 * 1000;

/** 札の名前から id を引く。無ければ契約違反 */
const idOfName = (name: string): string => {
  const id = CARD_IDS.find((cardId) => getCardDefinition(cardId).name === name);
  if (id === undefined) throw new Error(`札の名前が見つかりません: ${name}`);
  return id;
};

/** 名前 → 枚数を、挿入順のまま id の配列にする（E2E が ＋ を押す順と同じ） */
const cardsOf = (deck: Readonly<Record<string, number>>): string[] =>
  Object.entries(deck).flatMap(([name, count]) => Array.from({ length: count }, () => idOfName(name)));

interface SixCardHit {
  seed: number;
  ticksToSixCards: number;
  hand: readonly string[];
}

/**
 * 層1 の戦闘を行動なしで進め、手札が6枚になった最初の時点を返す
 *
 * 開始手札（3枚）に魔力炉があるシードは対象外（6枚目が魔力炉にならない）。
 * 敗北や打ち切りが先に来たら undefined。
 */
const sixCardHitOf = (cards: readonly string[], seed: number): SixCardHit | undefined => {
  const expedition = startExpedition(cards, seed, createSeededRandom);
  const stage = currentStage(expedition);
  if (stage === undefined) throw new Error('層1 のステージがありません');
  const initial: CombatState = startStage(expedition, createSeededRandom);
  if (initial.deck.hand.includes(REACTOR_ID)) return undefined;
  let state = initial;
  while (state.outcome === 'playing' && state.tick < SIMULATION_MAX_TICKS) {
    state = stepTick(state, [], stage.map);
    if (state.deck.hand.length === SIX_CARDS) {
      return { seed, ticksToSixCards: state.tick - initial.tick, hand: state.deck.hand };
    }
  }
  return undefined;
};

/** 条件を満たす最初のシードを探す */
const findSixCardSeed = (
  cards: readonly string[],
  accepts: (hit: SixCardHit) => boolean
): SixCardHit | undefined => {
  for (let seed = SEED_FROM; seed <= SEED_TO; seed += 1) {
    const hit = sixCardHitOf(cards, seed);
    if (hit !== undefined && accepts(hit)) return hit;
  }
  return undefined;
};

/** E2E が読む JSON を書く。seed は E2E がシード欄に打つ文字列にする */
const writeFixture = (file: string, deck: Readonly<Record<string, number>>, hit: SixCardHit): void => {
  fs.mkdirSync(FIXTURES_DIR, { recursive: true });
  const body = {
    deck,
    seed: String(hit.seed),
    ticksToSixCards: hit.ticksToSixCards,
    // 確かめ用（E2E は読まない）。6枚になった時点の手札の名前
    handAtSixCards: hit.hand.map((id) => getCardDefinition(id).name),
  };
  fs.writeFileSync(path.join(FIXTURES_DIR, file), `${JSON.stringify(body, null, 2)}\n`, 'utf8');
};

/** デッキが構築規則を満たすことを確かめる（満たさなければ止めて報告する。計画の止まる分岐） */
const expectValidDeck = (cards: readonly string[]): void => {
  expect(validateDeck(cards).errors).toEqual([]);
};

describeIfEnabled('E2E の固定値（画面の寸法の計画 Task 7 Step 6）', () => {
  it(
    '6枚の手札（簡略化しない側で最も広い徹甲弩を含む）のシードを探す',
    () => {
      const deck = { 弩砲: 3, 徹甲弩: 3, 火砲台: 3, 魔力炉: 3 };
      const cards = cardsOf(deck);
      expectValidDeck(cards);

      const hit = findSixCardSeed(cards, () => true);

      // 見つからなければ止めて報告する（計画の止まる分岐）
      expect(hit).toBeDefined();
      expect(hit!.hand).toContain(REACTOR_ID);
      writeFixture('six-card-hand.json', deck, hit!);
    },
    SEARCH_TIMEOUT_MS
  );

  it(
    '6枚 簡略化した側で最も広い業火と棘罠が両方ある手札のシードを探す',
    () => {
      const deck = { 業火: 3, 棘罠: 3, 徹甲弩: 3, 魔力炉: 3 };
      const cards = cardsOf(deck);
      expectValidDeck(cards);
      const inferno = idOfName('業火');
      const spikes = idOfName('棘罠');

      const hit = findSixCardSeed(cards, ({ hand }) => hand.includes(inferno) && hand.includes(spikes));

      expect(hit).toBeDefined();
      expect(hit!.hand).toContain(REACTOR_ID);
      writeFixture('six-card-hand-compact.json', deck, hit!);
    },
    SEARCH_TIMEOUT_MS
  );
});
