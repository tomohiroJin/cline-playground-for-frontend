import {
  getPrologueStory,
  getStageStory,
  getEndingEpilogue,
  STAGE_REWARD_CHOICES,
} from '../domain/config/story';
import { getEnding, getRecordsToNextEnding } from '../domain/config/endings';
import { SURVEY_RECORDS } from '../domain/config/survey-records';
import { StageNumber } from '../domain/types/stage';
import { getStoryImage } from '../presentation/services/story-images';

describe('story', () => {
  /** そのステージまでの記録をすべて読んだ状態 */
  const allRecords = SURVEY_RECORDS.map(({ id }) => id);

  describe('getPrologueStory', () => {
    test('四人目の隊員が、自分で掛けた札をくぐるまでを4場面で語ること', () => {
      const { slides } = getPrologueStory();
      expect(slides).toHaveLength(4);
      expect(slides.map(({ imageKey }) => imageKey)).toEqual(['crew', 'radio', 'sign', 'inside']);
    });
  });

  describe('getStageStory', () => {
    const stages: StageNumber[] = [1, 2, 3, 4];

    test.each(stages)('ステージ%iは、記録を3件とも読んだときだけ三人の場面が加わること', stage => {
      const few = getStageStory(stage, [`${stage}-1`, `${stage}-2`]);
      const all = getStageStory(stage, allRecords);
      expect(few.id).toBe(`story_${stage}`);
      expect(few.slides.length).toBeGreaterThanOrEqual(1);
      expect(all.slides.length).toBe(few.slides.length + 1);
      expect(few.slides.some(({ fromRecords }) => fromRecords)).toBe(false);
      expect(all.slides.filter(({ fromRecords }) => fromRecords)).toHaveLength(1);
    });

    test('読み残しがあるときは、件数と、場面が欠けていることを知らせること', () => {
      expect(getStageStory(1, ['1-1']).note).toContain('1/3');
      expect(getStageStory(1, allRecords).note).toBeUndefined();
    });

    test('ほかの層の記録は数えないこと', () => {
      expect(getStageStory(2, ['1-1', '1-2', '1-3']).note).toContain('0/3');
    });

    test('ステージ5は、核の場面のあとに、記録の数に応じた結末が続くこと', () => {
      const last = (count: number) => getStageStory(5, allRecords.slice(0, count)).slides.map(({ imageKey }) => imageKey);
      expect(last(0)).toEqual(['core', 'end_sign']);
      expect(last(5)).toEqual(['core', 'end_lights']);
      expect(last(15)).toEqual(['core', 'end_read', 'end_open', 'end_dawn']);
    });

    test('どの場面にも、題・本文・登録済みの絵があること', () => {
      const scenes = [getPrologueStory(), ...([1, 2, 3, 4, 5] as const).flatMap(stage => [getStageStory(stage, []), getStageStory(stage, allRecords)])];
      for (const slide of scenes.flatMap(({ slides }) => slides)) {
        expect(slide.title).toBeTruthy();
        expect(slide.lines.length).toBeGreaterThanOrEqual(3);
        expect(getStoryImage(slide.imageKey)).toBeDefined();
      }
    });
  });

  describe('getEnding', () => {
    test.each([[0, 'sign'], [4, 'sign'], [5, 'lights'], [14, 'lights'], [15, 'dawn']])('記録%i件の結末は %s', (count, id) => {
      expect(getEnding(count).id).toBe(id);
    });

    test('別の結末までの残り件数が分かり、最後の結末では出さないこと', () => {
      expect(getRecordsToNextEnding(3)).toBe(2);
      expect(getRecordsToNextEnding(14)).toBe(1);
      expect(getRecordsToNextEnding(15)).toBeUndefined();
    });
  });

  describe('getEndingEpilogue', () => {
    test('全5種類の評価に対してテキストを返すこと', () => {
      const ratings = ['s', 'a', 'b', 'c', 'd'] as const;
      for (const rating of ratings) {
        const epilogue = getEndingEpilogue(rating);
        expect(epilogue).toBeDefined();
        expect(epilogue).toHaveProperty('title');
        expect(epilogue).toHaveProperty('text');
      }
    });

    test('全5種類のエピローグにparagraphsが存在すること', () => {
      const ratings = ['s', 'a', 'b', 'c', 'd'] as const;
      for (const rating of ratings) {
        const epilogue = getEndingEpilogue(rating);
        expect(epilogue.paragraphs).toBeDefined();
        expect(Array.isArray(epilogue.paragraphs)).toBe(true);
        expect(epilogue.paragraphs!.length).toBeGreaterThanOrEqual(1);
      }
    });
  });

  describe('STAGE_REWARD_CHOICES', () => {
    test('6種類の報酬選択肢が存在すること', () => {
      expect(STAGE_REWARD_CHOICES).toHaveLength(6);
    });

    test('効果の説明に、内部の変数名を出さないこと', () => {
      for (const { effect } of STAGE_REWARD_CHOICES) {
        expect(effect.replaceAll('HP', '')).not.toMatch(/[A-Za-z]/);
      }
    });
  });
});
