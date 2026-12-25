import { FREE_BATTLE_CHARACTERS, PLAYER_CHARACTER, getAllCharacters } from './characters';
import { pickGoalReactions } from './goal-reaction';

const player = PLAYER_CHARACTER.reactions;
const cpu = FREE_BATTLE_CHARACTERS.hard.reactions;

describe('ゴールのときのセリフ', () => {
  afterEach(() => jest.restoreAllMocks());

  it.each([
    ['player', false, player.onScore, cpu.onConcede],
    ['cpu', false, player.onConcede, cpu.onScore],
    ['player', true, player.onWin, cpu.onLose],
    ['cpu', true, player.onLose, cpu.onWin],
  ] as const)('%s が得点（決着: %s）', (scoredBy, isMatchOver, playerTexts, cpuTexts) => {
    const reactions = pickGoalReactions({ player, cpu, scoredBy, isMatchOver });
    expect(playerTexts).toContain(reactions.player);
    expect(cpuTexts).toContain(reactions.cpu);
  });

  it('複数あるセリフは、どれも出る', () => {
    const pickWith = (random: number) => {
      jest.spyOn(Math, 'random').mockReturnValue(random);
      return pickGoalReactions({ player, cpu, scoredBy: 'player', isMatchOver: false }).player;
    };
    expect([pickWith(0), pickWith(0.99)]).toEqual(player.onScore);
  });

  it('全キャラが、4つの場面のセリフを1つ以上持つ', () => {
    for (const { reactions } of getAllCharacters()) {
      expect(Object.values(reactions).every(texts => texts.length > 0)).toBe(true);
    }
  });
});
