/**
 * 四刻を通した最善の手順で、「見覚えできる手と安全な手が分かれていた手番」を数える（design.md 6章の判定の材料）。
 *
 * 100夜ぶんは重い（開発用のコンテナで約30秒）ので、ふだんは番号 1〜10 の10夜だけを確かめる。
 * 100夜ぶんを測り直すときは、次のコマンドで動かす（結果の表も出力する）:
 *
 *   HYAKKI_NIGHTS=100 npx jest src/features/hyakki-akatsuki/domain/night-split
 *
 * 数字は、探索が同点の手順のうちどれを選ぶかでも少し変わる。生成・決まり・探索を変えたら、測り直して期待値を直す。
 */
import { adoptNight } from './evaluate';
import { HOUR_IDS } from './rules';
import { solveNight } from './solver';
import { createInitialState, resolveTurn } from './turn';
import type { GameState } from './turn';
import { addTallies, countSplitTurns } from '../test-helpers';
import type { SplitTally } from '../test-helpers';

const NIGHT_COUNT = process.env.HYAKKI_NIGHTS === '100' ? 100 : 10;
const SEEDS = Array.from({ length: NIGHT_COUNT }, (_, index) => index + 1);

type NightTally = {
  readonly score: number;
  readonly explored: number;
  readonly memorized: number;
  /** 刻ごと（亥・子・丑・寅） */
  readonly tallies: ReadonlyArray<SplitTally>;
};

// 1夜ぶん: 四刻を通した最善の手順を求め、1手の解決で打ち直しながら、手番ごとの選択肢を数える
const measureNight = (seed: number): NightTally => {
  const boards = (adoptNight(seed) ?? []).map(({ board }) => board);
  const best = solveNight(boards);
  if (best === undefined) throw new Error(`番号 ${seed} の夜は、夜明けまで生き延びる手順がない`);
  const hours = boards.reduce<ReadonlyArray<{ readonly final: GameState; readonly tally: SplitTally }>>((done, board, hourIndex) => {
    const previous = done[done.length - 1]?.final;
    const start = previous
      ? createInitialState(board, previous.charms, { score: previous.score, memorized: previous.memorized })
      : createInitialState(board);
    const final = best.routes[hourIndex].reduce((state, action) => {
      const result = resolveTurn(board, state, action);
      return result.ok ? result.value : state;
    }, start);
    return [...done, { final, tally: countSplitTurns(board, best.routes[hourIndex], start) }];
  }, []);
  const last = hours[hours.length - 1].final;
  if (last.status !== 'survived' || last.score !== best.score) throw new Error(`番号 ${seed} の夜は、打ち直した得点が最善点と合わない`);
  return { score: best.score, explored: best.explored, memorized: last.memorized.length, tallies: hours.map(({ tally }) => tally) };
};

// 重いので、テストの外で1度だけ求める
const NIGHTS = SEEDS.map(measureNight);

const summarize = (nights: ReadonlyArray<NightTally>) => ({
  nights: nights.length,
  scoreTotal: nights.reduce((sum, night) => sum + night.score, 0),
  memorizedTotal: nights.reduce((sum, night) => sum + night.memorized, 0),
  splitByHour: HOUR_IDS.map((_, hourIndex) => addTallies(nights.map(({ tallies }) => tallies[hourIndex]))),
  splitThroughNight: addTallies(nights.flatMap(({ tallies }) => tallies)),
  exploredMax: Math.max(...nights.map(({ explored }) => explored)),
  exploredTotal: nights.reduce((sum, night) => sum + night.explored, 0),
});

const toPercent = ({ split, turns }: SplitTally): string => `${split}/${turns} = ${((split / turns) * 100).toFixed(1)}%`;

// 番号 1〜10 の10夜: 通し 251/600 = 41.8%
const RECORD_10 = {
  nights: 10,
  scoreTotal: 24570,
  memorizedTotal: 112,
  splitByHour: [
    { split: 39, turns: 120 },
    { split: 55, turns: 140 },
    { split: 83, turns: 160 },
    { split: 74, turns: 180 },
  ],
  splitThroughNight: { split: 251, turns: 600 },
  exploredMax: 372166,
  exploredTotal: 2148301,
};

// 番号 1〜100 の100夜（HYAKKI_NIGHTS=100 のときだけ確かめる）:
// 亥 416/1200 = 34.7%、子 503/1400 = 35.9%、丑 854/1600 = 53.4%、寅 722/1800 = 40.1%、通し 2495/6000 = 41.6%
const RECORD_100 = {
  nights: 100,
  scoreTotal: 233880,
  memorizedTotal: 1111,
  splitByHour: [
    { split: 416, turns: 1200 },
    { split: 503, turns: 1400 },
    { split: 854, turns: 1600 },
    { split: 722, turns: 1800 },
  ],
  splitThroughNight: { split: 2495, turns: 6000 },
  exploredMax: 456555,
  exploredTotal: 22269869,
};

describe('night-split（四刻を通した最善の手順の「分かれていた手番」）', () => {
  it('どの夜も、四刻ぶんの60手番を数えている', () => {
    expect(NIGHTS.map(({ tallies }) => addTallies(tallies).turns)).toEqual(SEEDS.map(() => 60));
  });

  it('番号 1〜10 の10夜の集計が、記録と一致する', () => {
    expect(summarize(NIGHTS.slice(0, 10))).toEqual(RECORD_10);
  });

  it('同じ番号の夜は、何度測っても同じ結果になる', () => {
    expect(measureNight(1)).toEqual(NIGHTS[0]);
  });

  if (NIGHT_COUNT === 100) {
    it('番号 1〜100 の100夜の集計が、記録と一致する', () => {
      const summary = summarize(NIGHTS);
      // 測り直したときに書き写せるよう、表にして出す
      console.info(
        [
          `四刻を通した最善の手順（番号 1〜100）: 得点の合計 ${summary.scoreTotal}、見覚えの合計 ${summary.memorizedTotal}`,
          ...HOUR_IDS.map((hour, hourIndex) => `  ${hour}: ${toPercent(summary.splitByHour[hourIndex])}`),
          `  通し: ${toPercent(summary.splitThroughNight)}`,
          `  調べた状態の数: 最大 ${summary.exploredMax}、合計 ${summary.exploredTotal}`,
        ].join('\n')
      );

      expect(summary).toEqual(RECORD_100);
    });
  }
});
