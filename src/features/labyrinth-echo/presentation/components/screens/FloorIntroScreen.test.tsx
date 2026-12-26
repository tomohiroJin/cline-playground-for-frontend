/**
 * 迷宮の残響 - FloorIntroScreen コンポーネントテスト
 */
import { fireEvent, render, screen } from '@testing-library/react';
import { FloorIntroScreen } from './FloorIntroScreen';
import { LEGACIES } from '../../../domain/constants/legacy-defs';
import { PATHS } from '../../../domain/constants/path-defs';
import { FLOOR_META } from '../../../domain/constants/floor-meta';
import { createTestMeta } from '../../../__tests__/helpers/factories';
import { DIFFICULTY } from '../../../domain/constants/difficulty-defs';

/** テスト用の最小 Props を生成する */
const makeProps = (overrides: Partial<Parameters<typeof FloorIntroScreen>[0]> = {}) => ({
  particles: null,
  floor: 1,
  floorMeta: FLOOR_META[1],
  floorColor: FLOOR_META[1].color,
  diff: DIFFICULTY[1],
  meta: createTestMeta(),
  progressPct: 0,
  player: null,
  paths: [PATHS[0], PATHS[2]],
  enterFloor: jest.fn(),
  ...overrides,
});

describe('FloorIntroScreen 継承バッジ', () => {
  it('legacy プロップあり: 「継承：〈アイコン〉〈名前〉」バッジが表示される', () => {
    // Arrange: lg_lian レガシーを渡す
    const legacy = LEGACIES.find(l => l.id === 'lg_lian')!;

    // Act
    render(<FloorIntroScreen {...makeProps({ legacy })} />);

    // Assert: 「継承：📜 記録者の継承」が表示される
    expect(screen.getByText(`継承：${legacy.icon} ${legacy.name}`)).toBeInTheDocument();
  });

  it('legacy プロップなし（null）: 継承バッジが表示されない', () => {
    // Arrange: legacy を明示的に null に設定

    // Act
    render(<FloorIntroScreen {...makeProps({ legacy: null })} />);

    // Assert: 「継承：」を含むテキストが存在しない
    expect(screen.queryByText(/継承：/)).toBeNull();
  });
});

describe('FloorIntroScreen 道の選択', () => {
  it('示された道を説明つきで並べ、押した道に入る', () => {
    const enterFloor = jest.fn();
    render(<FloorIntroScreen {...makeProps({ enterFloor })} />);

    expect(screen.getAllByRole('button')).toHaveLength(2);
    expect(screen.getByText(PATHS[2].hint)).toBeInTheDocument();
    expect(screen.getByText(`精神 −${PATHS[0].mnCost}`)).toBeInTheDocument();
    expect(screen.getByText(`情報 +${PATHS[2].infoGain}`)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /罠の道/ }));

    expect(enterFloor).toHaveBeenCalledWith(PATHS[2]);
  });

  it('数字キーでも選べる', () => {
    const enterFloor = jest.fn();
    render(<FloorIntroScreen {...makeProps({ enterFloor })} />);

    fireEvent.keyDown(window, { key: '2' });

    expect(enterFloor).toHaveBeenCalledWith(PATHS[2]);
  });
});
