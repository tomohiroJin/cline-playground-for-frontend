import { CAREFUL_BOT, GREEDY_BOT, LOOKAHEAD_BOT, runBot, runBotNight } from './bots';
import { createBoarHour } from './hour-board';
import { NO_CHARMS, createInitialState } from './turn';
import { FIXED_BOAR_HOUR, playActions } from '../test-helpers';

// 狐（斜め4マスが危険）だけが、開始位置の2つ上の行を歩く。真下の (x,3) は見覚えできるマス
const FOX_ONLY = {
  ...createBoarHour(
    [6, 5, 4, 3, 2, 1, 0].map((x) => ({ x, y: 2 })),
    [0]
  ),
  members: [{ yokai: 'kitsune' as const, delay: 0 }],
  playerStart: { x: 4, y: 4 },
  turnLimit: 4,
};

describe('bots（採用条件を確かめるためのボット）', () => {
  describe('runBot', () => {
    it('終わるまでボットに打たせて、打った手と最後の状態を返す', () => {
      const run = runBot(FIXED_BOAR_HOUR, CAREFUL_BOT);

      expect(run.route.length).toBe(run.final.step);
      expect(run.final.status).not.toBe('playing');
      expect(playActions(FIXED_BOAR_HOUR, run.route)).toEqual(run.final);
    });

    it('同じ盤面なら、いつも同じ手を打つ', () => {
      expect(runBot(FIXED_BOAR_HOUR, LOOKAHEAD_BOT)).toEqual(runBot(FIXED_BOAR_HOUR, LOOKAHEAD_BOT));
    });
  });

  describe('慎重なボット', () => {
    it('妖怪の隣に寄らないので、見覚えがなく、生き延びても刻の 50 点だけになる', () => {
      expect(runBot(FIXED_BOAR_HOUR, CAREFUL_BOT).final).toMatchObject({ status: 'survived', score: 50, memorized: [] });
    });

    it('見覚えできる手があっても、選ばない', () => {
      // 1手目のあと狐は (5,2)。(4,4) から上の (4,3) は斜めで危険、ほかは安全。隣 (5,3) へは1手で届かない
      const state = { ...createInitialState(FOX_ONLY), player: { x: 5, y: 4 } };

      expect(CAREFUL_BOT(FOX_ONLY, state)).not.toEqual({ kind: 'move', direction: 'up' });
    });
  });

  describe('欲張りのボット', () => {
    it('1手先に見覚えできる手があれば、それを選ぶ', () => {
      // (5,4) から上の (5,3) は、1手目のあとの狐 (5,2) の真下
      const state = { ...createInitialState(FOX_ONLY), player: { x: 5, y: 4 } };

      expect(GREEDY_BOT(FOX_ONLY, state)).toEqual({ kind: 'move', direction: 'up' });
    });

    it('見覚えできる手がなければ、いちばん近い妖怪へ寄る', () => {
      // (1,6) からは、右か上へ動くと狐に近づく。先に試す上を選ぶ
      const state = { ...createInitialState(FOX_ONLY), player: { x: 1, y: 6 } };

      expect(GREEDY_BOT(FOX_ONLY, state)).toEqual({ kind: 'move', direction: 'up' });
    });

    it('1手先しか見ないので、御札がなければ、固定の盤面では鬼へ寄っていって見つかる', () => {
      expect(runBot(FIXED_BOAR_HOUR, GREEDY_BOT, NO_CHARMS).final).toMatchObject({ status: 'caught', score: 0 });
    });

    it('襟の守りがあると、固定の盤面では1度助かって生き延びる', () => {
      expect(runBot(FIXED_BOAR_HOUR, GREEDY_BOT).final).toMatchObject({
        status: 'survived',
        charms: { collar: 0 },
      });
    });
  });

  describe('3手先まで読むボット', () => {
    it('すぐ隣には見覚えの機会がなくても、3手先までに届くなら取りに行く', () => {
      // 開始位置 (4,4) からは、1手では狐の真下に入れない
      expect(runBot(FOX_ONLY, LOOKAHEAD_BOT).final.memorized).toEqual(['kitsune']);
    });

    it('先で見つかるしかない手は選ばない', () => {
      expect(runBot(FIXED_BOAR_HOUR, LOOKAHEAD_BOT).final.status).toBe('survived');
    });

    it('固定の盤面では、慎重なボット以上、最善点以下の得点になる', () => {
      const { score } = runBot(FIXED_BOAR_HOUR, LOOKAHEAD_BOT).final;

      expect(score).toBeGreaterThanOrEqual(50);
      expect(score).toBeLessThanOrEqual(410);
    });
  });

  describe('runBotNight（刻を通して打たせる）', () => {
    it('生き延びた刻の得点・見覚えた種・御札を、次の刻へ持ち越す', () => {
      const runs = runBotNight([FIXED_BOAR_HOUR, FIXED_BOAR_HOUR], LOOKAHEAD_BOT);
      const [first, second] = runs.map((run) => run.final);

      expect(runs).toHaveLength(2);
      expect(first.status).toBe('survived');
      expect(second.step).toBeGreaterThan(0);
      expect(second.score).toBeGreaterThanOrEqual(first.score);
      expect(second.memorized.slice(0, first.memorized.length)).toEqual(first.memorized);
    });

    it('見つかった刻で止まり、あとの刻は打たない', () => {
      const runs = runBotNight([FIXED_BOAR_HOUR, FIXED_BOAR_HOUR], GREEDY_BOT, NO_CHARMS);

      expect(runs).toHaveLength(1);
      expect(runs[0].final.status).toBe('caught');
    });

    it('2つ目の刻では、前の刻で見覚えた種は新しい種に数えない', () => {
      const [first, second] = runBotNight([FIXED_BOAR_HOUR, FIXED_BOAR_HOUR], LOOKAHEAD_BOT);
      const firstGain = first.final.score;
      const secondGain = second.final.score - first.final.score;

      expect(first.final.memorized.length).toBeGreaterThan(0);
      expect(secondGain).toBeLessThan(firstGain);
    });
  });
});
