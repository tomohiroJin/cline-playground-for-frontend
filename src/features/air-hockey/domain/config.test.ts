import { FIELDS, ITEMS } from './config';

describe('ITEMS 設定に新アイテムが追加されている', () => {
  it('Shield アイテムが ITEMS に含まれる', () => {
    const shield = ITEMS.find(i => i.id === 'shield');
    expect(shield).toBeDefined();
    expect(shield!.name).toBe('Shield');
    expect(shield!.color).toBe('#FFD700');
  });

  it('Magnet アイテムが ITEMS に含まれる', () => {
    const magnet = ITEMS.find(i => i.id === 'magnet');
    expect(magnet).toBeDefined();
    expect(magnet!.name).toBe('Magnet');
    expect(magnet!.color).toBe('#FF6B35');
  });

  it('Big アイテムが ITEMS に含まれる', () => {
    const big = ITEMS.find(i => i.id === 'big');
    expect(big).toBeDefined();
    expect(big!.name).toBe('Big');
    expect(big!.color).toBe('#00FF88');
  });
});

describe('FIELDS', () => {
  it('6種類あり、ID が重ならない', () => {
    expect(FIELDS.map(f => f.id)).toEqual(['classic', 'wide', 'pillars', 'zigzag', 'fortress', 'bastion']);
  });

  it('classic には障害物が無い', () => {
    expect(FIELDS.find(f => f.id === 'classic')!.obstacles).toHaveLength(0);
  });

  it('fortress の障害物は耐久3で壊せる', () => {
    expect(FIELDS.find(f => f.id === 'fortress')).toMatchObject({ destructible: true, obstacleHp: 3 });
  });
});

describe('ITEMS の一覧', () => {
  it('6種類あり、ID が重ならない', () => {
    expect(new Set(ITEMS.map(i => i.id)).size).toBe(6);
    expect(ITEMS).toHaveLength(6);
  });
});
