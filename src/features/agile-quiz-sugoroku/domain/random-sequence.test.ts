/**
 * 乱数の順番と回数のテスト
 *
 * 種を固定した乱数で、結果と「次に出る乱数」を記録する。
 * 乱数を呼ぶ順番か回数が変わると、確率や出題が変わるので落ちる。
 */
import { createSeededRandom } from '../../../tests/seeded-random';
import { createEvents } from './game';
import { buildStudyPool, pickQuestion } from './quiz';
import { QUESTIONS } from './quiz/questions';
import { getNarrativeComment } from './narrative/character-narrative';
import { getHintForTags, getRandomReaction, type ReactionSituation } from './narrative/character-reactions';

const SEED = 20251225;
let random: () => number;
beforeEach(() => { random = createSeededRandom(SEED); });

describe('乱数の順番と回数', () => {
  it('スプリントのイベントを続けて作る', () => {
    const sprints = Array.from({ length: 12 }, (_, i) =>
      createEvents(i, i * 10, random, 'hard').map(e => e.id).join(','));
    expect({ sprints, next: random() }).toMatchSnapshot();
  });

  it('問題を使い切った後まで続けて選ぶ', () => {
    const questions = QUESTIONS.planning.slice(0, 6);
    const used = new Set<number>();
    const picked = Array.from({ length: 10 }, () => {
      const { index } = pickQuestion(questions, { usedIndices: used, randomFn: random });
      used.add(index);
      return index;
    });
    expect({ picked, first: pickQuestion(questions, { randomFn: random }).index, next: random() }).toMatchSnapshot();
  });

  it('勉強会の問題を集める', () => {
    const limited = buildStudyPool(['scrum', 'testing'], { limit: 5, randomFn: random }).map(q => q.question);
    const all = buildStudyPool(['scrum'], { randomFn: random }).slice(0, 5).map(q => q.question);
    expect({ limited, all, next: random() }).toMatchSnapshot();
  });

  it('キャラクターのコメントを選ぶ', () => {
    const situations: ReactionSituation[] = ['idle', 'timeMild', 'timeWarning', 'correct', 'incorrect', 'combo', 'emergency'];
    const reactions = situations.flatMap(s => [getRandomReaction(s, random, 'neko'), getRandomReaction(s, random)]).map(c => c.text);
    const hints = [
      getHintForTags(['design-principles'], random, 'neko'),
      getHintForTags(['design-principles'], random, 'inu'),
      getHintForTags(['testing'], random),
      getHintForTags([], random),
    ].map(c => c.text);
    const narratives = [
      getNarrativeComment({ sprintNumber: 1, phase: 'sprintStart' }, random),
      getNarrativeComment({ sprintNumber: 2, phase: 'sprintStart', correctRate: 80 }, random),
      getNarrativeComment({ sprintNumber: 2, phase: 'retro', correctRate: 40 }, random),
    ].map(c => c.text);
    expect({ reactions, hints, narratives, next: random() }).toMatchSnapshot();
  });
});
