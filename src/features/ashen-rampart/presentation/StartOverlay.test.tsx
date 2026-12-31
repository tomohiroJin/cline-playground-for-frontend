/**
 * 詳しい説明のテスト
 *
 * 最初の波の予告と「開始」は、各層の前の地図の画面へ移した（StageView.prepare.test.tsx）。
 */
import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import { StartOverlay } from './StartOverlay';
import { HEADER_CLEARANCE } from './layout-constants';

describe('StartOverlay', () => {
  it('画面上端にフローティングホームボタンぶんの余白がある', () => {
    render(<StartOverlay onClose={jest.fn()} />);
    // フローティングホームボタン（App.tsx, position: fixed）は常に画面左上に
    // 重なるため、共通側を変更せずこちら側で余白を確保して吸収する
    expect(screen.getByTestId('ashen-rampart-start-overlay')).toHaveAttribute(
      'data-header-clearance',
      HEADER_CLEARANCE
    );
  });

  it('開始説明は置けない場所の網目を説明し、琥珀色に触れない', () => {
    render(<StartOverlay onClose={jest.fn()} />);
    expect(screen.getByText(/置けない場所は灰色の斜線で暗くなります/)).toBeInTheDocument();
    expect(screen.queryByText(/琥珀色/)).toBeNull();
  });

  it('マナが城から一定間隔で入ることを説明する（反復8の基本収入）', () => {
    render(<StartOverlay onClose={jest.fn()} />);
    expect(
      screen.getByText('マナは城から6秒ごとに1ずつ入ります。魔力炉を置くとさらに増えます')
    ).toBeInTheDocument();
  });

  it('目的が示される', () => {
    render(<StartOverlay onClose={jest.fn()} />);
    expect(screen.getByText(/砦を守/)).toBeInTheDocument();
  });

  it('操作が示される（カード配置・燠火・能力表示・一時停止）', () => {
    render(<StartOverlay onClose={jest.fn()} />);
    expect(screen.getByText(/カードを選/)).toBeInTheDocument();
    expect(screen.getByText(/燠火/)).toBeInTheDocument();
    expect(screen.getByText(/範囲と能力が表示/)).toBeInTheDocument();
    expect(screen.getByText(/スペース/)).toBeInTheDocument();
  });

  it('開始説明は凡例に触れず、敵もタップすると能力が表示されると伝える（画面の寸法の設計書 §3.3）', () => {
    render(<StartOverlay onClose={jest.fn()} />);
    expect(screen.queryByText(/凡例/)).toBeNull();
    expect(
      screen.getByText('盤面の設置物や敵をタップすると範囲と能力が表示されます（札を選んでいても可）')
    ).toBeInTheDocument();
  });

  it('射程を持つ敵の説明は方角に触れない（隘路の西・城下の中と南にも射程持ちが出る。設計書 §7.1）', () => {
    render(<StartOverlay onClose={jest.fn()} />);
    expect(
      screen.getByText('射程を持つ敵は、経路の脇に置いた守り手も射程内なら壊します')
    ).toBeInTheDocument();
    expect(screen.queryByText(/北から来る敵/)).toBeNull();
  });

  it('読み返し専用で、「閉じる」だけがある（始めるのは地図の画面の「開始」。Issue #460）', () => {
    const onClose = jest.fn();
    render(<StartOverlay onClose={onClose} />);
    expect(screen.getAllByRole('button')).toHaveLength(1);
    fireEvent.click(screen.getByRole('button', { name: '閉じる' }));
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('射程の下見と、高台・ぬかるみの働きを説明する（Issue #460）', () => {
    render(<StartOverlay onClose={jest.fn()} />);
    expect(screen.getByText(/射程の輪/)).toHaveTextContent('押している間');
    expect(screen.getByText(/高台/)).toHaveTextContent('攻撃が1.3倍');
    expect(screen.getByText(/ぬかるみ/)).toHaveTextContent('足が遅く');
  });

  describe('反復5 で追加した操作の案内', () => {
    it('手札を捨てられることが操作説明に書いてある', () => {
      render(<StartOverlay onClose={jest.fn()} />);
      expect(screen.getByText(/捨て/)).toBeInTheDocument();
    });

    it('手札があふれるとライフを失うことが書いてある', () => {
      render(<StartOverlay onClose={jest.fn()} />);
      expect(screen.getByText(/あふれ/)).toBeInTheDocument();
    });

    it('経路の脇に置いた守り手も壊れることが書いてある', () => {
      render(<StartOverlay onClose={jest.fn()} />);
      // 「守り手」だけで探すと他の行にも当たりうる。この案内に固有の語で掴む
      expect(screen.getByText(/経路の脇/)).toBeInTheDocument();
    });
  });
  it('開始説明で、道に置くと敵を足止めできることを伝える（道に置けることが伝わらない失敗を避ける）', () => {
    render(<StartOverlay onClose={jest.fn()} />);
    expect(
      screen.getByText('カードを選んで盤面に置きます。道に置くと敵を足止めできます。置けない場所は灰色の斜線で暗くなります')
    ).toBeInTheDocument();
  });

  it('遠征を途中でやめる方法を説明する（Issue #219 候補3）', () => {
    render(<StartOverlay onClose={jest.fn()} />);
    expect(screen.getByText(/一時停止中は「やめる」で遠征を切り上げて、デッキの組み直しに戻れます/)).toBeInTheDocument();
  });
});
