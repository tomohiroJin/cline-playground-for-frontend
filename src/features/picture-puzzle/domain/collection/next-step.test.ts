import { PuzzleRecord } from '../types';
import { themes } from '../theme/themes';
import { decideNextStep, findLatestArtwork } from './next-step';

const record = (imageId: string, over: Partial<PuzzleRecord> = {}): PuzzleRecord => ({
  imageId,
  division: 3,
  bestScore: 5000,
  bestRank: '★★★',
  bestTime: 30,
  bestMoves: 30,
  clearCount: 1,
  lastClearDate: '2026-12-01T00:00:00.000Z',
  ...over,
});

const decide = (imageId: string, before: PuzzleRecord[], after: PuzzleRecord[]) =>
  decideNextStep({
    themes,
    imageId,
    before: { totalClears: 0, records: before },
    after: { totalClears: 0, records: after },
  });

const FIRST_SIX = [
  'snowy_mountain_ukiyoe',
  'moonlight_dancer',
  'camel_in_the_desert',
  'midnight_neon_street',
  'sunset_candy_shop',
  'chalk_drawing_kids',
];

describe('decideNextStep — 完成の後に出す目標と次の作品', () => {
  it('同じ展示室に未収蔵の作品があれば、残りの点数とその作品を示す', () => {
    const step = decide('snowy_mountain_ukiyoe', [], [record('snowy_mountain_ukiyoe')]);
    expect(step.goal).toBe('「イラストギャラリー」の収蔵まで、あと1点');
    expect(step.artwork?.id).toBe('moonlight_dancer');
  });

  it('展示室がそろっていれば、次の開館までの回数と、ほかの展示室の作品を示す', () => {
    const before = [record('snowy_mountain_ukiyoe')];
    const step = decide('moonlight_dancer', before, [...before, record('moonlight_dancer')]);
    expect(step.goal).toBe('「海と空」の開館まで、あと3回（3×3以上）');
    expect(step.artwork?.id).toBe('camel_in_the_desert');
  });

  it('この完成で開館したら、開館の知らせとその展示室の作品を示す', () => {
    const before = [record('snowy_mountain_ukiyoe', { clearCount: 4 })];
    const after = [record('snowy_mountain_ukiyoe', { clearCount: 5 })];
    const step = decide('snowy_mountain_ukiyoe', before, after);
    expect(step.goal).toBe('「海と空」が開館しました');
    expect(step.artwork?.id).toBe('coral_reef_fish');
  });

  it('2つ同時に開館したら、両方を知らせる', () => {
    const before = [record('snowy_mountain_ukiyoe', { division: 4, clearCount: 4 })];
    const after = [record('snowy_mountain_ukiyoe', { division: 4, clearCount: 5 })];
    expect(decide('snowy_mountain_ukiyoe', before, after).goal).toBe(
      '「海と空」「四季」が開館しました'
    );
  });

  it('開館した後にもう一度解いても、開館の知らせは繰り返さない', () => {
    const before = [record('snowy_mountain_ukiyoe', { clearCount: 5 })];
    const after = [record('snowy_mountain_ukiyoe', { clearCount: 6 })];
    expect(decide('snowy_mountain_ukiyoe', before, after).goal).not.toContain('開館しました');
  });

  it('以前の条件で開いていた展示室は、新しく開館したとは言わない', () => {
    const step = decideNextStep({
      themes,
      imageId: 'snowy_mountain_ukiyoe',
      before: {
        totalClears: 9,
        records: [record('snowy_mountain_ukiyoe', { clearCount: 4 })],
        keptThemeIds: ['sea-and-sky'],
      },
      after: {
        totalClears: 10,
        records: [record('snowy_mountain_ukiyoe', { clearCount: 5 })],
        keptThemeIds: ['sea-and-sky'],
      },
    });
    expect(step.goal).not.toContain('開館しました');
  });

  it('未開館の展示室の作品（本日の一枚）を解いても、入れない展示室へは誘わない', () => {
    const step = decide('starry_beach', [], [record('starry_beach')]);
    expect(step.goal).toBe('「海と空」の開館まで、あと4回（3×3以上）');
    expect(step.artwork?.id).toBe('snowy_mountain_ukiyoe');
  });

  it('入れる展示室がすべてそろっていれば、まだ★★★でない作品を次に示す', () => {
    const records = FIRST_SIX.map(id =>
      record(id, { division: 2, bestRank: id === 'camel_in_the_desert' ? '★★☆' : '★★★' })
    );
    const step = decide('snowy_mountain_ukiyoe', records, records);
    expect(step.goal).toBe('「海と空」の開館まで、あと5回（3×3以上）');
    expect(step.artwork?.id).toBe('camel_in_the_desert');
  });

  it('ミステリーだけが残れば、収蔵していない展示室の数を示す', () => {
    const records = [
      ...FIRST_SIX.slice(0, 4).map(id => record(id, { division: 4, clearCount: 2 })),
      record('coral_reef_fish'),
      record('cumulonimbus_port_town'),
      record('starry_beach'),
    ];
    expect(decide('starry_beach', records, records).goal).toBe(
      '「ミステリー」の開館まで、あと2室（各展示室で1点以上収蔵）'
    );
  });

  it('全作品を収蔵したら★★★の残りを、全作品が★★★なら達成を示し、次の作品は無い', () => {
    const all = themes.flatMap(t => t.images).map(i => record(i.id, { division: 4 }));
    const almost = all.map(r => (r.imageId === 'starry_beach' ? { ...r, bestRank: 'クリア' as const } : r));
    const step = decide('autumn_valley', almost, almost);
    expect(step.goal).toBe('全作品の★★★まで、あと1点');
    expect(step.artwork?.id).toBe('starry_beach');

    expect(decide('autumn_valley', all, all)).toEqual({
      goal: '全作品を★★★で収蔵しました',
      artwork: undefined,
    });
  });
});

describe('findLatestArtwork — 最後に収蔵した作品', () => {
  it('最後に解いた作品を返す', () => {
    const records = [
      record('camel_in_the_desert', { lastClearDate: '2026-12-03T00:00:00.000Z' }),
      record('snowy_mountain_ukiyoe', { lastClearDate: '2026-12-02T00:00:00.000Z' }),
    ];
    expect(findLatestArtwork(themes, records)?.id).toBe('camel_in_the_desert');
  });

  it('記録が無いか、一覧に無い作品だけなら undefined を返す', () => {
    expect(findLatestArtwork(themes, [])).toBeUndefined();
    expect(findLatestArtwork(themes, [record('my_photo')])).toBeUndefined();
  });
});
