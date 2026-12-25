import { entityFactory } from './entities';
import { recordDeficit, recordPlayerItem } from './match-stats';

describe('試合の統計', () => {
  it('プレイヤーが負けていた最大の点差を残す', () => {
    const stats = entityFactory.createMatchStats();
    recordDeficit(stats, { p: 0, c: 3 });
    recordDeficit(stats, { p: 2, c: 3 });
    recordDeficit(stats, { p: 5, c: 3 });
    expect(stats.maxDeficit).toBe(3);
  });

  it('プレイヤーが取ったアイテムの数と、重複のない種類を残す', () => {
    const stats = entityFactory.createMatchStats();
    recordPlayerItem(stats, 'speed');
    recordPlayerItem(stats, 'speed');
    recordPlayerItem(stats, 'big');
    expect(stats.playerItemsCollected).toBe(3);
    expect(stats.playerItemTypes).toEqual(['speed', 'big']);
  });
});
