import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import ThemeSelector from './ThemeSelector';
import { Theme, PuzzleRecord } from '../../domain/types';
import { getImageSize } from '../../infrastructure/image/get-image-size';

jest.mock('../../infrastructure/image/get-image-size', () => ({
  getImageSize: jest.fn(),
}));

const mockThemes: Theme[] = [
  {
    id: 'illustration-gallery',
    name: 'イラストギャラリー',
    description: '美しいイラスト作品のコレクション',
    unlockCondition: { type: 'always' },
    images: [
      {
        id: 'snowy_mountain_ukiyoe',
        filename: 'snowy_mountain_ukiyoe.webp',
        alt: '雪山の浮世絵風イラスト',
        themeId: 'illustration-gallery',
        hasVideo: true,
      },
    ],
  },
  {
    id: 'sea-and-sky',
    name: '海と空',
    description: '海と空の美しい景色',
    unlockCondition: { type: 'clearCount', count: 5 },
    images: [
      {
        id: 'coral_reef_fish',
        filename: 'coral_reef_fish.webp',
        alt: 'サンゴ礁の熱帯魚',
        themeId: 'sea-and-sky',
        hasVideo: false,
      },
    ],
  },
];

describe('ThemeSelector', () => {
  const defaultProps = {
    themes: mockThemes,
    records: [] as PuzzleRecord[],
    totalClears: 0,
    onImageSelect: jest.fn(),
  };

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('テーマタブが表示されること', () => {
    render(<ThemeSelector {...defaultProps} />);
    expect(screen.getByText('イラストギャラリー')).toBeInTheDocument();
  });

  it('ロック中のテーマにはロックアイコンが表示されること', () => {
    render(<ThemeSelector {...defaultProps} />);
    // 海と空は5回クリアで解放、totalClears=0なのでロック中
    const seaTab = screen.getByRole('button', { name: /海と空/ });
    expect(seaTab.textContent).toContain('🔒');
  });

  it('初期解放テーマの画像が表示されること', () => {
    render(<ThemeSelector {...defaultProps} />);
    expect(screen.getByAltText('雪山の浮世絵風イラスト')).toBeInTheDocument();
  });

  it('アンロック条件を満たすとテーマが解放されること', () => {
    render(<ThemeSelector {...defaultProps} totalClears={5} />);
    const seaTab = screen.getByText('海と空');
    expect(seaTab.textContent).not.toContain('🔒');
  });

  it('ロック中テーマをクリックしても画像が表示されないこと', () => {
    render(<ThemeSelector {...defaultProps} />);
    fireEvent.click(screen.getByRole('button', { name: /海と空/ }));
    // ロック中テーマのクリックは無視されるため、イラストギャラリーの画像が表示されたまま
    expect(screen.getByAltText('雪山の浮世絵風イラスト')).toBeInTheDocument();
  });

  it('クリア済み画像にランクバッジが表示されること', () => {
    const records: PuzzleRecord[] = [
      {
        imageId: 'snowy_mountain_ukiyoe',
        division: 4,
        bestScore: 8500,
        bestRank: '★★★',
        bestTime: 60,
        bestMoves: 30,
        clearCount: 1,
        lastClearDate: '2026-01-01T00:00:00Z',
      },
    ];
    render(<ThemeSelector {...defaultProps} records={records} />);
    expect(screen.getByText('★★★')).toBeInTheDocument();
  });

  it('鍵の付いたテーマの開け方と、今の回数が見えること', () => {
    const themes: Theme[] = [
      mockThemes[0],
      { ...mockThemes[1], unlockCondition: { type: 'clearCount', count: 5, minDivision: 3 } },
    ];
    const record: PuzzleRecord = {
      imageId: 'snowy_mountain_ukiyoe',
      division: 2,
      bestScore: 3000,
      bestRank: '★★★',
      bestTime: 10,
      bestMoves: 6,
      clearCount: 7,
      lastClearDate: '2026-12-26T00:00:00Z',
    };
    const records = [record, { ...record, division: 3, clearCount: 2 }];
    const { rerender } = render(
      <ThemeSelector {...defaultProps} themes={themes} records={records} totalClears={9} />
    );
    expect(
      screen.getByText('🔒 海と空: 3×3以上を5回クリアで解放（現在 2回）')
    ).toBeInTheDocument();

    rerender(
      <ThemeSelector
        {...defaultProps}
        themes={themes}
        records={records}
        totalClears={9}
        keptThemeIds={['sea-and-sky']}
      />
    );
    expect(screen.queryByText(/🔒/)).not.toBeInTheDocument();
  });

  describe('handleImageSelect 非同期テスト', () => {
    it('getImageSize成功でonImageSelectが発火すること', async () => {
      const onImageSelect = jest.fn();
      (getImageSize as jest.Mock).mockResolvedValue({ width: 800, height: 600 });

      render(<ThemeSelector {...defaultProps} onImageSelect={onImageSelect} />);

      // 画像をクリック
      fireEvent.click(screen.getByAltText('雪山の浮世絵風イラスト'));

      await waitFor(() => {
        expect(onImageSelect).toHaveBeenCalledWith(
          expect.stringContaining('snowy_mountain_ukiyoe.webp'),
          800,
          600
        );
      });
    });

    it('getImageSize失敗でクラッシュしないこと', async () => {
      const onImageSelect = jest.fn();
      const consoleSpy = jest.spyOn(console, 'error').mockImplementation();
      (getImageSize as jest.Mock).mockRejectedValue(new Error('Load failed'));

      render(<ThemeSelector {...defaultProps} onImageSelect={onImageSelect} />);

      // 画像をクリック
      fireEvent.click(screen.getByAltText('雪山の浮世絵風イラスト'));

      await waitFor(() => {
        expect(consoleSpy).toHaveBeenCalledWith(
          '画像の読み込みに失敗しました:',
          expect.any(Error)
        );
      });

      // onImageSelectは呼ばれないこと
      expect(onImageSelect).not.toHaveBeenCalled();

      consoleSpy.mockRestore();
    });
  });
});
