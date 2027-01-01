import React from 'react';
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import HyakkiYoiPage from './HyakkiYoiPage';
import { PUZZLES } from '../domain/puzzles';
import { SOLVE_ORDER, SOLVE_ORDER_EDITION } from '../domain/solve-order';
import { ENDING_SCENES, INTERLUDES, INTRO_SCENES } from '../domain/stories';
import { createTalismanPuzzle, toDateKey } from '../domain/talisman';
import { BEFORE_SOUND_SAVE } from '../domain/test-helpers/before-sound-save';
import { MISS_TEXT, NO_CONTRADICTION_TEXT, RENEWED_TEXT, RIDDLE_OPENED_TEXT, TALISMAN_DONE_TEXT } from '../domain/texts';
import { readMitateLog } from '../infrastructure/play-log-storage';
import { readProgress, writeProgress } from '../infrastructure/progress-storage';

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

/** 見立ての札 */
const getCard = (name: string) => within(screen.getByRole('group', { name: '見立て' })).getByRole('button', { name });

const guess = (name: string) => fireEvent.click(getCard(name));

const getMarks = (cells: ReadonlyArray<readonly [number, number]>) =>
  cells.map(([row, col]) => getCell(row, col).getAttribute('data-mark'));

const INTRO_TEXT = INTRO_SCENES[0]?.text ?? '';
const ENDING_TEXT = ENDING_SCENES[0]?.text ?? '';

const FIRST_FRAME = '一 控え「先を行くもの」を写す';

/** 導入を閉じて、絵巻の画面にする */
const renderAtScroll = () => {
  const view = render(<HyakkiYoiPage />);
  fireEvent.click(screen.getByRole('button', { name: 'とばす' }));
  return view;
};

/** 絵巻で、いま写せる（まだ解いていない、開いている）枠 */
const getOpenFrames = () =>
  screen.getAllByRole('button', { name: /控え「/ }).filter((button) => !button.hasAttribute('disabled'));

/**
 * 解く順番で、その問題より前にある問題を、解いた状態で保存しておく。
 * 鬼は解く順番の先頭なので、何も解いていない保存になる（順番が変わっても、鬼から始めるテストがそのまま使えるようにしてある）。
 */
const seedSolvedBefore = (id: string) => {
  const solved = SOLVE_ORDER.slice(0, SOLVE_ORDER.indexOf(id)).map((id) => {
    const solution = PUZZLES.find((puzzle) => puzzle.id === id)?.solution ?? [];
    return [id, { board: solution.map((cells) => cells.map((filled) => (filled ? '#' : '.')).join('')), missCount: 0 }];
  });
  writeProgress({
    introSeen: false,
    puzzles: Object.fromEntries(solved),
    autoCross: true,
    endingSeen: false,
    talisman: {},
    solveOrder: SOLVE_ORDER_EDITION,
  });
};

/** 鬼の問題（絵巻の1枠目）が開いた状態にして、導入を閉じ、鬼の問題を開く */
const renderAtFirstPuzzle = () => {
  seedSolvedBefore('oni');
  const view = renderAtScroll();
  fireEvent.click(screen.getByRole('button', { name: FIRST_FRAME }));
  return view;
};

beforeEach(() => {
  localStorage.clear();
  window.history.replaceState({}, '', '/hyakki-yoi');
});

describe('HyakkiYoiPage の導入', () => {
  it('題名を見出しとして表示する', () => {
    render(<HyakkiYoiPage />);

    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('百鬼うつし・宵 ― 絵巻を写す');
  });

  it('はじめて開くと、導入の文章を表示する', () => {
    render(<HyakkiYoiPage />);

    expect(screen.getByText(INTRO_TEXT)).toBeInTheDocument();
  });

  it('導入を閉じると、絵巻の画面になる', () => {
    renderAtScroll();

    expect(screen.getByRole('list', { name: '絵巻' })).toBeInTheDocument();
  });

  it('導入を一度閉じたら、開き直しても導入は出さず、絵巻から始まる', () => {
    renderAtScroll().unmount();

    render(<HyakkiYoiPage />);

    expect([screen.queryByText(INTRO_TEXT), screen.getByRole('list', { name: '絵巻' }).tagName]).toEqual([null, 'OL']);
  });
});

describe('HyakkiYoiPage の絵巻', () => {
  it('12枠を並べる', () => {
    renderAtScroll();

    expect(screen.getByRole('list', { name: '絵巻' }).children).toHaveLength(12);
  });

  it('はじめに選べるのは、解く順番の先頭の問題の枠だけ', () => {
    renderAtScroll();
    const firstHint = PUZZLES.find((puzzle) => puzzle.id === SOLVE_ORDER[0])?.hint;

    expect(getOpenFrames().map((button) => button.getAttribute('aria-label')?.replace(/^\S+ /, ''))).toEqual([
      `控え「${firstHint}」を写す`,
    ]);
  });

  it('12枠とも問題があり、「まだ写せない」枠は無い', () => {
    renderAtScroll();

    expect(screen.queryAllByRole('button', { name: /（まだ写せない）$/ })).toEqual([]);
  });

  it('15×15 の問題の枠を選ぶと、15×15 の盤面を表示する', () => {
    seedSolvedBefore('rokurokubi');
    renderAtScroll();

    fireEvent.click(screen.getByRole('button', { name: '七 控え「高みからのぞく顔」を写す' }));

    expect(document.querySelectorAll('button[data-row]')).toHaveLength(225);
  });

  it('枠を選ぶと、その問題の盤面と控えの前半を表示する', () => {
    renderAtFirstPuzzle();

    expect([document.querySelectorAll('button[data-row]').length, screen.getByRole('note').textContent]).toEqual([
      100,
      '先を行くもの',
    ]);
  });

  it('問題を解いて絵巻へ戻ると、その枠に名札と朱印が付き、次の枠が開く', () => {
    renderAtFirstPuzzle();
    fillSolution(0);

    fireEvent.click(screen.getByRole('button', { name: '絵巻へ戻る' }));

    expect([
      screen.getByRole('button', { name: '一 青鬼（朱印：墨）' }).tagName,
      screen.getByRole('button', { name: '二 控え「火をまとうもの」を写す' }).hasAttribute('disabled'),
    ]).toEqual(['BUTTON', false]);
  });

  it('途中で絵巻へ戻って開き直しても、置いた印は残る', () => {
    renderAtFirstPuzzle();
    pick(1, 3);
    fireEvent.click(screen.getByRole('button', { name: '絵巻へ戻る' }));

    fireEvent.click(screen.getByRole('button', { name: FIRST_FRAME }));

    expect(getCell(1, 3)).toHaveAttribute('data-mark', 'filled');
  });
});

describe('HyakkiYoiPage の進行の保存', () => {
  it('置いた印を localStorage に保存する', () => {
    renderAtFirstPuzzle();

    pick(2, 3);

    expect(readProgress().puzzles.oni?.board[1]).toBe('..#.......');
  });

  it('開き直すと、途中の盤面から続けられる', () => {
    const first = renderAtFirstPuzzle();
    pick(2, 3);
    fireEvent.click(screen.getByRole('button', { name: '×' }));
    pick(2, 1);
    first.unmount();

    render(<HyakkiYoiPage />);
    fireEvent.click(screen.getByRole('button', { name: FIRST_FRAME }));

    expect(getMarks([[2, 1], [2, 3]])).toEqual(['crossed', 'filled']);
  });

  it('開き直しても、解いた問題と朱印は残り、次の枠が開いている', () => {
    const first = renderAtFirstPuzzle();
    fillSolution(0, 0.3);
    guess('青鬼');
    fillSolution(0);
    first.unmount();

    render(<HyakkiYoiPage />);

    expect([
      screen.getByRole('button', { name: '一 青鬼（朱印：金朱）' }).tagName,
      screen.getByRole('button', { name: '二 控え「火をまとうもの」を写す' }).hasAttribute('disabled'),
    ]).toEqual(['BUTTON', false]);
  });

  it('保存が壊れていたら捨てて、最初の状態（導入）から始まる', () => {
    localStorage.setItem('hyakki-yoi:v1', '{壊れている');

    render(<HyakkiYoiPage />);

    expect(screen.getByText(INTRO_TEXT)).toBeInTheDocument();
  });

  it('盤面の保存だけが壊れていたら、その問題を最初の盤面に戻す', () => {
    seedSolvedBefore('oni');
    const saved = readProgress();
    writeProgress({ ...saved, introSeen: true, puzzles: { ...saved.puzzles, oni: { board: ['#'], missCount: 0 } } });

    render(<HyakkiYoiPage />);
    fireEvent.click(screen.getByRole('button', { name: FIRST_FRAME }));

    expect(document.querySelectorAll('button[data-row][data-mark="blank"]')).toHaveLength(100);
  });
});

describe('HyakkiYoiPage の解説文', () => {
  it('写し終えるまでは、解説文を出さない', () => {
    renderAtFirstPuzzle();

    expect(screen.queryByLabelText('解説')).not.toBeInTheDocument();
  });

  it('写し終えると、解説文と「暁の帖では：…」の1行を表示する', () => {
    renderAtFirstPuzzle();

    fillSolution(0);

    expect([
      screen.getByLabelText('解説').textContent?.includes('師の控えには、こうある。『先に立つ青』。'),
      screen.getByText('暁の帖では：顔は見ていない。').tagName,
    ]).toEqual([true, 'P']);
  });

  it('解説文を読まなくても、すぐに次の問題へ進める', () => {
    renderAtFirstPuzzle();
    fillSolution(0);

    fireEvent.click(screen.getByRole('button', { name: '次の問題へ' }));

    expect(screen.getByRole('note')).toHaveTextContent(/^火をまとうもの$/);
  });
});

describe('HyakkiYoiPage の印の操作', () => {
  it('マスを選ぶと塗り、もう一度選ぶと元に戻す', () => {
    renderAtFirstPuzzle();

    pick(1, 3);
    const afterFirst = getCell(1, 3).getAttribute('data-mark');
    pick(1, 3);

    expect([afterFirst, getCell(1, 3).getAttribute('data-mark')]).toEqual(['filled', 'blank']);
  });

  it('×に切り替えてから選ぶと×を置く', () => {
    renderAtFirstPuzzle();

    fireEvent.click(screen.getByRole('button', { name: '×' }));
    pick(1, 1);

    expect(getCell(1, 1)).toHaveAccessibleName('1行1列 ×印');
  });

  it('マスを押して離すと塗る', () => {
    renderAtFirstPuzzle();

    drag([[1, 3]]);

    expect(getCell(1, 3)).toHaveAttribute('data-mark', 'filled');
  });

  it('右ボタンで押すと、切り替えに関係なく×を置く', () => {
    renderAtFirstPuzzle();

    drag([[2, 2]], 2);

    expect(getCell(2, 2)).toHaveAttribute('data-mark', 'crossed');
  });

  it('X キーを押すと、切り替えに関係なく×を置く', () => {
    renderAtFirstPuzzle();

    fireEvent.keyDown(getCell(2, 2), { key: 'x' });

    expect(getCell(2, 2)).toHaveAttribute('data-mark', 'crossed');
  });
});

describe('HyakkiYoiPage のなぞり入力', () => {
  it('横へなぞると、通った行のマスをまとめて塗る', () => {
    renderAtFirstPuzzle();

    drag([[4, 2], [4, 3], [4, 5]]);

    expect(getMarks([[4, 2], [4, 3], [4, 4], [4, 5], [4, 6]])).toEqual(['filled', 'filled', 'filled', 'filled', 'blank']);
  });

  it('横へ動き出したあとは、上下にずれても同じ行に塗る', () => {
    renderAtFirstPuzzle();

    drag([[4, 2], [4, 3], [5, 4]]);

    expect(getMarks([[4, 4], [5, 4]])).toEqual(['filled', 'blank']);
  });

  it('塗ったマスから始めてなぞると、まとめて消す', () => {
    renderAtFirstPuzzle();
    drag([[4, 2], [4, 5]]);

    drag([[4, 2], [4, 4]]);

    expect(getMarks([[4, 2], [4, 3], [4, 4], [4, 5]])).toEqual(['blank', 'blank', 'blank', 'filled']);
  });

  it('右ボタンでなぞると、まとめて×を置く', () => {
    renderAtFirstPuzzle();

    drag([[1, 1], [3, 1]], 2);

    expect(getMarks([[1, 1], [2, 1], [3, 1]])).toEqual(['crossed', 'crossed', 'crossed']);
  });
});

describe('HyakkiYoiPage の元に戻す／やり直し', () => {
  it('はじめは、元に戻すもやり直しも押せない', () => {
    renderAtFirstPuzzle();

    expect([screen.getByRole('button', { name: '元に戻す' }), screen.getByRole('button', { name: 'やり直し' })].map(
      (button) => button.hasAttribute('disabled'),
    )).toEqual([true, true]);
  });

  it('元に戻すと、なぞった一筆がまとめて消える', () => {
    renderAtFirstPuzzle();
    pick(1, 1);
    drag([[4, 2], [4, 5]]);

    fireEvent.click(screen.getByRole('button', { name: '元に戻す' }));

    expect(getMarks([[1, 1], [4, 2], [4, 5]])).toEqual(['filled', 'blank', 'blank']);
  });

  it('やり直すと、元に戻した一筆が戻る', () => {
    renderAtFirstPuzzle();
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
    renderAtFirstPuzzle();

    contradictFirstRow();

    expect(screen.queryByRole('rowheader', { name: /（矛盾）/ })).not.toBeInTheDocument();
  });

  it('押すと、置いた印が数字と両立しない行に印を付け、本数を文で伝える', () => {
    renderAtFirstPuzzle();
    contradictFirstRow();

    fireEvent.click(screen.getByRole('button', { name: '矛盾を見る' }));

    expect([
      screen.getByRole('rowheader', { name: '1行目の数字 1（矛盾）' }),
      screen.getByText('数字と矛盾する行・列が 1 本あります'),
    ]).toHaveLength(2);
  });

  it('矛盾が見つからないときは、塗り違いが無いとは限らないことも伝える', () => {
    renderAtFirstPuzzle();

    fireEvent.click(screen.getByRole('button', { name: '矛盾を見る' }));

    expect(screen.getByText(NO_CONTRADICTION_TEXT)).toBeInTheDocument();
  });

  it('印を置き直すと、矛盾の表示を消す', () => {
    renderAtFirstPuzzle();
    contradictFirstRow();
    fireEvent.click(screen.getByRole('button', { name: '矛盾を見る' }));

    pick(1, 1);

    expect(screen.queryByRole('rowheader', { name: /（矛盾）/ })).not.toBeInTheDocument();
  });
});

describe('HyakkiYoiPage の見立てと朱印', () => {
  it('外すと墨の一言で伝え、盤面はそのまま続けられる', () => {
    renderAtFirstPuzzle();
    fillSolution(0, 0.3);

    guess('鬼火');

    expect([screen.getByText(MISS_TEXT).textContent, getCell(1, 3).getAttribute('data-mark')]).toEqual([
      MISS_TEXT,
      'filled',
    ]);
  });

  it('当てると「見立てどおり」と伝え、もう見立てられなくなる', () => {
    renderAtFirstPuzzle();

    fillSolution(0, 0.3);
    guess('青鬼');

    expect([screen.getByText('見立てどおり').textContent, getCard('青鬼').hasAttribute('disabled')]).toEqual([
      '見立てどおり',
      true,
    ]);
  });

  it('見立てに正解しただけでは、朱印を出さない', () => {
    renderAtFirstPuzzle();
    fillSolution(0, 0.3);

    guess('青鬼');

    expect(screen.getByRole('status')).toBeEmptyDOMElement();
  });

  it('半分より前に当てて写し終えると、名前と金朱の朱印を表示する', () => {
    renderAtFirstPuzzle();
    fillSolution(0, 0.4);
    guess('青鬼');

    fillSolution(0);

    expect(screen.getByRole('status')).toHaveTextContent('完成 ― 青鬼朱印：金朱');
  });

  it('半分を過ぎてから当てて写し終えると、朱の朱印を表示する', () => {
    renderAtFirstPuzzle();
    fillSolution(0, 0.6);
    guess('青鬼');

    fillSolution(0);

    expect(screen.getByRole('status')).toHaveTextContent('完成 ― 青鬼朱印：朱');
  });

  it('八割を過ぎてから当てて写し終えると、墨の朱印を表示する', () => {
    renderAtFirstPuzzle();
    fillSolution(0, 0.9);
    guess('青鬼');

    fillSolution(0);

    expect(screen.getByRole('status')).toHaveTextContent('完成 ― 青鬼朱印：墨');
  });

  it('一度外すと、早く当てても墨の朱印を表示する', () => {
    renderAtFirstPuzzle();
    fillSolution(0, 0.3);
    guess('鬼火');
    guess('青鬼');

    fillSolution(0);

    expect(screen.getByRole('status')).toHaveTextContent('完成 ― 青鬼朱印：墨');
  });

  it('見立てないまま写し終えると、墨の朱印を表示する', () => {
    renderAtFirstPuzzle();

    fillSolution(0);

    expect(screen.getByRole('status')).toHaveTextContent('完成 ― 青鬼朱印：墨');
  });

  it('次の問題へ移ると、次の3体の札になり、見立ての結果は空に戻る', () => {
    renderAtFirstPuzzle();
    fillSolution(0, 0.3);
    guess('青鬼');
    fillSolution(0);

    fireEvent.click(screen.getByRole('button', { name: '次の問題へ' }));

    expect([getCard('鬼火').getAttribute('data-outcome'), screen.queryByText('見立てどおり')]).toEqual([null, null]);
  });
});

describe('HyakkiYoiPage の見立てが開く条件', () => {
  const total = listSolutionCells(0).length;
  const needed = Math.ceil(total * 0.25);
  const isClosed = () => getCard('青鬼').hasAttribute('disabled');

  it('何も塗っていない盤では見立てられず、あと何マスで開くかを出す', () => {
    renderAtFirstPuzzle();

    expect([isClosed(), screen.getByText(`あと${needed}マス塗ると、見立てられる`).tagName]).toEqual([true, 'P']);
  });

  it('答えと違うマスでも、塗った数だけ残りが減る（正誤を漏らさない）', () => {
    renderAtFirstPuzzle();

    pick(10, 1);

    expect([listSolutionCells(0).some(([row, col]) => row === 10 && col === 1), screen.getByText(/^あと\d+マス/).textContent]).toEqual([
      false,
      `あと${needed - 1}マス塗ると、見立てられる`,
    ]);
  });

  it('塗った数が 25% に届くと開き、消しても、開き直しても閉じない', () => {
    const first = renderAtFirstPuzzle();
    listSolutionCells(0).slice(0, needed).forEach(([row, col]) => pick(row, col));
    const opened = isClosed();
    listSolutionCells(0).slice(0, needed).forEach(([row, col]) => pick(row, col));
    const erased = isClosed();
    first.unmount();

    render(<HyakkiYoiPage />);
    fireEvent.click(screen.getByRole('button', { name: FIRST_FRAME }));

    expect([opened, erased, isClosed()]).toEqual([false, false, false]);
  });

  it('盤のすぐ上にも残りを出し、開いたら「見立てが開いた」から見立ての札へ移れる。見立てると消える', () => {
    renderAtFirstPuzzle();
    const waiting = screen.getByText(/^見立てまで/).textContent;
    listSolutionCells(0).slice(0, needed).forEach(([row, col]) => pick(row, col));

    fireEvent.click(screen.getByRole('button', { name: '見立てが開いた' }));
    const focused = document.activeElement;
    const panel = screen.getByRole('group', { name: '見立て' });
    guess('鬼火');

    expect([waiting, focused === panel, screen.queryByRole('button', { name: '見立てが開いた' })]).toEqual([
      `見立てまであと${needed}マス`,
      true,
      null,
    ]);
  });

  it('写し終えると、控えの続きが読める', () => {
    renderAtFirstPuzzle();
    const before = screen.getByRole('note').textContent;

    fillSolution(0);

    expect([before, screen.getByRole('note').textContent]).toEqual(['先を行くもの', '先を行くもの先に立つ青']);
  });
});

describe('HyakkiYoiPage の数字と朱印の決まり', () => {
  const CLUE_GUIDE = /^数字は、続けて塗るマスの数。/;

  it('最初の青鬼の盤にだけ、数字の読み方を出す', () => {
    renderAtFirstPuzzle();
    const first = screen.queryByText(CLUE_GUIDE) !== null;
    fillSolution(0);
    fireEvent.click(screen.getByRole('button', { name: '次の問題へ' }));

    expect([first, screen.queryByText(CLUE_GUIDE)]).toEqual([true, null]);
  });

  it('塗った割合が境目を越えると、朱印の目安が変わる', () => {
    renderAtFirstPuzzle();
    const read = () => screen.getByText(/^いま当てれば/).textContent?.replace(/（.*/, '');
    fillSolution(0, 0.3);
    const start = read();
    fillSolution(0, 0.6);
    const half = read();
    fillSolution(0, 0.9);

    expect([start, half, read()]).toEqual(['いま当てれば金朱', 'いま当てれば朱', 'いま当てれば墨']);
  });
});

describe('HyakkiYoiPage のプレイログ', () => {
  it('見立てるたびに、その時点の塗り進み具合を localStorage に記録する', () => {
    renderAtFirstPuzzle();
    fillSolution(0, 0.6);

    guess('鬼火');
    guess('青鬼');

    expect(readMitateLog().map(({ puzzleId, guessedId, correct, progress }) => ({ puzzleId, guessedId, correct, progress: Math.round(progress * 100) }))).toEqual([
      { puzzleId: 'oni', guessedId: 'onibi', correct: false, progress: 61 },
      { puzzleId: 'oni', guessedId: 'oni', correct: true, progress: 61 },
    ]);
  });

  it('ふだんは、プレイログの表示を出さない', () => {
    renderAtFirstPuzzle();

    expect(screen.queryByLabelText('プレイログ（開発用）')).not.toBeInTheDocument();
  });

  it('?dev=1 のときは、プレイログと中央値を表示する', () => {
    window.history.replaceState({}, '', '/hyakki-yoi?dev=1');
    renderAtFirstPuzzle();
    fillSolution(0, 0.6);

    guess('青鬼');

    expect(screen.getByText('正解時の塗り進み具合の中央値: 61%（正解 1 回）')).toBeInTheDocument();
  });
});

describe('HyakkiYoiPage の開発用の描画ページ', () => {
  it('ふだんは、描画ページを出さない', () => {
    renderAtFirstPuzzle();

    expect(screen.queryByRole('region', { name: '開発用の描画ページ' })).not.toBeInTheDocument();
  });

  it('?dev=1 のときだけ、描画ページを出す', () => {
    window.history.replaceState({}, '', '/hyakki-yoi?dev=1');
    renderAtFirstPuzzle();

    expect(screen.getByRole('region', { name: '開発用の描画ページ' })).toHaveTextContent('判定：不合格');
  });

  it('描画ページのマスは、問題の盤面のマスとは別に数える（問題の盤面を変えない）', () => {
    window.history.replaceState({}, '', '/hyakki-yoi?dev=1');
    renderAtFirstPuzzle();
    const before = document.querySelectorAll('button[data-row][data-mark="filled"]').length;

    fireEvent.click(document.querySelector('button[data-draw-row="1"][data-draw-col="1"]') ?? document.body);

    expect([before, document.querySelectorAll('button[data-row][data-mark="filled"]').length]).toEqual([0, 0]);
  });
});

describe('HyakkiYoiPage の書体', () => {
  it('画面全体に、明朝体の指定をかける', () => {
    renderAtFirstPuzzle();

    expect(screen.getByRole('heading', { level: 1 }).parentElement).toHaveStyle({
      'font-family': "'Shippori Mincho', 'Noto Serif JP', serif",
    });
  });
});

describe('HyakkiYoiPage の進行', () => {
  it('写し終えると、盤（×・罫線・数字）と操作のボタンが消え、写した絵になる', () => {
    renderAtFirstPuzzle();

    fillSolution(0);

    const picture = screen.getByRole('group', { name: '青鬼の絵' });
    expect([
      document.querySelectorAll('button[data-row]').length,
      screen.queryAllByText('×').length,
      screen.queryByRole('group', { name: '見立て' }),
      picture.querySelectorAll('[data-ink="true"]').length,
    ]).toEqual([0, 0, null, listSolutionCells(0).length]);
  });

  it('写し終えた直後は、画面を覆って押しまちがいを防ぎ、少しすると外す', () => {
    jest.useFakeTimers();
    renderAtFirstPuzzle();
    fillSolution(0);
    const covered = screen.queryByTestId('finish-shield') !== null;

    act(() => jest.advanceTimersByTime(1000));
    const uncovered = screen.queryByTestId('finish-shield') === null;
    jest.useRealTimers();

    expect([covered, uncovered]).toEqual([true, true]);
  });

  it('写し終えると、写した絵にフォーカスを移す', () => {
    renderAtFirstPuzzle();

    fillSolution(0);

    expect(screen.getByRole('group', { name: '青鬼の絵' })).toHaveFocus();
  });

  it('写し終えた絵を絵巻から見返すときは、画面を覆わない', () => {
    renderAtFirstPuzzle();
    fillSolution(0);
    fireEvent.click(screen.getByRole('button', { name: '絵巻へ戻る' }));

    fireEvent.click(screen.getByRole('button', { name: '一 青鬼（朱印：墨）' }));

    expect([screen.getByRole('group', { name: '青鬼の絵' }).tagName, screen.queryByTestId('finish-shield')]).toEqual(['DIV', null]);
  });

  it('「次の問題へ」で次の問題の、何も置いていない盤面へ移る', () => {
    renderAtFirstPuzzle();
    fillSolution(0);

    fireEvent.click(screen.getByRole('button', { name: '次の問題へ' }));

    expect(document.querySelectorAll('button[data-row][data-mark="blank"]')).toHaveLength(100);
  });

  it('解く順番のとおりに全部を解くと、最後の問題の名前を表示し、「次の問題へ」は出さない', () => {
    renderAtScroll();
    fireEvent.click(getOpenFrames()[0] ?? document.body);

    SOLVE_ORDER.forEach((id, position) => {
      if (position > 0) fireEvent.click(screen.getByRole('button', { name: '次の問題へ' }));
      // 三体・七体・十体めのあとは、幕間を閉じてから次の問題へ
      if ([3, 7, 10].includes(position)) fireEvent.click(screen.getByRole('button', { name: '次の問題へ' }));
      fillSolution(PUZZLES.findIndex((puzzle) => puzzle.id === id));
    });
    const lastName = PUZZLES.find((puzzle) => puzzle.id === SOLVE_ORDER.at(-1))?.name;

    expect([screen.getByRole('status').textContent, screen.queryByRole('button', { name: '次の問題へ' })]).toEqual([
      `完成 ― ${lastName}朱印：墨`,
      null,
    ]);
  });
});

describe('HyakkiYoiPage のキーボード操作', () => {
  it('矢印キーで十字カーソルを動かし、スペース（ボタンの選択）で塗れる', () => {
    renderAtFirstPuzzle();
    getCell(2, 2).focus();

    fireEvent.keyDown(getCell(2, 2), { key: 'ArrowRight' });
    fireEvent.click(document.activeElement ?? document.body);

    expect([getCell(2, 3).getAttribute('data-cursor'), getCell(2, 3).getAttribute('data-mark')]).toEqual(['true', 'filled']);
  });

  it('選択中の行と列を強調する', () => {
    renderAtFirstPuzzle();

    getCell(4, 6).focus();

    expect(document.querySelectorAll('button[data-lit="true"]')).toHaveLength(19);
  });

  it('塗り終えたと分かる数字を消し込む', () => {
    renderAtFirstPuzzle();

    pick(1, 3);

    expect(screen.getByRole('rowheader', { name: '1行目の数字 1' }).querySelector('s')?.textContent).toBe('1');
  });
});

describe('HyakkiYoiPage の自動×（完成した行・列）', () => {
  const getSetting = () => screen.getByRole('checkbox', { name: '完成した行・列に×を付ける' });

  it('はじめは入で、行が完成すると残りのマスに×が付く', () => {
    renderAtFirstPuzzle();

    pick(1, 3);

    expect([(getSetting() as HTMLInputElement).checked, ...getMarks([[1, 1], [1, 3], [1, 10]])]).toEqual([
      true,
      'crossed',
      'filled',
      'crossed',
    ]);
  });

  it('設定を切ると、×は付かない', () => {
    renderAtFirstPuzzle();
    fireEvent.click(getSetting());

    pick(1, 3);

    expect(getMarks([[1, 1], [1, 3]])).toEqual(['blank', 'filled']);
  });

  it('設定は保存され、開き直しても残る', () => {
    const first = renderAtFirstPuzzle();
    fireEvent.click(getSetting());
    first.unmount();

    render(<HyakkiYoiPage />);
    fireEvent.click(screen.getByRole('button', { name: FIRST_FRAME }));

    expect([readProgress().autoCross, (getSetting() as HTMLInputElement).checked]).toEqual([false, false]);
  });
});

describe('HyakkiYoiPage の結末', () => {
  /** 鬼のほかの11体を解いた状態で保存しておき、鬼の問題を開く */
  const renderBeforeLastPuzzle = () => {
    const solved = PUZZLES.filter((puzzle) => puzzle.id !== 'oni').map((puzzle) => [
      puzzle.id,
      { board: puzzle.solution.map((cells) => cells.map((filled) => (filled ? '#' : '.')).join('')), missCount: 0 },
    ]);
    writeProgress({ introSeen: true, puzzles: Object.fromEntries(solved), autoCross: true, endingSeen: false, talisman: {} });
    const view = render(<HyakkiYoiPage />);
    fireEvent.click(screen.getByRole('button', { name: FIRST_FRAME }));
    return view;
  };
  const getSun = () => screen.queryByRole('button', { name: '巻末の赤い円（結末を読む）' });

  it('12体がそろうまでは、絵巻に赤い円を出さず、「巻末へ」も出さない', () => {
    renderBeforeLastPuzzle();
    const hasEndingButton = screen.queryByRole('button', { name: '巻末へ' }) !== null;
    fireEvent.click(screen.getByRole('button', { name: '絵巻へ戻る' }));

    expect([hasEndingButton, getSun()]).toEqual([false, null]);
  });

  it('最後の1体を写し終えると「巻末へ」が出て、結末の文章を表示する', () => {
    renderBeforeLastPuzzle();
    fillSolution(0);

    fireEvent.click(screen.getByRole('button', { name: '巻末へ' }));

    expect(screen.getByText(ENDING_TEXT)).toBeInTheDocument();
  });

  it('「巻末へ」を押さずに絵巻へ戻っても、先に結末を表示する', () => {
    renderBeforeLastPuzzle();
    fillSolution(0);

    fireEvent.click(screen.getByRole('button', { name: '絵巻へ戻る' }));

    expect(screen.getByText(ENDING_TEXT)).toBeInTheDocument();
  });

  it('結末を閉じると絵巻になり、左端に赤い円がある。見終えたことを保存する', () => {
    renderBeforeLastPuzzle();
    fillSolution(0);
    fireEvent.click(screen.getByRole('button', { name: '巻末へ' }));

    fireEvent.click(screen.getByRole('button', { name: 'とばす' }));

    expect([screen.queryByText(ENDING_TEXT), getSun()?.tagName, readProgress().endingSeen]).toEqual([null, 'BUTTON', true]);
  });

  it('見終えたあとに開き直すと絵巻から始まり、赤い円から結末を読み返せる', () => {
    const first = renderBeforeLastPuzzle();
    fillSolution(0);
    fireEvent.click(screen.getByRole('button', { name: '巻末へ' }));
    fireEvent.click(screen.getByRole('button', { name: 'とばす' }));
    first.unmount();

    render(<HyakkiYoiPage />);
    const startsAtScroll = screen.queryByText(ENDING_TEXT) === null;
    fireEvent.click(getSun() ?? document.body);

    expect([startsAtScroll, screen.getByText(ENDING_TEXT).tagName]).toEqual([true, 'P']);
  });

  it('12体がそろって結末を見ていないまま開き直すと、結末から始まる', () => {
    const first = renderBeforeLastPuzzle();
    fillSolution(0);
    first.unmount();

    render(<HyakkiYoiPage />);

    expect(screen.getByText(ENDING_TEXT)).toBeInTheDocument();
  });

  it('結末で選んだ控えが、絵巻の左端に残る。開き直しても残り、読み返せば選び直せる', () => {
    const press = (name: string) => fireEvent.click(screen.getByRole('button', { name }));
    const chooseNote = (name: string) => ['つづき', 'つづき', name, '絵巻へ戻る'].forEach(press);
    const getLeftmost = () => screen.getByRole('list', { name: '絵巻' }).lastElementChild?.textContent;
    const first = renderBeforeLastPuzzle();
    fillSolution(0);
    press('巻末へ');
    chooseNote('ひとつだけ、描き足した');
    const chosen = getLeftmost();
    first.unmount();

    render(<HyakkiYoiPage />);
    const kept = getLeftmost();
    fireEvent.click(getSun() ?? document.body);
    chooseNote('まだ、見られている');

    expect([chosen, kept, getLeftmost(), readProgress().ownNote]).toEqual([
      'ひとつだけ、描き足した',
      'ひとつだけ、描き足した',
      'まだ、見られている',
      'watched',
    ]);
  });
});

describe('HyakkiYoiPage の幕間', () => {
  const [YOHAKU] = INTERLUDES;
  const press = (name: string) => fireEvent.click(screen.getByRole('button', { name }));
  /** 唐傘（三体め）を写し終えたところ */
  const renderAtThird = () => {
    seedSolvedBefore('karakasa');
    const view = renderAtScroll();
    press('三 控え「足の足りぬもの」を写す');
    fillSolution(PUZZLES.findIndex(({ id }) => id === 'karakasa'));
    return view;
  };

  it('三体めを写して「次の問題へ」を押すと、幕間を1度はさんでから次の問題へ移る', () => {
    renderAtThird();
    press('次の問題へ');
    const shown = [
      screen.getByRole('heading', { level: 2 }).textContent,
      screen.getByText(YOHAKU?.scene.text ?? '').tagName,
      readProgress().seenInterludes,
    ];

    press('次の問題へ');

    expect([shown, screen.getByRole('note').textContent]).toEqual([['余白の手', 'P', ['yohaku']], '人の手を離れた道具']);
  });

  it('見た幕間は絵巻から読み返せて、閉じると絵巻へ戻る', () => {
    renderAtThird();
    press('次の問題へ');
    press('次の問題へ');
    press('絵巻へ戻る');

    press('余白の手');
    const reread = screen.queryByText(YOHAKU?.scene.text ?? '') !== null;
    press('絵巻へ戻る');

    expect([reread, screen.getByRole('list', { name: '絵巻' }).tagName]).toEqual([true, 'OL']);
  });

  it('導入も、絵巻から読み返せる', () => {
    seedSolvedBefore('oni');
    renderAtScroll();

    press('はじまり');

    expect(screen.getByText(INTRO_TEXT)).toBeInTheDocument();
  });

  it('護符の紋を写しても、幕間は増えず、彩色の絵も控えも出ない', () => {
    seedSolvedBefore('biwa');
    renderAtScroll();
    press('今日の護符の紋');
    createTalismanPuzzle(toDateKey(new Date())).solution.forEach((cells, row) =>
      cells.forEach((filled, col) => {
        if (filled) pick(row + 1, col + 1);
      }),
    );

    expect([
      screen.getByRole('img', { name: '写した紋' }).tagName,
      screen.queryByRole('note'),
      document.querySelector('img'),
      screen.queryByRole('button', { name: '次の問題へ' }),
    ]).toEqual(['DIV', null, null, null]);
  });
});

describe('HyakkiYoiPage の、前の保存データからの続き', () => {
  const toBoard = (id: string): ReadonlyArray<string> =>
    (PUZZLES.find((puzzle) => puzzle.id === id)?.solution ?? []).map((cells) => cells.map((filled) => (filled ? '#' : '.')).join(''));
  /** この版より前の形（見立てが開いたか・幕間・控えの項目が無い）で保存しておく */
  const seedOld = (progress: object) =>
    localStorage.setItem('hyakki-yoi:v1', JSON.stringify({ progress: { introSeen: true, autoCross: true, endingSeen: false, talisman: {}, ...progress } }));

  it('0マスで当ててあった途中の盤は、当てたまま続きから写せて、金朱になる', () => {
    seedOld({ puzzles: { oni: { board: Array(10).fill('..........'), missCount: 0, hitProgress: 0 } } });
    render(<HyakkiYoiPage />);
    fireEvent.click(screen.getByRole('button', { name: FIRST_FRAME }));

    fillSolution(0);

    expect(screen.getByRole('status')).toHaveTextContent('完成 ― 青鬼朱印：金朱');
  });

  it('5体まで写してある保存では、朱印がそのまま残り、余白の手を自動では出さず、絵巻から読める', () => {
    const solved = SOLVE_ORDER.slice(0, 5).map((id) => [id, { board: toBoard(id), missCount: 0, hitProgress: 0.1 }]);
    seedOld({ puzzles: Object.fromEntries(solved) });
    render(<HyakkiYoiPage />);
    const seals = screen.getAllByRole('button', { name: /（朱印：金朱）/ }).length;
    fireEvent.click(screen.getByRole('button', { name: '一 青鬼（朱印：金朱）' }));

    fireEvent.click(screen.getByRole('button', { name: '次の問題へ' }));

    const wentToPuzzle = document.querySelectorAll('button[data-row]').length;
    fireEvent.click(screen.getByRole('button', { name: '絵巻へ戻る' }));
    expect([seals, wentToPuzzle, screen.getByRole('button', { name: '余白の手（未読）' }).tagName]).toEqual([5, 100, 'BUTTON']);
  });

  it('12体を写して結末も見た保存では、絵巻から始まり、幕間3つと結末を読める', () => {
    seedOld({ endingSeen: true, puzzles: Object.fromEntries(PUZZLES.map(({ id }) => [id, { board: toBoard(id), missCount: 1 }])) });
    render(<HyakkiYoiPage />);

    expect([
      screen.getAllByRole('button', { name: /（朱印：墨）/ }).length,
      screen.getAllByRole('button', { name: /（未読）/ }).length,
      screen.getByRole('button', { name: '巻末の赤い円（結末を読む）' }).tagName,
    ]).toEqual([12, 3, 'BUTTON']);
  });
});

describe('HyakkiYoiPage のもう一度写す', () => {
  const press = (name: string) => fireEvent.click(screen.getByRole('button', { name }));
  /** 青鬼を、一度外して（墨で）写し終える */
  const renderFinishedWithSumi = () => {
    const view = renderAtFirstPuzzle();
    fillSolution(0, 0.3);
    guess('鬼火');
    fillSolution(0);
    return view;
  };

  it('白紙の盤から写し直せて、良くなった朱印が残る', () => {
    renderFinishedWithSumi();
    press('もう一度写す');
    const blank = document.querySelectorAll('button[data-row][data-mark="blank"]').length;
    const cards = ['鬼火', '青鬼', '一つ目小僧'].map((name) => getCard(name).getAttribute('data-outcome'));

    fillSolution(0, 0.3);
    guess('青鬼');
    fillSolution(0);

    expect([blank, cards, screen.getByRole('status').textContent]).toEqual([100, [null, null, null], '完成 ― 青鬼朱印：金朱']);
  });

  it('途中で開き直しても、写した絵と朱印が残り、次の枠は開いたままで、続きから写し直せる', () => {
    const first = renderFinishedWithSumi();
    press('もう一度写す');
    pick(1, 3);
    first.unmount();

    render(<HyakkiYoiPage />);
    const next = screen.getByRole('button', { name: '二 控え「火をまとうもの」を写す' }).hasAttribute('disabled');
    press('一 青鬼（朱印：墨）');
    press('写し直しを続ける');

    expect([next, getMarks([[1, 3]])]).toEqual([false, ['filled']]);
  });
});

describe('HyakkiYoiPage の、絵を描き直したときの続き', () => {
  it('写しかけだった盤は白紙に戻り、そのことを盤の上で伝える。印を置くと消える', () => {
    seedSolvedBefore('okuriokami');
    const saved = readProgress();
    const board = ['#..............', ...Array<string>(14).fill('...............')];
    writeProgress({ ...saved, introSeen: true, puzzles: { ...saved.puzzles, okuriokami: { board, missCount: 0 } } });
    render(<HyakkiYoiPage />);
    fireEvent.click(screen.getByRole('button', { name: '十 控え「暗がりで光るもの」を写す' }));
    const told = screen.queryByText(RENEWED_TEXT) !== null;

    pick(2, 4);

    expect([told, screen.queryByText(RENEWED_TEXT)]).toEqual([true, null]);
  });
});

describe('HyakkiYoiPage の護符の紋（日替わり）', () => {
  /** 日付を固定する（タイマーは止めない） */
  const TODAY = new Date(2026, 11, 25, 12);
  const TOMORROW = new Date(2026, 11, 26, 12);
  const talismanOf = (date: Date) => createTalismanPuzzle(toDateKey(date));
  const getTalismanButton = () => screen.getByRole('button', { name: /^今日の護符の紋/ });

  /** 導入を見終えた状態で開き、護符の紋を開く */
  const renderTalisman = (date: Date = TODAY) => {
    jest.useFakeTimers({ now: date, doNotFake: ['setTimeout', 'setInterval', 'queueMicrotask', 'nextTick'] });
    writeProgress({ introSeen: true, puzzles: {}, autoCross: true, endingSeen: false, talisman: {} });
    const view = render(<HyakkiYoiPage />);
    fireEvent.click(getTalismanButton());
    return view;
  };
  /** 紋の答えのとおりに塗る */
  const fillTalisman = (date: Date = TODAY) =>
    talismanOf(date).solution.forEach((cells, row) =>
      cells.forEach((filled, col) => {
        if (filled) fireEvent.click(getCell(row + 1, col + 1));
      }),
    );

  afterEach(() => {
    jest.useRealTimers();
  });

  it('絵巻の画面に「今日の護符の紋」がある', () => {
    jest.useFakeTimers({ now: TODAY, doNotFake: ['setTimeout', 'setInterval', 'queueMicrotask', 'nextTick'] });
    writeProgress({ introSeen: true, puzzles: {}, autoCross: true, endingSeen: false, talisman: {} });
    render(<HyakkiYoiPage />);

    expect(getTalismanButton()).toHaveTextContent('今日の護符の紋');
  });

  it('開くと、その日の紋の 10×10 の盤面が出る。見立てと控えは出ない', () => {
    renderTalisman();

    expect([
      document.querySelectorAll('button[data-row]').length,
      screen.getByRole('heading', { level: 2, name: '今日の護符の紋' }).tagName,
      screen.queryByRole('note'),
      screen.queryByRole('group', { name: '見立て' }),
    ]).toEqual([100, 'H2', null, null]);
  });

  it('数字は、その日の紋のものである', () => {
    renderTalisman();
    const clue = talismanOf(TODAY).clues.rows[0]?.join(' ') ?? '';

    expect(screen.getByRole('rowheader', { name: `1行目の数字 ${clue}` })).toBeInTheDocument();
  });

  it('写し終えると一言が出て、名前・朱印・「次の問題へ」は出ない', () => {
    renderTalisman();

    fillTalisman();

    expect([
      screen.getByRole('status').textContent,
      screen.queryByText(/朱印：/),
      screen.queryByRole('button', { name: '次の問題へ' }),
    ]).toEqual([TALISMAN_DONE_TEXT, null, null]);
  });

  it('写し終えて絵巻へ戻ると、ボタンに「写した」と出る。12問の進みは変わらない', () => {
    renderTalisman();
    fillTalisman();

    fireEvent.click(screen.getByRole('button', { name: '絵巻へ戻る' }));

    expect([getTalismanButton().textContent, getOpenFrames().length]).toEqual(['今日の護符の紋（写した）', 1]);
  });

  it('途中の盤面を保存し、同じ日に開き直すと続きから始まる', () => {
    const first = renderTalisman();
    fireEvent.click(getCell(1, 1));
    fireEvent.click(getCell(10, 10));
    const before = getCell(10, 10).getAttribute('aria-label');
    first.unmount();

    render(<HyakkiYoiPage />);
    fireEvent.click(getTalismanButton());

    expect([getCell(10, 10).getAttribute('aria-label'), Object.keys(readProgress().talisman)]).toEqual([
      before,
      ['talisman-2026-12-25'],
    ]);
  });

  it('日が変わると、別の紋が最初の状態で出る', () => {
    const first = renderTalisman();
    fillTalisman();
    first.unmount();

    jest.setSystemTime(TOMORROW);
    render(<HyakkiYoiPage />);
    const label = getTalismanButton().textContent;
    fireEvent.click(getTalismanButton());

    expect([label, screen.getByRole('status').textContent, Object.keys(readProgress().talisman)]).toEqual([
      '今日の護符の紋',
      '',
      ['talisman-2026-12-26'],
    ]);
  });
});

describe('HyakkiYoiPage の解く順番', () => {
  const toBoard = (id: string): ReadonlyArray<string> =>
    (PUZZLES.find((puzzle) => puzzle.id === id)?.solution ?? []).map((cells) => cells.map((filled) => (filled ? '#' : '.')).join(''));

  it('はじめに写せるのは、鬼（一枠目）だけである', () => {
    renderAtScroll();

    expect(getOpenFrames().map((frame) => frame.getAttribute('aria-label'))).toEqual([FIRST_FRAME]);
  });

  it('10×10 の7体を写し終えると、15×15 のろくろ首が開く', () => {
    seedSolvedBefore('rokurokubi');
    renderAtScroll();

    expect(getOpenFrames().map((frame) => frame.getAttribute('aria-label'))).toEqual(['七 控え「高みからのぞく顔」を写す']);
  });

  it('最後の鵺を写し終えると「巻末へ」が出て、「次の問題へ」は出ない', () => {
    seedSolvedBefore('nue');
    renderAtScroll();
    fireEvent.click(screen.getByRole('button', { name: '十二 控え「姿より先に知れるもの」を写す' }));

    fillSolution(PUZZLES.findIndex((puzzle) => puzzle.id === 'nue'));

    expect([screen.getByRole('button', { name: '巻末へ' }).tagName, screen.queryByRole('button', { name: '次の問題へ' })]).toEqual([
      'BUTTON',
      null,
    ]);
  });

  it('前の順番で進めた保存（ろくろ首は写し終え、片輪車は途中）から続けても、どちらにも入れて、鬼から写せる', () => {
    const katawaguruma = toBoard('katawaguruma').map((row, index) => (index === 1 ? row : '.'.repeat(row.length)));
    writeProgress({
      introSeen: true,
      puzzles: {
        rokurokubi: { board: toBoard('rokurokubi'), missCount: 0 },
        katawaguruma: { board: katawaguruma, missCount: 0 },
      },
      autoCross: true,
      endingSeen: false,
      talisman: {},
    });
    render(<HyakkiYoiPage />);
    const open = getOpenFrames().map((frame) => frame.getAttribute('aria-label'));

    // 写し終えたろくろ首の枠から、写した絵に入れる
    fireEvent.click(screen.getByRole('button', { name: /^七 ろくろ首/ }));
    const solvedCells = document.querySelectorAll('[data-ink="true"]').length;
    fireEvent.click(screen.getByRole('button', { name: '絵巻へ戻る' }));

    // 途中の片輪車は、盤面が残っている
    fireEvent.click(screen.getByRole('button', { name: '五 控え「夜道に長く引くもの」を写す' }));
    const keptCells = document.querySelectorAll('button[data-row][data-mark="filled"]').length;

    expect([open, solvedCells > 0, keptCells]).toEqual([
      // ろくろ首の次の送り狼も開いている
      [FIRST_FRAME, '五 控え「夜道に長く引くもの」を写す', '十 控え「暗がりで光るもの」を写す'],
      true,
      katawaguruma.join('').split('#').length - 1,
    ]);
  });
});

describe('HyakkiYoiPage の、写している途中の控えの続き', () => {
  const readNote = () => screen.getByRole('note').textContent;

  it('塗りが半分までは1字も出ず、超えてから行か列がそろうと1字現れて、そのことを一言で伝える', () => {
    renderAtFirstPuzzle();
    fillSolution(0, 0.5);
    const half = [readNote(), screen.queryByText(RIDDLE_OPENED_TEXT)];

    fillSolution(0, 0.65);

    expect([half, readNote(), screen.queryByText(RIDDLE_OPENED_TEXT) !== null]).toEqual([['先を行くもの', null], '先を行くものに', true]);
  });

  it('消しても、開き直しても、読めた字は残る。最後の1字は、写し終えるまで残る', () => {
    const first = renderAtFirstPuzzle();
    const cells = listSolutionCells(0);
    cells.slice(0, -1).forEach(([row, col]) => pick(row, col));
    const almost = screen.getByRole('note').getAttribute('aria-label');
    cells.slice(10, -1).forEach(([row, col]) => pick(row, col));
    first.unmount();

    render(<HyakkiYoiPage />);
    fireEvent.click(screen.getByRole('button', { name: FIRST_FRAME }));

    expect([almost, screen.getByRole('note').getAttribute('aria-label')]).toEqual(
      Array(2).fill('控え「先を行くもの」「先に立つ○」（○は虫に喰われている）'),
    );
  });

  it('写し直しでは、はじめからすべて読める', () => {
    renderAtFirstPuzzle();
    fillSolution(0);

    fireEvent.click(screen.getByRole('button', { name: 'もう一度写す' }));

    expect(screen.getByRole('note')).toHaveAccessibleName('控え「先を行くもの」「先に立つ青」');
  });
});

describe('HyakkiYoiPage の写した護符の紋', () => {
  const press = (name: string | RegExp) => fireEvent.click(screen.getByRole('button', { name }));
  const today = createTalismanPuzzle(toDateKey(new Date()));

  it('写し終えると、その日の紋の形の印が並び、絵巻の下にも残る。開き直しても残る', () => {
    writeProgress({ introSeen: true, puzzles: {}, autoCross: true, endingSeen: false, talisman: {}, crestDates: ['2026-12-25'] });
    const first = render(<HyakkiYoiPage />);
    const listCrests = () => within(screen.getByRole('region', { name: '写した護符の紋' })).getAllByRole('img');
    const before = listCrests().length;
    press(/^今日の護符の紋/);
    today.solution.forEach((cells, row) => cells.forEach((filled, col) => filled && pick(row + 1, col + 1)));
    const finished = listCrests().length;
    const squares = listCrests()[0]?.querySelector('path')?.getAttribute('d')?.split('M').length ?? 0;
    press('絵巻へ戻る');
    const atScroll = listCrests().length;
    first.unmount();

    render(<HyakkiYoiPage />);

    expect([before, finished, atScroll, listCrests().length, squares - 1]).toEqual([1, 2, 2, 2, today.solution.flat().filter(Boolean).length]);
  });

  it('まだ1つも写していなければ、何も並べない', () => {
    renderAtScroll();

    expect(screen.queryByRole('region', { name: '写した護符の紋' })).toBeNull();
  });
});

describe('HyakkiYoiPage の手がかり', () => {
  const askHint = () => fireEvent.click(screen.getByRole('button', { name: '手がかり' }));
  const findLine = () => document.querySelector('[data-hint-line]')?.getAttribute('data-hint-line');
  const findCell = () => document.querySelector('[data-hint-cell]')?.getAttribute('data-hint-cell');

  it('1回目は線だけを、2回目はマスも示す。盤には書かず、印を置くと消える', () => {
    renderAtFirstPuzzle();
    askHint();
    const first = [findLine(), findCell()];
    expect(screen.getByText(/^次に進むのは/)).toHaveAttribute('aria-live', 'polite');
    expect(screen.getAllByRole(first[0] === 'row' ? 'rowheader' : 'columnheader', { name: /（手がかり）$/ })).toHaveLength(1);

    askHint();
    const [row = 0, col = 0] = (findCell() ?? '').split('-').map(Number);
    expect([first[1], PUZZLES[0]?.solution[row - 1]?.[col - 1]]).toEqual([undefined, true]);
    expect(screen.getByText(`${row}行${col}列は、塗るマス。`)).toBeInTheDocument();
    expect(document.querySelectorAll('button[data-row]:not([data-mark="blank"])')).toHaveLength(0);

    pick(row, col);
    expect([findLine(), findCell(), screen.queryByText(/塗るマス。$/)]).toEqual([undefined, undefined, null]);
  });

  it('写しちがいがあるときは、あることだけを伝え、盤には何も示さない。朱印の目安も変わらない', () => {
    renderAtFirstPuzzle();
    fillSolution(0, 0.3);
    pick(1, 1);
    const forecast = screen.getByText(/^いま当てれば/).textContent;
    askHint();
    askHint();

    expect(screen.getByText(/^写しちがいがある。/)).toBeInTheDocument();
    expect([findLine(), findCell(), screen.getByText(/^いま当てれば/).textContent]).toEqual([undefined, undefined, forecast]);
  });

  it('護符の紋でも使える', () => {
    renderAtScroll();
    fireEvent.click(screen.getByRole('button', { name: '今日の護符の紋' }));
    askHint();

    expect(screen.getByText(/^次に進むのは/)).toBeInTheDocument();
  });
});

describe('HyakkiYoiPage の音と、音を足す前の保存', () => {
  const getToggle = () => screen.getByRole('button', { name: '音' });

  it('はじめは入で、切り替えると保存され、開き直しても残る', () => {
    const { unmount } = render(<HyakkiYoiPage />);
    expect(getToggle()).toHaveAttribute('aria-pressed', 'true');
    fireEvent.click(getToggle());
    unmount();
    render(<HyakkiYoiPage />);

    expect([getToggle().getAttribute('aria-pressed'), getToggle().textContent]).toEqual(['false', '音：切']);
  });

  it('前の版の保存から続けると、写した7体・朱印・途中の盤・設定がそのままで、音を切り替えても進行は変わらない', () => {
    localStorage.setItem('hyakki-yoi:v1', BEFORE_SOUND_SAVE);
    const before = readProgress();
    render(<HyakkiYoiPage />);
    expect(screen.getAllByRole('button', { name: /（朱印：金朱）$/ })).toHaveLength(7);
    fireEvent.click(getToggle());
    expect(readProgress().puzzles).toEqual(before.puzzles);

    fireEvent.click(screen.getByRole('button', { name: '七 控え「高みからのぞく顔」を写す' }));
    expect(getMarks([[1, 1], [1, 2], [1, 10], [13, 2]])).toEqual(['blank', 'crossed', 'filled', 'filled']);
    expect(screen.getByRole('checkbox', { name: '完成した行・列に×を付ける' })).not.toBeChecked();
    fireEvent.click(screen.getByRole('button', { name: '手がかり' }));
    expect(screen.getByText(/^次に進むのは/)).toBeInTheDocument();
  });
});
