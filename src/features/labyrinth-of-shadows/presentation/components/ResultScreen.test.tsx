import React from 'react';
import { render, screen, act, within, fireEvent } from '@testing-library/react';
import { ResultScreen } from './ResultScreen';
import { calculateScoreBreakdown } from '../../domain/services/scoring';

/** 物語の文が出そろい、結果が出るまで進める */
const showResult = (ui: React.ReactElement) => {
  render(ui);
  for (let i = 0; i < 8; i++) act(() => jest.advanceTimersByTime(6000));
  return within(screen.getByLabelText('スコアの内訳'));
};

describe('ResultScreen の操作', () => {
  test('物語の1行目で「スキップ」を押すと、文だけを飛ばして結果を出す', () => {
    const onDone = jest.fn();
    render(<ResultScreen type="gameover" onDone={onDone} score={100} stats={{ spotted: 1, hits: 3, stonesUsed: 0, evaded: 1, toolsUsed: 2 }} />);
    fireEvent.click(screen.getByText('スキップ'));

    expect(onDone).not.toHaveBeenCalled();
    expect(screen.getByLabelText('スコアの内訳')).toBeInTheDocument();
    expect(screen.queryByText('スキップ')).not.toBeInTheDocument();
    fireEvent.click(screen.getByText(/タイトルへ/));
    expect(onDone).toHaveBeenCalledTimes(1);
  });

  test('導入の物語で「スキップ」を押すと、すぐにゲームへ進む', () => {
    const onDone = jest.fn();
    render(<ResultScreen type="intro" onDone={onDone} />);
    fireEvent.click(screen.getByText('スキップ'));
    expect(onDone).toHaveBeenCalledTimes(1);
  });

  test('共有する文に、画面の題名と同じゲーム名が入る', () => {
    const open = jest.spyOn(window, 'open').mockReturnValue(null);
    render(<ResultScreen type="victory" onDone={jest.fn()} score={100} time={40} />);
    fireEvent.click(screen.getByText('スキップ'));
    fireEvent.click(screen.getByRole('button', { name: /共有|シェア|ポスト/ }));
    const { searchParams } = new URL(String(open.mock.calls[0][0]));
    expect(searchParams.get('text')).toContain('Labyrinth of Shadowsをクリア！');
    open.mockRestore();
  });
});

describe('ResultScreen の内訳', () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  test('脱出すると、項目ごとの加点・回数・倍率が読める', () => {
    const stats = { spotted: 2, hits: 0, stonesUsed: 3, evaded: 1, toolsUsed: 2 };
    const breakdown = calculateScoreBreakdown({
      exploreScore: 1000, remainingTime: 60000, lives: 2, stats, multiplier: 1.5,
    });
    const details = showResult(
      <ResultScreen type="victory" onDone={jest.fn()} score={breakdown.total} time={40} stats={stats} breakdown={breakdown} />
    );
    const rows = details.getAllByRole('term').map(dt => `${dt.textContent} ${dt.nextElementSibling?.textContent}`);

    expect(rows).toEqual([
      '鍵など +1,000', '脱出 +500', '残り時間 +600', '残りライフ +200',
      '無傷 +300', '発見 2回 +300', '難易度の倍率 ×1.5', 'やり過ごした影 1回', '使った小石 3個',
    ]);
  });

  test('脱出できなかったときは、加点を出さず回数だけを出す', () => {
    const details = showResult(
      <ResultScreen type="gameover" onDone={jest.fn()} score={100} stats={{ spotted: 1, hits: 5, stonesUsed: 0, evaded: 1, toolsUsed: 2 }} />
    );
    expect(details.getAllByRole('definition').map(dd => dd.textContent)).toEqual(['1回', '5回', '1回', '0個']);
  });
});

describe('脱出したときの結末', () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());
  const advance = (lines: number) => {
    for (let i = 0; i < lines; i++) act(() => jest.advanceTimersByTime(2800));
  };

  test('文の後に章の題字と「つづく」を見せてから、結果を出す', () => {
    const onChapterCard = jest.fn();
    render(<ResultScreen type="victory" onDone={jest.fn()} score={1} onChapterCard={onChapterCard} />);
    advance(5);
    expect(screen.getByRole('heading', { name: /第一章.*石牢.*了/ })).toBeInTheDocument();
    expect(screen.getByText(/つづく/)).toBeInTheDocument();
    expect(onChapterCard).toHaveBeenCalledTimes(1);
    expect(screen.queryByText('スコア')).not.toBeInTheDocument();

    act(() => jest.advanceTimersByTime(6000));
    expect(screen.getByText('スコア')).toBeInTheDocument();
  });

  test.each([[5, 0], [6, 1]])('手記が%i枚のとき、手記の正体に触れる文は%i回出る', (notesFound, count) => {
    render(<ResultScreen type="victory" onDone={jest.fn()} notesFound={notesFound} />);
    advance(5);
    expect(screen.queryAllByText(/わたしの字だ/)).toHaveLength(count);
  });
});

describe('次に試すこと', () => {
  const stats = { spotted: 1, hits: 3, stonesUsed: 0, evaded: 1, toolsUsed: 2 };

  test.each([['inspected', '赤くまたたく光'], ['seenHiding', '視線を切って'], ['escape', '逃走まで残して']] as const)(
    '捕まった理由（%s）に合う一言が出る', (hitCause, text) => {
      render(<ResultScreen type="gameover" onDone={jest.fn()} stats={stats} hitCause={hitCause} />);
      fireEvent.click(screen.getByText('スキップ'));
      expect(screen.getByText(text, { exact: false })).toBeInTheDocument();
    }
  );

  test('脱出したときは出さない', () => {
    render(<ResultScreen type="victory" onDone={jest.fn()} stats={stats} hitCause="escape" />);
    fireEvent.click(screen.getByText('スキップ'));
    expect(screen.queryByText(/逃走まで残して/)).not.toBeInTheDocument();
  });
});
