import React, { useState, useCallback } from 'react';
import type { GameState } from '../../domain/types';
import { computeRank } from '../../domain/scoring';
import { extraLevel } from '../../domain/stage-progress';
import type { NextUnlock } from '../../domain/save-data/next-unlock';
import { encodeShareUrl, encodeBuild } from '../../infrastructure/share';
import DefeatPanel from './DefeatPanel';
import {
  ResultLayer,
  ResultNext,
  ResultTitle,
  ResultRank,
  ResultComment,
  ResultBest,
  ResultStats,
  ResultRow,
  ResultPt,
  ResultPerks,
  ResultHint,
  ShareRow,
  ShareButton,
} from './styles';

interface Props {
  active: boolean;
  game: GameState | null;
  hasGold: boolean;
  /** 次に買う物の目安。全部買っていれば無い */
  nextUnlock?: NextUnlock;
}

// リザルト画面（ランク/統計/PT獲得/共有）
const ResultScreen: React.FC<Props> = ({ active, game, hasGold, nextUnlock }) => {
  const [copyText, setCopyText] = useState('COPY');

  // 共有URL生成
  const buildShareUrl = useCallback(() => {
    if (!game) return '';
    const build = encodeBuild(game.loadout, game.perks);
    const ghostData = (game as GameState & { _ghostData?: string })._ghostData;
    return encodeShareUrl({
      score: game.score,
      build,
      daily: game.dailyMode ? game.dailyId : undefined,
      ghost: game.dailyMode ? ghostData : undefined,
    });
  }, [game]);

  // 共有テキスト生成
  const buildShareText = useCallback(() => {
    if (!game) return '';
    const lines: string[] = [];
    if (game.dailyMode) {
      lines.push(`RISK LCD Daily ${game.dailyId}`);
    } else {
      lines.push('RISK LCD');
    }
    const r = (game as GameState & { _rank?: { g: string } })._rank ?? computeRank(game.score, (game as GameState & { _cleared?: boolean })._cleared ?? false, game.stage);
    lines.push(`Score: ${game.score} | Rank: ${r.g}`);
    if (game.perks.length > 0) {
      lines.push(`Build: ${game.perks.map(p => p.nm).join(', ')}`);
    }
    lines.push(buildShareUrl());
    return lines.join('\n');
  }, [game, buildShareUrl]);

  // 共有ボタン処理
  const handleShare = useCallback(async () => {
    try {
      await navigator.share({
        title: 'RISK LCD',
        text: buildShareText(),
        url: buildShareUrl(),
      });
    } catch {
      // ユーザーがキャンセルした場合は何もしない
    }
  }, [buildShareText, buildShareUrl]);

  // コピーボタン処理
  const handleCopy = useCallback(async () => {
    try {
      await navigator.clipboard.writeText(buildShareUrl());
      setCopyText('COPIED!');
      setTimeout(() => setCopyText('COPY'), 2000);
    } catch {
      // フォールバック: テキスト選択
    }
  }, [buildShareUrl]);

  if (!game) return <ResultLayer $active={active} />;

  // ゲーム状態から拡張情報を取得
  const extra = game as GameState & {
    _cleared?: boolean;
    _rank?: { g: string; c: string };
    _earnedPt?: number;
    _dailyReward?: number;
    _bestBefore?: number;
    _styleBestBefore?: number;
  };
  const cleared = extra._cleared ?? false;
  const rank = extra._rank ?? computeRank(game.score, cleared, game.stage);
  const earnedPt = extra._earnedPt ?? Math.max(1, Math.floor(game.score * 0.1));
  const dailyReward = extra._dailyReward ?? 0;

  // ベストの表示（デイリーは、その日のベストと比べる）
  const bestBefore = extra._bestBefore;
  const isNewBest = bestBefore !== undefined && game.score > bestBefore;
  const styleBestBefore = extra._styleBestBefore;
  const isNewStyleBest = styleBestBefore !== undefined && game.score > styleBestBefore;
  const level = extraLevel(game.stage, game.maxStg);

  // 練習モードの判定
  const isPractice = game.practiceMode;
  const isDaily = game.dailyMode;

  // タイトル決定
  let title: string;
  if (isPractice) {
    title = cleared ? 'PRACTICE CLEAR!' : 'PRACTICE OVER';
  } else if (isDaily) {
    title = cleared ? 'DAILY CLEAR!' : 'DAILY OVER';
  } else {
    title = cleared ? 'ALL CLEAR!' : 'GAME OVER';
  }

  const stats: [string, string | number][] = [
    ['SCORE', game.score],
    ['STAGE', `${game.stage - level + 1}/${game.maxStg + 1}${level > 0 ? ` +EX${level}` : ''}`],
    ['CYCLES', game.total],
    ['MAX COMBO', game.runMaxCombo],
    ['NEAR MISS', game.runNearMiss],
    ['HIGH RISK', game.riskScore],
  ];

  const canShare = typeof navigator !== 'undefined' && !!navigator.share;

  return (
    <ResultLayer $active={active}>
      <ResultTitle>{title}</ResultTitle>
      <ResultRank>{rank.g}</ResultRank>
      {game.defeat ? (
        <DefeatPanel defeat={game.defeat} />
      ) : (
        <ResultComment>
          {isPractice ? '練習モードです。' : rank.c}
        </ResultComment>
      )}
      {!isPractice && nextUnlock && (
        <ResultNext data-testid="next-unlock">
          {nextUnlock.lack > 0
            ? `あと${nextUnlock.lack}PT で ${nextUnlock.name}`
            : `UNLOCK で ${nextUnlock.name} を買える`}
        </ResultNext>
      )}
      {bestBefore !== undefined && (
        <ResultBest>
          {isNewBest ? `★ NEW BEST! ${bestBefore} → ${game.score} ★` : `${isDaily ? "TODAY'S BEST" : 'BEST'}: ${bestBefore}`}
          {styleBestBefore !== undefined && !isNewBest && (
            <>
              <br />
              {isNewStyleBest
                ? `★ この装備の NEW BEST! ${styleBestBefore} → ${game.score} ★`
                : `この装備の BEST: ${styleBestBefore}`}
            </>
          )}
        </ResultBest>
      )}
      <ResultStats>
        {stats.map(([label, value]) => (
          <ResultRow key={label}>
            <span>{label}</span>
            <span>{value}</span>
          </ResultRow>
        ))}
      </ResultStats>
      <ResultPt>
        {isPractice ? (
          'PT獲得なし'
        ) : (
          <>
            +{earnedPt}PT{hasGold ? ' (×2)' : ''}
            {dailyReward > 0 && ` (DAILY+${dailyReward})`}
          </>
        )}
      </ResultPt>
      {game.perks.length > 0 && (
        <ResultPerks>
          BUILD: {game.perks.map((p) => p.ic + p.nm).join(' ')}
        </ResultPerks>
      )}
      {!isPractice && (
        <ShareRow>
          {canShare && (
            <ShareButton onClick={handleShare}>SHARE</ShareButton>
          )}
          <ShareButton onClick={handleCopy}>{copyText}</ShareButton>
        </ShareRow>
      )}
      <ResultHint>PRESS ANY BUTTON</ResultHint>
    </ResultLayer>
  );
};

export default ResultScreen;
