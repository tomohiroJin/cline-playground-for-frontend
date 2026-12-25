import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import HyakkiYoiPage from './HyakkiYoiPage';
import { PUZZLES } from '../domain/puzzles';
import { readMitateLog } from '../infrastructure/play-log-storage';

/** マスを行・列の番号（1始まり）で探す。役割での検索は 100 マスでは遅いので、属性で探す */
const getCell = (row: number, col: number): HTMLElement => {
  const cell = document.querySelector<HTMLElement>(`button[data-row="${row}"][data-col="${col}"]`);
  if (cell === null) throw new Error(`${row}行${col}列のマスが無い`);
  return cell;
};

/** マスを1つ選ぶ（キーボードでの選択と同じ、ポインターを伴わないクリック） */
const pick = (row: number, col: number) => fireEvent.click(getCell(row, col));

/** 押して、マスをたどり、離す（なぞり入力）。button 2 は右ボタン */
const drag = (path: ReadonlyArray<readonly [number, number]>, button = 0) => {
  const [[startRow, startCol] = [1, 1], ...rest] = path;
  // jsdom には PointerEvent が無いので、ボタンの番号を持つ MouseEvent を pointerdown として送る
  fireEvent(getCell(startRow, startCol), new MouseEvent('pointerdown', { bubbles: true, button }));
  rest.forEach(([row, col]) => fireEvent.pointerMove(getCell(row, col)));
  fireEvent.pointerUp(document.body);
};

/** 収録 index 番の答えの、塗るべきマス（1始まり） */
const listSolutionCells = (index: number): ReadonlyArray<readonly [number, number]> =>
  (PUZZLES[index]?.solution ?? []).flatMap((cells, row) =>
    cells.flatMap((filled, col) => (filled ? [[row + 1, col + 1] as const] : [])),
  );

/** いま表示している盤面に、収録 index 番の答えを、先頭から ratio の割合まで塗る（塗り済みのマスは飛ばす） */
const fillSolution = (index: number, ratio = 1) => {
  const cells = listSolutionCells(index);
  cells
    .slice(0, Math.ceil(cells.length * ratio))
    .filter(([row, col]) => getCell(row, col).getAttribute('data-mark') !== 'filled')
    .forEach(([row, col]) => pick(row, col));
};

const guess = (name: string) => {
  fireEvent.change(screen.getByRole('combobox', { name: '見立て' }), {
    target: { value: Array.from(document.querySelectorAll('option')).find((option) => option.textContent === name)?.value },
  });
  fireEvent.click(screen.getByRole('button', { name: '見立てる' }));
};

const getMarks = (cells: ReadonlyArray<readonly [number, number]>) =>
  cells.map(([row, col]) => getCell(row, col).getAttribute('data-mark'));

beforeEach(() => {
  localStorage.clear();
  window.history.replaceState({}, '', '/hyakki-yoi');
});

describe('HyakkiYoiPage の表示', () => {
  it('題名を見出しとして表示する', () => {
    render(<HyakkiYoiPage />);

    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('百鬼うつし・宵 ― 絵巻を写す');
  });

  it('10×10 の盤面を表示する', () => {
    render(<HyakkiYoiPage />);

    expect(document.querySelectorAll('button[data-row]')).toHaveLength(100);
  });

  it('問題の謎かけを表示する', () => {
    render(<HyakkiYoiPage />);

    expect(screen.getByText('謎かけ「先に立つ青」')).toBeInTheDocument();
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
  it('マスを選ぶと塗り、もう一度選ぶと元に戻す', () => {
    render(<HyakkiYoiPage />);

    pick(1, 3);
    const afterFirst = getCell(1, 3).getAttribute('data-mark');
    pick(1, 3);

    expect([afterFirst, getCell(1, 3).getAttribute('data-mark')]).toEqual(['filled', 'blank']);
  });

  it('×に切り替えてから選ぶと×を置く', () => {
    render(<HyakkiYoiPage />);

    fireEvent.click(screen.getByRole('button', { name: '×' }));
    pick(1, 1);

    expect(getCell(1, 1)).toHaveAccessibleName('1行1列 ×印');
  });

  it('マスを押して離すと塗る', () => {
    render(<HyakkiYoiPage />);

    drag([[1, 3]]);

    expect(getCell(1, 3)).toHaveAttribute('data-mark', 'filled');
  });

  it('右ボタンで押すと、切り替えに関係なく×を置く', () => {
    render(<HyakkiYoiPage />);

    drag([[2, 2]], 2);

    expect(getCell(2, 2)).toHaveAttribute('data-mark', 'crossed');
  });

  it('X キーを押すと、切り替えに関係なく×を置く', () => {
    render(<HyakkiYoiPage />);

    fireEvent.keyDown(getCell(2, 2), { key: 'x' });

    expect(getCell(2, 2)).toHaveAttribute('data-mark', 'crossed');
  });
});

describe('HyakkiYoiPage のなぞり入力', () => {
  it('横へなぞると、通った行のマスをまとめて塗る', () => {
    render(<HyakkiYoiPage />);

    drag([[4, 2], [4, 3], [4, 5]]);

    expect(getMarks([[4, 2], [4, 3], [4, 4], [4, 5], [4, 6]])).toEqual(['filled', 'filled', 'filled', 'filled', 'blank']);
  });

  it('横へ動き出したあとは、上下にずれても同じ行に塗る', () => {
    render(<HyakkiYoiPage />);

    drag([[4, 2], [4, 3], [5, 4]]);

    expect(getMarks([[4, 4], [5, 4]])).toEqual(['filled', 'blank']);
  });

  it('塗ったマスから始めてなぞると、まとめて消す', () => {
    render(<HyakkiYoiPage />);
    drag([[4, 2], [4, 5]]);

    drag([[4, 2], [4, 4]]);

    expect(getMarks([[4, 2], [4, 3], [4, 4], [4, 5]])).toEqual(['blank', 'blank', 'blank', 'filled']);
  });

  it('右ボタンでなぞると、まとめて×を置く', () => {
    render(<HyakkiYoiPage />);

    drag([[1, 1], [3, 1]], 2);

    expect(getMarks([[1, 1], [2, 1], [3, 1]])).toEqual(['crossed', 'crossed', 'crossed']);
  });
});

describe('HyakkiYoiPage の元に戻す／やり直し', () => {
  it('はじめは、元に戻すもやり直しも押せない', () => {
    render(<HyakkiYoiPage />);

    expect([screen.getByRole('button', { name: '元に戻す' }), screen.getByRole('button', { name: 'やり直し' })].map(
      (button) => button.hasAttribute('disabled'),
    )).toEqual([true, true]);
  });

  it('元に戻すと、なぞった一筆がまとめて消える', () => {
    render(<HyakkiYoiPage />);
    pick(1, 1);
    drag([[4, 2], [4, 5]]);

    fireEvent.click(screen.getByRole('button', { name: '元に戻す' }));

    expect(getMarks([[1, 1], [4, 2], [4, 5]])).toEqual(['filled', 'blank', 'blank']);
  });

  it('やり直すと、元に戻した一筆が戻る', () => {
    render(<HyakkiYoiPage />);
    drag([[4, 2], [4, 5]]);
    fireEvent.click(screen.getByRole('button', { name: '元に戻す' }));

    fireEvent.click(screen.getByRole('button', { name: 'やり直し' }));

    expect(getMarks([[4, 2], [4, 5]])).toEqual(['filled', 'filled']);
  });
});

describe('HyakkiYoiPage の「矛盾を見る」', () => {
  /** 1問目の1行目の数字は 1。2マス離して塗ると、数字と両立しなくなる */
  const contradictFirstRow = () => {
    pick(1, 1);
    pick(1, 3);
  };

  it('押すまでは、矛盾のある行に印を付けない（即時には判定しない）', () => {
    render(<HyakkiYoiPage />);

    contradictFirstRow();

    expect(screen.queryByRole('rowheader', { name: /（矛盾）/ })).not.toBeInTheDocument();
  });

  it('押すと、置いた印が数字と両立しない行に印を付け、本数を文で伝える', () => {
    render(<HyakkiYoiPage />);
    contradictFirstRow();

    fireEvent.click(screen.getByRole('button', { name: '矛盾を見る' }));

    expect([
      screen.getByRole('rowheader', { name: '1行目の数字 1（矛盾）' }),
      screen.getByText('数字と矛盾する行・列が 1 本あります'),
    ]).toHaveLength(2);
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

    pick(1, 1);

    expect(screen.queryByRole('rowheader', { name: /（矛盾）/ })).not.toBeInTheDocument();
  });
});

describe('HyakkiYoiPage の見立てと朱印', () => {
  it('外すと「見立て違い」と伝え、盤面はそのまま続けられる', () => {
    render(<HyakkiYoiPage />);
    pick(1, 3);

    guess('鵺');

    expect([screen.getByText('見立て違い').textContent, getCell(1, 3).getAttribute('data-mark')]).toEqual([
      '見立て違い',
      'filled',
    ]);
  });

  it('当てると「見立てどおり」と伝え、もう見立てられなくなる', () => {
    render(<HyakkiYoiPage />);

    guess('青鬼');

    expect([screen.getByText('見立てどおり').textContent, screen.getByRole('combobox', { name: '見立て' }).hasAttribute('disabled')]).toEqual([
      '見立てどおり',
      true,
    ]);
  });

  it('見立てに正解しただけでは、朱印を出さない', () => {
    render(<HyakkiYoiPage />);

    guess('青鬼');

    expect(screen.getByRole('status')).toBeEmptyDOMElement();
  });

  it('半分より前に当てて写し終えると、名前と金朱の朱印を表示する', () => {
    render(<HyakkiYoiPage />);
    fillSolution(0, 0.4);
    guess('青鬼');

    fillSolution(0);

    expect(screen.getByRole('status')).toHaveTextContent('完成 ― 青鬼朱印：金朱');
  });

  it('半分を過ぎてから当てて写し終えると、朱の朱印を表示する', () => {
    render(<HyakkiYoiPage />);
    fillSolution(0, 0.6);
    guess('青鬼');

    fillSolution(0);

    expect(screen.getByRole('status')).toHaveTextContent('完成 ― 青鬼朱印：朱');
  });

  it('八割を過ぎてから当てて写し終えると、墨の朱印を表示する', () => {
    render(<HyakkiYoiPage />);
    fillSolution(0, 0.9);
    guess('青鬼');

    fillSolution(0);

    expect(screen.getByRole('status')).toHaveTextContent('完成 ― 青鬼朱印：墨');
  });

  it('一度外すと、早く当てても墨の朱印を表示する', () => {
    render(<HyakkiYoiPage />);
    guess('鵺');
    guess('青鬼');

    fillSolution(0);

    expect(screen.getByRole('status')).toHaveTextContent('完成 ― 青鬼朱印：墨');
  });

  it('見立てないまま写し終えると、墨の朱印を表示する', () => {
    render(<HyakkiYoiPage />);

    fillSolution(0);

    expect(screen.getByRole('status')).toHaveTextContent('完成 ― 青鬼朱印：墨');
  });

  it('次の問題へ移ると、見立ての選択と結果を空に戻す', () => {
    render(<HyakkiYoiPage />);
    guess('青鬼');
    fillSolution(0);

    fireEvent.click(screen.getByRole('button', { name: '次の問題へ' }));

    expect([screen.getByRole('combobox', { name: '見立て' }), screen.queryByText('見立てどおり')]).toEqual([
      expect.objectContaining({ value: '' }),
      null,
    ]);
  });
});

describe('HyakkiYoiPage のプレイログ', () => {
  it('見立てるたびに、その時点の塗り進み具合を localStorage に記録する', () => {
    render(<HyakkiYoiPage />);
    fillSolution(0, 0.6);

    guess('鵺');
    guess('青鬼');

    expect(readMitateLog().map(({ puzzleId, guessedId, correct, progress }) => ({ puzzleId, guessedId, correct, progress: Math.round(progress * 100) }))).toEqual([
      { puzzleId: 'oni', guessedId: 'nue', correct: false, progress: 61 },
      { puzzleId: 'oni', guessedId: 'oni', correct: true, progress: 61 },
    ]);
  });

  it('ふだんは、プレイログの表示を出さない', () => {
    render(<HyakkiYoiPage />);

    expect(screen.queryByLabelText('プレイログ（開発用）')).not.toBeInTheDocument();
  });

  it('?dev=1 のときは、プレイログと中央値を表示する', () => {
    window.history.replaceState({}, '', '/hyakki-yoi?dev=1');
    render(<HyakkiYoiPage />);
    fillSolution(0, 0.6);

    guess('青鬼');

    expect(screen.getByText('正解時の塗り進み具合の中央値: 61%（正解 1 回）')).toBeInTheDocument();
  });
});

describe('HyakkiYoiPage の進行', () => {
  it('完成した盤面は、選んでも変わらない', () => {
    render(<HyakkiYoiPage />);
    fillSolution(0);

    pick(1, 1);

    expect(getCell(1, 1)).toHaveAttribute('data-mark', 'blank');
  });

  it('1問目を解くと、2問目を選べるようになる', () => {
    render(<HyakkiYoiPage />);

    fillSolution(0);

    expect(screen.getByRole('button', { name: '第2問' })).toBeEnabled();
  });

  it('「次の問題へ」で次の問題の、何も置いていない盤面と謎かけへ移る', () => {
    render(<HyakkiYoiPage />);
    fillSolution(0);

    fireEvent.click(screen.getByRole('button', { name: '次の問題へ' }));

    expect([document.querySelectorAll('button[data-row][data-mark="filled"]').length, screen.getByText('謎かけ「誰も持たない灯」').textContent]).toEqual([
      0,
      '謎かけ「誰も持たない灯」',
    ]);
  });

  it('3問を順に解くと、最後の問題の名前を表示し、「次の問題へ」は出さない', () => {
    render(<HyakkiYoiPage />);

    fillSolution(0);
    fireEvent.click(screen.getByRole('button', { name: '次の問題へ' }));
    fillSolution(1);
    fireEvent.click(screen.getByRole('button', { name: '次の問題へ' }));
    fillSolution(2);

    expect([screen.getByRole('status').textContent, screen.queryByRole('button', { name: '次の問題へ' })]).toEqual([
      '完成 ― 唐傘朱印：墨',
      null,
    ]);
  });
});
