/**
 * 乱数の順番と回数のテスト
 *
 * 種を固定した乱数で、結果と「次に出る乱数」を記録する。
 * 乱数を呼ぶ順番か回数が変わると、カードの確率や CPU の走りが変わるので落ちる。
 */
import { createSeededRandom } from '../../../tests/seeded-random';
import { ALL_CARDS } from './card/card-catalog';
import { cpuSelectCard, createDeck, drawCards, selectCard } from './card/deck';
import type { DeckState } from './card/types';
import { createCpuStrategy } from './player/cpu-strategy';
import { createPlayer } from './player/player-factory';
import { randomInt, randomRange } from './shared/math-utils';
import { COURSES } from './track/course';
import type { DraftSituation } from './card/card-evaluation';

/** 丸いコースで、相手から離れて先頭を走っている */
const SITUATION: DraftSituation = { cornering: 0, lapSec: 13, behind: false, rivalDistance: 500 };

const SEED = 20251225;
let random: () => number;
beforeEach(() => { random = createSeededRandom(SEED); });

const ids = (cards: readonly { id: string }[]) => cards.map(c => c.id).join(' ');

describe('乱数の順番と回数', () => {
  it('整数と小数を引く。幅が無い時は乱数を使わない', () => {
    const values = [randomInt(random, 6), randomInt(random, 0), randomRange(random, -5, 5), randomRange(random, 3, 3), randomRange(random, 0, 1)];
    expect({ values, next: random() }).toMatchSnapshot();
  });

  it('カードを引いて選ぶことを、山札が作り直されるまで続ける', () => {
    let deck: DeckState = createDeck(random);
    const log = [`山札 ${ids(deck.pool)}`];
    for (let i = 0; i < 10; i++) {
      deck = drawCards(random, deck, 3);
      log.push(`手札 ${ids(deck.hand)}`);
      deck = i % 2 === 0 ? selectCard(random, deck, deck.hand[1].id) : cpuSelectCard(random, deck, 0.5, SITUATION);
      log.push(`選択 ${deck.history[i].id} 残り ${deck.pool.length}`);
    }
    // 残りが足りない山札は、引く前に作り直す
    deck = drawCards(random, { ...deck, pool: deck.pool.slice(0, 1) }, 3);
    log.push(`作り直し ${ids(deck.hand)} / ${ids(deck.pool)}`);
    expect({ log, next: random() }).toMatchSnapshot();
  });

  it('ワイルドカードの効果を抽選する', () => {
    const wildcard = ALL_CARDS.filter(c => c.effect.specialType === 'wildcard');
    const deck = selectCard(random, { pool: [], hand: wildcard, active: [], history: [] }, wildcard[0].id);
    expect({ active: deck.active, pool: ids(deck.pool), next: random() }).toMatchSnapshot();
  });

  it.each(['easy', 'normal', 'hard'] as const)('CPU（%s）が舵とドリフトを決める', difficulty => {
    const strategy = createCpuStrategy(random, difficulty);
    const { points } = COURSES[0];
    const log = Array.from({ length: 60 }, (_, i) => {
      const base = points[i % points.length];
      const player = {
        ...createPlayer({ x: base.x + (i % 5) * 10, y: base.y, angle: i / 5, color: '#f00', name: 'CPU', isCpu: true }),
        speed: 0.9,
      };
      return `${strategy.calculateTurn(player, points, 55)} ${strategy.shouldDrift(player, points, 55)}`;
    });
    expect({ log, next: random() }).toMatchSnapshot();
  });
});
