/**
 * 開発用の描画ページ（?dev=1 のときだけ出す。本番の導線には出さない）。
 * ドット絵を描いている最中に、品質ゲート 1〜5 の合否と難易度（掃引回数）を更新する。
 * 描いた絵は保存しない。下の欄の文字列を domain/puzzles.ts に貼って使う。
 */
import React, { useMemo, useState } from 'react';
import styled from 'styled-components';
import { computeClues } from '../domain/clues';
import { suggestFixes } from '../domain/fix-suggestions';
import type { FixSuggestion } from '../domain/fix-suggestions';
import type { Grid } from '../domain/grid';
import { computeFillRatio, inspectQuality } from '../domain/puzzle-quality';
import type { QualityIssue } from '../domain/puzzle-quality';
import { PUZZLES } from '../domain/puzzles';
import { solvePuzzle } from '../domain/solver';
import { COLORS, CONTROL_SIZE_PX } from './theme';

/** 白紙の大きさ。収録する問題と同じ、10×10 と 15×15 */
const BLANK_SIZES = [10, 15];
const DRAW_CELL_SIZE_PX = 24;

/** 品質ゲートの見出し。並びは design.md の番号順 */
const GATE_LABELS: ReadonlyArray<readonly [QualityIssue, string]> = [
  ['line-solvable', '1. 推論だけで解ける（解が一意）'],
  ['fill-ratio', '2. 塗りの比率が 30〜70%'],
  ['empty-lines', '3. 空の行・列が上限以下'],
  ['first-sweep', '4. 最初の掃引で1マス以上が確定する'],
  ['checkerboards', '5. 2×2 の市松模様が2か所以下'],
  ['isolated-cells', '5. 孤立した1マスが上限以下'],
];

const createBlank = (size: number): Grid => Array.from({ length: size }, () => Array.from({ length: size }, () => false));

const toRows = (grid: Grid): ReadonlyArray<string> => grid.map((cells) => cells.map((filled) => (filled ? '#' : '.')).join(''));

/** domain/puzzles.ts に貼る形（1行ずつの文字列） */
const toSource = (grid: Grid): string =>
  toRows(grid)
    .map((row) => `'${row}',`)
    .join('\n');

const describeSuggestion = ({ cells, distance }: FixSuggestion): string =>
  `${cells.map(({ row, col }) => `${row + 1}行${col + 1}列`).join(' と ')} を反転（輪郭から ${distance}）`;

const Panel = styled.section`
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
  width: 100%;
  max-width: 420px;
  padding: 8px 12px;
  border: 1px dashed ${COLORS.kinari};
  font-size: 0.8125rem;

  h2 {
    margin: 0;
    font-size: 0.875rem;
  }

  p,
  ul {
    margin: 0;
  }

  ul {
    padding: 0;
    list-style: none;
    text-align: left;
  }

  select,
  textarea {
    font-size: 0.8125rem;
  }

  textarea {
    width: 100%;
    font-family: monospace;
  }
`;

const Canvas = styled.div<{ readonly $columns: number }>`
  display: grid;
  grid-template-columns: repeat(${({ $columns }) => $columns}, ${DRAW_CELL_SIZE_PX}px);
  max-width: 100%;
  overflow-x: auto;
`;

const DrawCell = styled.button`
  width: ${DRAW_CELL_SIZE_PX}px;
  height: ${DRAW_CELL_SIZE_PX}px;
  padding: 0;
  border: 1px solid ${COLORS.sumi};
  border-radius: 0;
  background: ${COLORS.kinari};
  cursor: pointer;

  &[aria-pressed='true'] {
    background: ${COLORS.kuro};
  }

  &:focus-visible {
    outline: 2px solid ${COLORS.shu};
    outline-offset: -2px;
  }
`;

const PanelButton = styled.button`
  min-height: ${CONTROL_SIZE_PX}px;
  padding: 0 12px;
  border: 1px solid ${COLORS.kinari};
  border-radius: 4px;
  background: transparent;
  color: ${COLORS.kinari};
  font-size: 0.8125rem;
  cursor: pointer;
`;

const DrawingPanel: React.FC = () => {
  const [grid, setGrid] = useState<Grid>(() => createBlank(BLANK_SIZES[0] ?? 10));
  // 直し方の候補。絵を変えたら消す（探したときの絵のものなので）
  const [suggestions, setSuggestions] = useState<ReadonlyArray<FixSuggestion> | undefined>(undefined);

  const issues = useMemo(() => inspectQuality(grid), [grid]);
  const sweeps = useMemo(() => solvePuzzle(computeClues(grid)).sweeps, [grid]);
  const columns = grid[0]?.length ?? 0;

  const replaceGrid = (next: Grid) => {
    setGrid(next);
    setSuggestions(undefined);
  };

  const flipCells = (targets: ReadonlyArray<{ readonly row: number; readonly col: number }>) =>
    replaceGrid(
      grid.map((cells, row) =>
        cells.map((filled, col) => (targets.some((target) => target.row === row && target.col === col) ? !filled : filled)),
      ),
    );

  /** もとにする絵を選ぶ。値は「blank-大きさ」か、問題の id */
  const load = (value: string) => {
    const size = BLANK_SIZES.find((candidate) => value === `blank-${candidate}`);
    const puzzle = PUZZLES.find(({ id }) => id === value);
    if (size !== undefined) replaceGrid(createBlank(size));
    if (puzzle !== undefined) replaceGrid(puzzle.solution);
  };

  return (
    <Panel aria-label="開発用の描画ページ">
      <h2>開発用：ドット絵を描く</h2>
      <label>
        もとにする絵{' '}
        <select defaultValue={`blank-${BLANK_SIZES[0]}`} onChange={(event) => load(event.target.value)}>
          {BLANK_SIZES.map((size) => (
            <option key={size} value={`blank-${size}`}>
              白紙 {size}×{size}
            </option>
          ))}
          {PUZZLES.map(({ id, name }) => (
            <option key={id} value={id}>
              {name}
            </option>
          ))}
        </select>
      </label>
      <Canvas $columns={columns}>
        {grid.map((cells, row) =>
          cells.map((filled, col) => (
            <DrawCell
              key={`${row}-${col}`}
              type="button"
              aria-pressed={filled}
              aria-label={`描画 ${row + 1}行${col + 1}列`}
              data-draw-row={row + 1}
              data-draw-col={col + 1}
              onClick={() => flipCells([{ row, col }])}
            />
          )),
        )}
      </Canvas>
      <p role="status" aria-label="描いた絵の判定">
        判定：{issues.length === 0 ? '合格' : '不合格'}／難易度（掃引回数）：{sweeps}／塗りの比率：
        {Math.round(computeFillRatio(grid) * 100)}%
      </p>
      <ul aria-label="品質ゲート">
        {GATE_LABELS.map(([issue, label]) => (
          <li key={issue}>
            {issues.includes(issue) ? '×' : '○'} {label}
          </li>
        ))}
      </ul>
      <PanelButton type="button" onClick={() => setSuggestions(suggestFixes(grid))}>
        直し方を探す
      </PanelButton>
      {suggestions !== undefined && (
        <ul aria-label="直し方の候補">
          {suggestions.length === 0 && <li>候補はありません（推論だけで解けるか、2マスの反転では直りません）</li>}
          {suggestions.map((suggestion) => (
            <li key={describeSuggestion(suggestion)}>
              <PanelButton type="button" onClick={() => flipCells(suggestion.cells)}>
                {describeSuggestion(suggestion)}
              </PanelButton>
            </li>
          ))}
        </ul>
      )}
      <label>
        puzzles.ts に貼る形
        <textarea readOnly rows={Math.min(grid.length, 6)} value={toSource(grid)} />
      </label>
    </Panel>
  );
};

export default DrawingPanel;
