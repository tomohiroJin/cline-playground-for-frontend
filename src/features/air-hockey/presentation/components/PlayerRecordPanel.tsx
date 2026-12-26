import React from 'react';
import { findCharacterById } from '../../domain/characters';
import { FIELDS } from '../../domain/config';
import { getTotalWinLoss, type PlayerRecord, type WinLoss } from '../../domain/player-record';
import { formatMatchTime } from '../format-match-time';

type PlayerRecordPanelProps = {
  record: PlayerRecord;
  /** 解放の判定に使う通算の勝利数（戦績を数え始める前の勝ちも含む） */
  totalWins: number;
};

const STYLES = {
  panel: {
    width: '100%', marginBottom: '1.5rem', padding: '12px', boxSizing: 'border-box' as const,
    background: 'rgba(0, 0, 0, 0.3)', borderRadius: '8px', color: '#ccc', fontSize: '0.85rem', lineHeight: 1.7,
  },
  heading: { color: 'var(--accent-color)', fontSize: '0.85rem', fontWeight: 'bold' as const, margin: '10px 0 2px' },
  row: { display: 'flex', justifyContent: 'space-between' },
  note: { color: '#aaa', fontSize: '0.75rem' },
};

const formatWinLoss = ({ wins, losses }: WinLoss): string => `${wins}勝 ${losses}敗`;

const Row: React.FC<{ label: string; value: string }> = ({ label, value }) => (
  <div style={STYLES.row}><span>{label}</span><span>{value}</span></div>
);

/** 一人用の戦績 */
export const PlayerRecordPanel: React.FC<PlayerRecordPanelProps> = ({ record, totalWins }) => {
  const total = getTotalWinLoss(record);
  const earlierWins = totalWins - total.wins;
  const fastestWins = Object.entries(record.fastestWins).sort(([a], [b]) => Number(a) - Number(b));
  const opponents = Object.entries(record.opponents);

  return (
    <section style={STYLES.panel} aria-label="戦績">
      <Row label="通算" value={formatWinLoss(total)} />
      <Row label="連勝" value={`今 ${record.winStreak}・最高 ${record.bestStreak}`} />
      {earlierWins > 0 && <p style={STYLES.note}>ほかに、数え始める前の {earlierWins}勝</p>}

      {fastestWins.length > 0 && <h2 style={STYLES.heading}>最短勝利</h2>}
      {fastestWins.map(([score, ms]) => <Row key={score} label={`${score}点先取`} value={formatMatchTime(ms)} />)}

      <h2 style={STYLES.heading}>フィールド別</h2>
      {FIELDS.map(({ id, name }) => (
        <Row key={id} label={name} value={formatWinLoss(record.fields[id] ?? { wins: 0, losses: 0 })} />
      ))}

      {opponents.length > 0 && <h2 style={STYLES.heading}>相手別</h2>}
      {opponents.map(([id, winLoss]) => (
        <Row key={id} label={findCharacterById(id)?.name ?? id} value={formatWinLoss(winLoss)} />
      ))}
      <p style={{ ...STYLES.note, marginTop: '8px' }}>2P 対戦・ペアマッチは除く</p>
    </section>
  );
};
