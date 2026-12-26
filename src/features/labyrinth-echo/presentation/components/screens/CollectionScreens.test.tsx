import { render, screen } from '@testing-library/react';
import { RecordsScreen, UnlocksScreen } from './CollectionScreens';
import { ENDINGS } from '../../../domain/constants/ending-defs';
import { UNLOCKS } from '../../../domain/constants/unlock-defs';
import type { MetaState } from '../../../domain/models/meta-state';
import { createTestMeta } from '../../../__tests__/helpers/factories';

/** 継承の画面を描き、指定した継承の行を返す。錠の付いた行は名前が「???」になるので見つからない */
const findRow = (unlockId: string, overrides: Partial<MetaState>): Element | null => {
  render(
    <UnlocksScreen particles={null} meta={createTestMeta(overrides)} lastBought={null} doUnlock={jest.fn()} setPhase={jest.fn()} />
  );
  const name = UNLOCKS.find(u => u.id === unlockId)!.name;
  return screen.queryByText(name)?.closest('.uc') ?? null;
};

describe('UnlocksScreen の解放条件', () => {
  // u21: 修羅クリアで購入できる / u31・u35: トロフィー / u36: 20回探索の実績
  it('必要な難易度が未クリアの継承は名前が伏せられる', () => {
    expect(findRow('u21', { kp: 100, clearedDifficulties: [] })).toBeNull();
    expect(screen.getAllByText('修羅をクリアして解放').length).toBeGreaterThan(0);
  });

  it('必要な難易度をクリア済みの継承は購入ボタンが出る', () => {
    const row = findRow('u21', { kp: 100, clearedDifficulties: ['abyss'] });
    expect(row).toHaveTextContent(`${UNLOCKS.find(u => u.id === 'u21')!.cost}pt`);
    expect(row).not.toHaveTextContent('🔒');
  });

  it('難易度が未クリアのトロフィーは名前が伏せられる', () => {
    expect(findRow('u31', { kp: 100, clearedDifficulties: [] })).toBeNull();
    expect(screen.getByText('探索者難度をクリアして解放')).toBeInTheDocument();
  });

  it('abyss_perfect に到達済みならトロフィーの錠が外れる', () => {
    expect(findRow('u35', { endings: ['abyss_perfect'], clearedDifficulties: [] })).toHaveTextContent('自動解放');
  });

  it('条件が未達の実績は名前が伏せられ、条件が表示される', () => {
    expect(findRow('u36', { runs: 5 })).toBeNull();
    expect(screen.getByText('20回探索する')).toBeInTheDocument();
  });

  it('条件を満たした実績は錠が外れる', () => {
    expect(findRow('u36', { runs: 25 })).toHaveTextContent('自動解放');
  });
});

describe('RecordsScreen のエンディングの手がかり', () => {
  it('まだ見ていない窓の狭い結末にだけ手がかりを出す', () => {
    const iron = ENDINGS.find(e => e.id === 'iron')!;
    const cursed = ENDINGS.find(e => e.id === 'cursed')!;
    render(<RecordsScreen particles={null} meta={createTestMeta({ endings: ['iron'] })} setPhase={jest.fn()} />);

    expect(screen.queryByText(iron.hint!)).toBeNull();
    expect(screen.getByText(cursed.hint!)).toBeInTheDocument();
  });

  it('すべて見たら手がかりの欄を出さない', () => {
    render(<RecordsScreen particles={null} meta={createTestMeta({ endings: ENDINGS.map(e => e.id) })} setPhase={jest.fn()} />);

    expect(screen.queryByText('まだ見ぬ結末への手がかり')).toBeNull();
  });
});
