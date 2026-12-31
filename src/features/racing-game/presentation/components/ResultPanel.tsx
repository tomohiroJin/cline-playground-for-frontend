// リザルト画面 コンポーネント

import React from 'react';
import { ShareButton } from '../../../../shared/components/ShareButton';
import {
  ActionButton, Button, Overlay, ResultActions, ResultCard, ResultRow, ResultTable, ResultTitle,
} from '../RacingGamePage.styles';
import { formatTime } from '../../domain/shared/math-utils';
import type { RaceResults, RacerHighlights, RacerResult } from '../free-race/race-session';
import { HIGHLIGHT_LABELS } from '../highlight-display';

export interface ResultPanelProps {
  readonly results: RaceResults;
  /** 人が運転した車ごとのハイライト */
  readonly highlights: readonly RacerHighlights[];
  readonly bestTime: React.ReactNode;
  /** 同じ設定ですぐに走り直す */
  readonly onRetry: () => void;
  readonly onOpenSettings: () => void;
}

/** 走り終えていない車のタイムは見積もりなので「約」を付ける */
const formatRacerTime = ({ isFinished, timeMs }: RacerResult): string =>
  `${isFinished ? '' : '約 '}${formatTime(timeMs)}`;

/** 2台の差。小さな差も分かるよう 0.01 秒まで出す */
const formatGap = (gapMs: number): string => `${(gapMs / 1000).toFixed(2)}秒`;

/** 相手が CPU なら、人から見た勝ち負けで伝える */
const createHeadline = ({ racers, winnerIndex, gapMs }: RaceResults): string => {
  if (gapMs === null) return 'FINISH!';
  if (!racers.some(r => r.isCpu)) return `${racers[winnerIndex].name} の勝ち!`;
  return racers[winnerIndex].isCpu ? 'CPU の勝ち' : 'あなたの勝ち!';
};

const createShareText = ({ racers, winnerIndex, gapMs }: RaceResults): string => {
  const time = formatTime(racers[winnerIndex].timeMs);
  if (gapMs === null) return `Racing Gameで${time}のタイムを出しました！`;
  if (!racers.some(r => r.isCpu)) return `Racing Gameの2人対戦で、${racers[winnerIndex].name} が${formatGap(gapMs)}差で勝ちました！`;
  return racers[winnerIndex].isCpu
    ? `Racing GameでCPUに${formatGap(gapMs)}差で負けました。次は勝ちます！`
    : `Racing GameでCPUに${formatGap(gapMs)}差で勝ちました！タイムは${time}`;
};

/** 車ごとのタイム・最速ラップ・各周のタイム */
const TimeTable: React.FC<{ racers: readonly RacerResult[] }> = ({ racers }) => {
  const lapCount = Math.max(...racers.map(r => r.lapTimes.length));
  return (
    <ResultTable aria-label="タイム">
      {racers.length > 1 && (
        <thead>
          <tr>
            <th />
            {racers.map(r => <th key={r.name} scope="col" style={{ color: r.color }}>{r.name}</th>)}
          </tr>
        </thead>
      )}
      <tbody>
        <tr data-main>
          <th scope="row">タイム</th>
          {racers.map(r => <td key={r.name}>{formatRacerTime(r)}</td>)}
        </tr>
        <tr>
          <th scope="row">最速ラップ</th>
          {racers.map(r => (
            <td key={r.name} style={{ color: '#fbbf24' }}>{r.fastestLapMs === null ? '—' : formatTime(r.fastestLapMs)}</td>
          ))}
        </tr>
        {Array.from({ length: lapCount }, (_, lap) => (
          <tr key={lap}>
            <th scope="row">{lap + 1}周目</th>
            {racers.map(r => <td key={r.name}>{lap < r.lapTimes.length ? formatTime(r.lapTimes[lap]) : '—'}</td>)}
          </tr>
        ))}
      </tbody>
    </ResultTable>
  );
};

const HighlightCard: React.FC<{ title: string; summary: RacerHighlights['summary'] }> = ({ title, summary }) => (
  <ResultCard>
    <div style={{ color: '#ffeb3b', fontWeight: 'bold', marginBottom: '0.25rem', fontSize: '0.9rem' }}>
      ─── {title} ───
    </div>
    {summary.map(s => (
      <ResultRow key={s.type}>
        <span>{HIGHLIGHT_LABELS[s.type]} × {s.count}</span>
        <span>+{s.totalScore}pt</span>
      </ResultRow>
    ))}
    <div style={{ color: '#ffeb3b', fontWeight: 'bold', marginTop: '0.25rem', fontSize: '0.9rem' }}>
      合計: {summary.reduce((a, s) => a + s.totalScore, 0).toLocaleString()}pt
    </div>
  </ResultCard>
);

export const ResultPanel: React.FC<ResultPanelProps> = ({
  results, highlights, bestTime, onRetry, onOpenSettings,
}) => {
  const { racers, winnerIndex, gapMs } = results;
  return (
    <Overlay>
      <ResultTitle style={{ margin: 0, color: gapMs === null ? '#fff' : racers[winnerIndex].color }}>
        {gapMs === null ? '🏁' : '🏆'} {createHeadline(results)}
      </ResultTitle>
      {gapMs !== null && <div style={{ fontWeight: 'bold' }}>差 {formatGap(gapMs)}</div>}
      <ResultCard style={{ padding: '0.5rem 1rem' }}>
        <TimeTable racers={racers} />
      </ResultCard>

      <ResultActions>
        <ActionButton
          onClick={onRetry}
          style={{ padding: '0.65rem 2rem', background: 'linear-gradient(to right, #a855f7, #ec4899)' }}
        >
          🔄 もういちど
        </ActionButton>
        <Button onClick={onOpenSettings}>⚙️ 設定へ戻る</Button>
      </ResultActions>

      {bestTime}
      {highlights.filter(h => h.summary.length > 0).map(h => (
        <HighlightCard key={h.name} title={highlights.length > 1 ? `${h.name} のハイライト` : 'ハイライト'} summary={h.summary} />
      ))}
      <div style={{ display: 'flex', justifyContent: 'center' }}>
        <ShareButton text={createShareText(results)} hashtags={['RacingGame', 'GamePlatform']} />
      </div>
    </Overlay>
  );
};
