// ============================================================================
// Deep Sea Interceptor - リザルト画面
// ============================================================================

import React from 'react';
import { ShareButton } from '../../../../shared/components/ShareButton';
import { DIFFICULTY_CONFIG, STAGE_CONFIG } from '../../domain/constants';
import { calculateRank, MAX_RANK_POINTS, S_RANK_POINTS, TOTAL_STAGES } from '../../domain/rank';
import type { RankResult } from '../../domain/rank';
import type { Achievement, DamageCause, UiState } from '../../domain/types';
import { Button, FullScreenOverlay, SmallButton } from '../DeepSeaInterceptorGame.styles';
import { DEFEAT_CAUSES, STAGE_ADVICE } from '../defeat-info';
import { WEAPON_INFO } from '../weapon-info';

/** ランクの表示色 */
const RANK_COLORS: Record<string, string> = {
  S: '#ffd700',
  A: '#c0c0c0',
  B: '#cd7f32',
  C: '#6ac',
  D: '#888',
};

/** プレイ時間をフォーマット */
function formatTime(ms: number): string {
  const totalSeconds = Math.floor(ms / 1000);
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${minutes}:${seconds.toString().padStart(2, '0')}`;
}

interface ResultScreenProps {
  /** 最後のステージまでクリアしたか */
  isCleared: boolean;
  uiState: UiState;
  /** 被弾した回数 */
  livesLost: number;
  /** 遊んだ時間（ミリ秒） */
  playTime: number;
  newAchievements: readonly Achievement[];
  /** 最後に当たったもの */
  cause?: DamageCause;
  /** 落ちた面を練習する */
  onPractice: () => void;
  onRetry: () => void;
  onBackToTitle: () => void;
}

/** 成績の数値の並び */
function ResultDetails({ uiState, livesLost, playTime, rankResult }: Pick<ResultScreenProps, 'uiState' | 'livesLost' | 'playTime'> & { rankResult: RankResult }) {
  const { damagePoints, comboPoints, grazePoints } = rankResult;
  /** ランクの対象にならない練習では、評価の点を出さない */
  const points = (value: number) => (uiState.isPractice ? '' : `（評価 +${value}）`);
  return (
    <div
      style={{
        width: '80%',
        background: 'rgba(0,20,40,0.6)',
        borderRadius: 10,
        padding: 20,
        fontSize: 18,
        lineHeight: 2,
      }}
    >
      <div>
        STAGE: {uiState.stage} - {STAGE_CONFIG[uiState.stage]?.name || ''}
      </div>
      <div>DIFFICULTY: {DIFFICULTY_CONFIG[uiState.difficulty].label}</div>
      <div>WEAPON: {WEAPON_INFO[uiState.weaponType].name}</div>
      <div style={{ borderTop: '1px solid #334', margin: '8px 0', paddingTop: 8 }}>
        SCORE: <strong style={{ color: '#fff' }}>{uiState.score.toLocaleString()}</strong>
      </div>
      <div>被弾: {livesLost} 回{points(damagePoints)}</div>
      <div>MAX COMBO: {uiState.maxCombo}{points(comboPoints)}</div>
      <div>GRAZE: {uiState.grazeCount}{points(grazePoints)}</div>
      <div>TIME: {formatTime(playTime)}</div>
    </div>
  );
}

/** ランクと、その決まり方。練習では、記録に残らないことを出す */
function RankView({ rankResult: { rank, total }, isCleared, isPractice }: { rankResult: RankResult; isCleared: boolean; isPractice: boolean }) {
  if (isPractice) {
    return <p style={{ fontSize: 14, color: '#aaa', margin: 12 }}>練習の結果は、ランク・最高得点・実績に残りません</p>;
  }
  const rankColor = RANK_COLORS[rank] || '#888';
  return (
    <>
      <div
        style={{
          fontSize: 48,
          fontWeight: 'bold',
          color: rankColor,
          textShadow: `0 0 30px ${rankColor}`,
          margin: '12px 0 4px',
        }}
      >
        RANK: {rank}
      </div>
      <p style={{ fontSize: 14, color: '#aaa', margin: '0 0 12px' }}>
        {isCleared
          ? `評価の合計 ${total} / ${MAX_RANK_POINTS}（S は ${S_RANK_POINTS} から）`
          : 'S・A・B は、全ステージをクリアすると評価で決まります'}
      </p>
    </>
  );
}

/** 新しく解除した実績 */
function NewAchievements({ achievements }: { achievements: readonly Achievement[] }) {
  if (achievements.length === 0) return null;
  return (
    <div
      style={{
        width: '80%',
        background: 'rgba(40,40,0,0.4)',
        borderRadius: 10,
        padding: 14,
        marginBottom: 14,
      }}
    >
      <div style={{ fontSize: 16, color: '#fc4', marginBottom: 8 }}>NEW ACHIEVEMENTS!</div>
      {achievements.map(a => (
        <div key={a.id} style={{ fontSize: 16, color: '#fd6', lineHeight: 1.8 }}>
          {a.name} - {a.description}
        </div>
      ))}
    </div>
  );
}

/** 当たったものと、次に試すこと */
function DefeatNote({ cause, stage }: { cause?: DamageCause; stage: number }) {
  return (
    <div style={{ width: '80%', marginBottom: 18, textAlign: 'center', lineHeight: 1.6 }}>
      {cause && <div style={{ fontSize: 24, fontWeight: 'bold', color: '#fff' }}>{DEFEAT_CAUSES[cause]}</div>}
      <div style={{ fontSize: 17, color: '#cde', marginTop: 6 }}>{STAGE_ADVICE[stage]}</div>
    </div>
  );
}

/** 失敗した後の操作。落ちた面の練習を最初に選んでおく */
function DefeatActions({ onPractice, onRetry, onBackToTitle }: Pick<ResultScreenProps, 'onPractice' | 'onRetry' | 'onBackToTitle'>) {
  return (
    <>
      <Button $primary autoFocus style={{ padding: '18px 28px', fontSize: 20 }} onClick={onPractice}>
        この面からもう1回（練習）
      </Button>
      <div style={{ display: 'flex', gap: 12, margin: '14px 0 6px' }}>
        <SmallButton type="button" onClick={onRetry}>RETRY</SmallButton>
        <SmallButton type="button" onClick={onBackToTitle}>TITLE</SmallButton>
      </div>
      <p style={{ fontSize: 14, color: '#aaa', margin: '0 0 18px' }}>RETRY はステージ1から（記録に残る）</p>
    </>
  );
}

/** リザルト画面（ゲームオーバー/エンディング共通） */
export default function ResultScreen({
  isCleared,
  uiState,
  livesLost,
  playTime,
  newAchievements,
  cause,
  onPractice,
  onRetry,
  onBackToTitle,
}: ResultScreenProps) {
  const { isPractice } = uiState;
  const rankResult = calculateRank({
    stagesCleared: isCleared ? TOTAL_STAGES : uiState.stage - 1,
    livesLost,
    maxCombo: uiState.maxCombo,
    grazeCount: uiState.grazeCount,
  });

  return (
    <FullScreenOverlay $bg={isCleared ? '#0a1a2a' : '#1a0a0a'}>
      <h1 style={{ color: isCleared ? '#6ac' : '#f66', fontSize: 32, margin: '0 0 18px' }}>
        {isCleared ? 'MISSION COMPLETE' : 'MISSION FAILED'}
      </h1>

      {!isCleared && (
        <>
          <DefeatNote cause={cause} stage={uiState.stage} />
          <DefeatActions onPractice={onPractice} onRetry={onRetry} onBackToTitle={onBackToTitle} />
        </>
      )}

      <ResultDetails uiState={uiState} livesLost={livesLost} playTime={playTime} rankResult={rankResult} />
      <RankView rankResult={rankResult} isCleared={isCleared} isPractice={isPractice} />
      <NewAchievements achievements={newAchievements} />

      <p style={{ fontSize: 18, color: '#aaa', margin: 0 }}>
        HIGH SCORE: {uiState.highScore}
      </p>

      {!isPractice && (
        <div style={{ margin: '18px 0' }}>
          <ShareButton
            text={`Deep Sea Interceptor ${isCleared ? 'クリア' : ''}！スコア: ${uiState.score}点 ランク: ${rankResult.rank} コンボ: ${uiState.maxCombo}`}
            hashtags={['DeepSeaShooter', 'GamePlatform']}
          />
        </div>
      )}

      {isCleared && (
        <>
          <Button $primary style={isPractice ? { marginTop: 18 } : undefined} onClick={onRetry}>
            RETRY
          </Button>
          <Button onClick={onBackToTitle}>TITLE</Button>
        </>
      )}
    </FullScreenOverlay>
  );
}
