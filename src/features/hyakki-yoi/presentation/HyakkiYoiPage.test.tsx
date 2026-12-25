import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import HyakkiYoiPage from './HyakkiYoiPage';
import { PUZZLES } from '../domain/puzzles';

/** マスを行・列の番号（1始まり）で探す。役割での検索は 100 マスでは遅いので、属性で探す */
const getCell = (row: number, col: number): HTMLElement => {
  const cell = document.querySelector<HTMLElement>(`button[data-row="${row}"][data-col="${col}"]`);
  if (cell === null) throw new Error(`${row}行${col}列のマスが無い`);
  return cell;
};

/** いま表示している盤面に、収録 index 番の答えを塗る */
const fillSolution = (index: number) => {
  (PUZZLES[index]?.solution ?? []).forEach((cells, row) =>
    cells.forEach((filled, col) => {
      if (filled) fireEvent.click(getCell(row + 1, col + 1));
    }),
  );
};

describe('HyakkiYoiPage の表示', () => {
  it('題名を見出しとして表示する', () => {
    render(<HyakkiYoiPage />);

    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('百鬼うつし・宵 ― 絵巻を写す');
  });

  it('10×10 の盤面を表示する', () => {
    render(<HyakkiYoiPage />);

    expect(screen.getAllByRole('button', { name: /^\d+行\d+列/ })).toHaveLength(100);
  });

  it('はじめは完成の表示を出さない', () => {
    render(<HyakkiYoiPage />);

    expect(screen.getByRole('status')).toBeEmptyDOMElement();
  });

  it('はじめは2問目と3問目を選べない', () => {
    render(<HyakkiYoiPage />);

    expect(screen.getAllByRole('button', { name: /まだ開いていない/ })).toHaveLength(2);
  });
});

describe('HyakkiYoiPage の印の操作', () => {
  it('マスをクリックすると塗る', () => {
    render(<HyakkiYoiPage />);

    fireEvent.click(getCell(1, 3));

    expect(getCell(1, 3)).toHaveAttribute('aria-pressed', 'true');
  });

  it('塗ったマスをもう一度クリックすると元に戻す', () => {
    render(<HyakkiYoiPage />);

    fireEvent.click(getCell(1, 3));
    fireEvent.click(getCell(1, 3));

    expect(getCell(1, 3)).toHaveAttribute('aria-pressed', 'false');
  });

  it('×に切り替えてからクリックすると×を置く', () => {
    render(<HyakkiYoiPage />);

    fireEvent.click(screen.getByRole('button', { name: '×' }));
    fireEvent.click(getCell(1, 1));

    expect(getCell(1, 1)).toHaveAccessibleName('1行1列 ×印');
  });

  it('塗に戻してからクリックすると塗る', () => {
    render(<HyakkiYoiPage />);

    fireEvent.click(screen.getByRole('button', { name: '×' }));
    fireEvent.click(screen.getByRole('button', { name: '塗' }));
    fireEvent.click(getCell(1, 1));

    expect(getCell(1, 1)).toHaveAttribute('aria-pressed', 'true');
  });

  it('右クリックすると、切り替えに関係なく×を置く', () => {
    render(<HyakkiYoiPage />);

    fireEvent.contextMenu(getCell(2, 2));

    expect(getCell(2, 2)).toHaveAccessibleName('2行2列 ×印');
  });

  it('X キーを押すと、切り替えに関係なく×を置く', () => {
    render(<HyakkiYoiPage />);

    fireEvent.keyDown(getCell(2, 2), { key: 'x' });

    expect(getCell(2, 2)).toHaveAccessibleName('2行2列 ×印');
  });
});

describe('HyakkiYoiPage の「矛盾を見る」', () => {
  /** 1問目の1行目の数字は 1。2マス離して塗ると、数字と両立しなくなる */
  const contradictFirstRow = () => {
    fireEvent.click(getCell(1, 1));
    fireEvent.click(getCell(1, 3));
  };

  it('押すまでは、矛盾のある行に印を付けない（即時には判定しない）', () => {
    render(<HyakkiYoiPage />);

    contradictFirstRow();

    expect(screen.queryByRole('rowheader', { name: /（矛盾）/ })).not.toBeInTheDocument();
  });

  it('押すと、置いた印が数字と両立しない行に印を付ける', () => {
    render(<HyakkiYoiPage />);
    contradictFirstRow();

    fireEvent.click(screen.getByRole('button', { name: '矛盾を見る' }));

    expect(screen.getByRole('rowheader', { name: '1行目の数字 1（矛盾）' })).toBeInTheDocument();
  });

  it('押すと、矛盾のある行・列の本数を文で伝える', () => {
    render(<HyakkiYoiPage />);
    contradictFirstRow();

    fireEvent.click(screen.getByRole('button', { name: '矛盾を見る' }));

    expect(screen.getByText('数字と矛盾する行・列が 1 本あります')).toBeInTheDocument();
  });

  it('矛盾が無いときは、無いことを文で伝える', () => {
    render(<HyakkiYoiPage />);

    fireEvent.click(screen.getByRole('button', { name: '矛盾を見る' }));

    expect(screen.getByText('数字と矛盾する行・列はありません')).toBeInTheDocument();
  });

  it('印を置き直すと、矛盾の表示を消す', () => {
    render(<HyakkiYoiPage />);
    contradictFirstRow();
    fireEvent.click(screen.getByRole('button', { name: '矛盾を見る' }));

    fireEvent.click(getCell(1, 1));

    expect(screen.queryByRole('rowheader', { name: /（矛盾）/ })).not.toBeInTheDocument();
  });
});

describe('HyakkiYoiPage の進行', () => {
  it('数字のとおりに塗り終えると、完成と名前を表示する', () => {
    render(<HyakkiYoiPage />);

    fillSolution(0);

    expect(screen.getByRole('status')).toHaveTextContent('完成 ― 青鬼');
  });

  it('完成した盤面は、クリックしても変わらない', () => {
    render(<HyakkiYoiPage />);
    fillSolution(0);

    fireEvent.click(getCell(1, 1));

    expect(getCell(1, 1)).toHaveAttribute('aria-pressed', 'false');
  });

  it('1問目を解くと、2問目を選べるようになる', () => {
    render(<HyakkiYoiPage />);

    fillSolution(0);

    expect(screen.getByRole('button', { name: '第2問' })).toBeEnabled();
  });

  it('「次の問題へ」で次の問題の、何も置いていない盤面へ移る', () => {
    render(<HyakkiYoiPage />);
    fillSolution(0);

    fireEvent.click(screen.getByRole('button', { name: '次の問題へ' }));

    expect(document.querySelectorAll('button[data-row][aria-pressed="true"]')).toHaveLength(0);
  });

  it('3問を順に解くと、最後の問題の名前を表示する', () => {
    render(<HyakkiYoiPage />);

    fillSolution(0);
    fireEvent.click(screen.getByRole('button', { name: '次の問題へ' }));
    fillSolution(1);
    fireEvent.click(screen.getByRole('button', { name: '次の問題へ' }));
    fillSolution(2);

    expect(screen.getByRole('status')).toHaveTextContent('完成 ― 唐傘');
  });

  it('最後の問題を解いたあとは「次の問題へ」を出さない', () => {
    render(<HyakkiYoiPage />);

    fillSolution(0);
    fireEvent.click(screen.getByRole('button', { name: '次の問題へ' }));
    fillSolution(1);
    fireEvent.click(screen.getByRole('button', { name: '次の問題へ' }));
    fillSolution(2);

    expect(screen.queryByRole('button', { name: '次の問題へ' })).not.toBeInTheDocument();
  });
});
