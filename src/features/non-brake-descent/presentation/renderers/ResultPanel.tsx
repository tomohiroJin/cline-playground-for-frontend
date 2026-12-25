import React from 'react';
import { scoringDomain } from '../../domain/services/scoring-service';
import { calcFinalScore } from '../../domain/score-breakdown';
import type { ScoreBreakdown, ScoreKind } from '../../domain/score-breakdown';
import type { DeathType } from '../../domain/types';
import { OverlayButton } from './OverlayButton';

/** 死因と、次に避けるための一言 */
const DEATH_CAUSES: Record<DeathType, { cause: string; tip: string }> = {
  fall: { cause: '穴に落ちた', tip: '大きい穴は跳ぶ。小さい穴は MID 以上で素通りできる' },
  rock: { cause: '岩に激突した', tip: '手前でジャンプ。速いほど早めに跳ぶ' },
  enemy: { cause: 'HIGH で敵に触れた', tip: '赤い敵は跳び、紫の飛ぶ敵は跳ばない。MID なら倒せる' },
};

const SCORE_LABELS: readonly { kind: ScoreKind; label: string }[] = [
  { kind: 'ramp', label: '坂' },
  { kind: 'combo', label: 'コンボ' },
  { kind: 'item', label: 'コイン' },
  { kind: 'enemy', label: '敵' },
  { kind: 'nearMiss', label: 'ニアミス' },
  { kind: 'speed', label: '速度' },
  { kind: 'time', label: 'タイム' },
];

export interface ResultPanelProps {
  readonly isClear: boolean;
  readonly death: DeathType | undefined;
  readonly points: ScoreBreakdown;
  readonly maxCombo: number;
  readonly hiScore: number;
  readonly isNewHighScore: boolean;
  /** 無敵の隠しコマンドを使ったか（記録に残らない） */
  readonly godMode: boolean;
  readonly reachedRamp: number;
  readonly totalRamps: number;
  readonly frame: number;
  readonly isMobile: boolean;
  readonly onRetrySameCourse: () => void;
  readonly onTitle: () => void;
}

/** 記録の行（新記録・ハイスコア・記録なし） */
const RecordLine: React.FC<Pick<ResultPanelProps, 'godMode' | 'isNewHighScore' | 'hiScore' | 'frame'>> = ({
  godMode,
  isNewHighScore,
  hiScore,
  frame,
}) => {
  if (godMode) return <div style={{ fontSize: 12, color: '#aaa' }}>無敵モードのため、記録には残りません</div>;
  if (!isNewHighScore) return <div style={{ fontSize: 14, color: '#ffdd44' }}>HIGH SCORE: {hiScore}</div>;
  return (
    <div style={{ fontSize: 17, fontWeight: 'bold', color: `hsl(${(frame * 5) % 360}, 100%, 60%)` }}>
      ★ NEW HIGH SCORE! ★
    </div>
  );
};

/** 結果の内容（ゲームオーバー・クリア共通） */
export const ResultPanel: React.FC<ResultPanelProps> = ({
  isClear,
  death,
  points,
  maxCombo,
  hiScore,
  isNewHighScore,
  godMode,
  reachedRamp,
  totalRamps,
  frame,
  isMobile,
  onRetrySameCourse,
  onTitle,
}) => {
  const score = calcFinalScore(points);
  const rank = scoringDomain.getRankData(score);
  const next = scoringDomain.getNextRank(score);
  const accent = isClear ? '#44ffaa' : '#ff4444';
  const cause = death && DEATH_CAUSES[death];
  return (
    <div
      style={{
        position: 'absolute',
        inset: 0,
        zIndex: 30,
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 10,
        padding: 8,
        textAlign: 'center',
        background: isClear
          ? 'radial-gradient(ellipse at center, rgba(20,80,50,0.95) 0%, rgba(0,10,5,0.99) 100%)'
          : 'radial-gradient(ellipse at center, rgba(80,20,20,0.95) 0%, rgba(10,0,0,0.99) 100%)',
      }}
    >
      <div style={{ fontSize: 28, fontWeight: 'bold', color: accent, textShadow: `0 0 25px ${accent}` }}>
        {isClear ? '★ ESCAPE SUCCESS! ★' : 'GAME OVER'}
      </div>
      {cause ? (
        <div>
          <div style={{ fontSize: 15, fontWeight: 'bold', color: '#ffaaaa' }}>{cause.cause}</div>
          <div style={{ fontSize: 11, color: '#ddd', marginTop: 3 }}>{cause.tip}</div>
        </div>
      ) : undefined}
      <div style={{ display: 'flex', alignItems: 'center', gap: 18 }}>
        <div>
          <div style={{ fontSize: 11, color: '#aaa' }}>{rank.message}</div>
          <div
            style={{
              fontSize: 52,
              lineHeight: 1.1,
              fontWeight: 'bold',
              color: rank.color,
              textShadow: `0 0 20px ${rank.color}`,
              transform: `scale(${1 + Math.sin(frame * 0.1) * 0.05})`,
            }}
          >
            {rank.rank}
          </div>
        </div>
        <div style={{ textAlign: 'left' }}>
          <div style={{ fontSize: 12, color: '#aaa' }}>STAGE: {reachedRamp} / {totalRamps}</div>
          <div style={{ fontSize: 20, color: '#fff', margin: '3px 0' }}>SCORE: {score}</div>
          <div style={{ fontSize: 12, color: '#aaccdd' }}>
            {next ? `${next.rank.rank} ランクまで あと ${next.remaining}` : '最高ランク'}
          </div>
        </div>
      </div>
      <dl
        aria-label="得点の内訳"
        style={{
          display: 'grid',
          gridTemplateColumns: 'auto auto auto auto',
          gap: '3px 10px',
          margin: 0,
          padding: '8px 12px',
          background: 'rgba(0,0,0,0.35)',
          borderRadius: 8,
          fontSize: 12,
        }}
      >
        {SCORE_LABELS.map(({ kind, label }) => (
          <React.Fragment key={kind}>
            <dt style={{ color: '#aaa', textAlign: 'left' }}>{label}</dt>
            <dd style={{ margin: 0, color: '#fff', textAlign: 'right', minWidth: 48 }}>{points[kind]}</dd>
          </React.Fragment>
        ))}
      </dl>
      {maxCombo > 1 ? <div style={{ fontSize: 12, color: '#ffaa44' }}>最大コンボ {maxCombo}x</div> : undefined}
      <RecordLine godMode={godMode} isNewHighScore={isNewHighScore} hiScore={hiScore} frame={frame} />
      {!isMobile ? <div style={{ fontSize: 14, color: '#44ffaa' }}>SPACE: 新しいコースで再挑戦</div> : undefined}
      <div style={{ display: 'flex', gap: 8 }}>
        <OverlayButton onClick={onRetrySameCourse}>{isMobile ? '' : 'R: '}同じコースでもう一度</OverlayButton>
        <OverlayButton onClick={onTitle}>{isMobile ? '' : 'T: '}タイトルへ</OverlayButton>
      </div>
    </div>
  );
};
