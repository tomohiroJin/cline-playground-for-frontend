import { STAGES } from '../domain/expedition/stage-pool';
import { arrivalReviewText, arrivalText, stageArrivalOf } from './stage-arrival';

const stageOf = (id: string) => STAGES.find((stage) => stage.id === id)!;

describe('stageArrivalOf', () => {
  it('台本から、序盤と後半の割合と敵の種類を出す', () => {
    // 涸れ沢: 序盤 96+88+36=220、後半 40（雑兵2）→ 220/260 = 85%
    expect(stageArrivalOf(stageOf('dry-creek').waves)).toEqual({
      earlyPercent: 85,
      latePercent: 15,
      earlyEnemyIds: ['grunt', 'runner', 'swarm'],
      lateEnemyIds: ['grunt'],
    });
  });

  it.each(STAGES.map((stage) => [stage.name, stage] as const))(
    '%s: 絵で長くなる側が、型のバッジの文言と食い違わない',
    (_name, stage) => {
      const { earlyPercent, latePercent } = stageArrivalOf(stage.waves);
      expect(earlyPercent + latePercent).toBe(100);
      expect(earlyPercent > latePercent ? 'rush' : 'late').toBe(stage.tempo);
    }
  );
});

describe('来方の文', () => {
  it('絵の読み上げは、割合と敵の名前を言う', () => {
    expect(arrivalText(stageArrivalOf(stageOf('dry-creek').waves))).toBe(
      '敵の体力の割合: 序盤 85%（雑兵・俊足・群れ）、後半 15%（雑兵）'
    );
  });

  it('振り返りは、型ごとに言い分ける', () => {
    expect(arrivalReviewText(stageOf('dry-creek'))).toBe('涸れ沢は、敵が序盤から速く来る面だった');
    expect(arrivalReviewText(stageOf('narrows'))).toBe('隘路は、敵が後半に重く来る面だった');
  });
});
