import { SHP } from '../game-config';
import { findNextUnlock } from './next-unlock';

describe('次に買う物の目安', () => {
  it('まだ持っていない一番安い品と、足りない PT を返す', () => {
    expect(findNextUnlock({ pts: 12, sty: ['standard'], ui: [] })).toEqual({ name: '危険強調', lack: 38 });
  });

  it('持っている品は飛ばし、買えるなら足りない PT は 0 になる', () => {
    expect(findNextUnlock({ pts: 90, sty: ['standard'], ui: ['ui_danger'] })).toEqual({ name: 'タイミングバー+', lack: 0 });
  });

  it('全部持っていれば何も返さない', () => {
    const ids = (tp: 's' | 'u') => SHP.filter(i => i.tp === tp).map(i => i.id);
    expect(findNextUnlock({ pts: 0, sty: ids('s'), ui: ids('u') })).toBeUndefined();
  });
});
