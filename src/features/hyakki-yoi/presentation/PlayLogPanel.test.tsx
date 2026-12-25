import React from 'react';
import { render, screen } from '@testing-library/react';
import type { MitateLogEntry } from '../infrastructure/play-log-storage';
import PlayLogPanel from './PlayLogPanel';

const entry = (puzzleId: string, guessedId: string, progress: number): MitateLogEntry => ({
  puzzleId,
  guessedId,
  correct: puzzleId === guessedId,
  progress,
  at: '2026-12-25T09:00:00.000Z',
});

const ENTRIES = [entry('oni', 'nue', 0.2), entry('oni', 'oni', 0.42), entry('onibi', 'onibi', 0.6), entry('karakasa', 'karakasa', 0.9)];

describe('PlayLogPanel（開発用のプレイログ表示）', () => {
  it('見立てに正解した時点の塗り進み具合の中央値と、正解の回数を表示する', () => {
    render(<PlayLogPanel entries={ENTRIES} />);

    expect(screen.getByText('正解時の塗り進み具合の中央値: 60%（正解 3 回）')).toBeInTheDocument();
  });

  it('正解の記録が無いときは、中央値を「―」と表示する', () => {
    render(<PlayLogPanel entries={[entry('oni', 'nue', 0.2)]} />);

    expect(screen.getByText('正解時の塗り進み具合の中央値: ―（正解 0 回）')).toBeInTheDocument();
  });

  it('見立ての記録を、問題・選んだ名前・当否・塗り進み具合の1行ずつで表示する', () => {
    render(<PlayLogPanel entries={ENTRIES} />);

    expect(screen.getAllByRole('listitem').map((item) => item.textContent)).toEqual([
      '青鬼 ← 鵺: 外れ 20%',
      '青鬼 ← 青鬼: 当たり 42%',
      '鬼火 ← 鬼火: 当たり 60%',
      '唐傘 ← 唐傘: 当たり 90%',
    ]);
  });
});
