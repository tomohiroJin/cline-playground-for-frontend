import React, { useState, useEffect, useCallback } from 'react';
import { useLocation } from 'react-router-dom';
import { GAMES } from '../../games';
import { findGameByPath } from '../../shared/game-manifest';
import { GameNotice } from '../molecules/GameNotice';
import { ErrorBoundary } from '../ErrorBoundary';
import { stopAllAudio } from '../../utils/audio-cleanup';
import { useGameFont } from '../../hooks/useGameFont';
import { useGameStructuredData } from '../../hooks/useGameStructuredData';

/** localStorage のキー接頭辞 */
const NOTICE_ACCEPTED_PREFIX = 'game-notice-accepted:';

/**
 * E2E テストモード判定（`?e2e=1` で初回モーダルをスキップ）
 * VRT / パフォーマンス計測で実画面到達を安定化するための設定値。
 */
const isE2ETestMode = (): boolean => {
  if (typeof window === 'undefined') return false;
  return new URLSearchParams(window.location.search).has('e2e');
};

interface GamePageWrapperProps {
  /** ゲーム専用フォント（manifest の font） */
  readonly font?: string;
  readonly children: React.ReactNode;
}

/**
 * ゲームページをラップし、初回アクセス時の注意書きと専用フォントの読み込みを受け持つコンポーネント
 */
export const GamePageWrapper: React.FC<GamePageWrapperProps> = ({ font, children }) => {
  const { pathname } = useLocation();
  const game = findGameByPath(GAMES, pathname);

  // ゲーム構造化データ（JSON-LD）を動的に挿入
  useGameStructuredData();
  const storageKey = `${NOTICE_ACCEPTED_PREFIX}${pathname}`;

  const [isAccepted, setIsAccepted] = useState(() => {
    if (!game) return true;
    // E2E テストモードでは注意書きモーダルをスキップ
    if (isE2ETestMode()) return true;
    return localStorage.getItem(storageKey) === 'true';
  });

  // 注意書きだけを見て離れる人には読み込ませない
  useGameFont(isAccepted ? font : undefined);

  // ゲームページ離脱時に全音声を停止
  useEffect(() => {
    return () => {
      stopAllAudio();
    };
  }, [pathname]);

  // パス変更時に受諾状態をリセット
  useEffect(() => {
    if (!game) {
      setIsAccepted(true);
      return;
    }
    if (isE2ETestMode()) {
      setIsAccepted(true);
      return;
    }
    setIsAccepted(localStorage.getItem(storageKey) === 'true');
  }, [pathname, game, storageKey]);

  const handleAccept = useCallback(() => {
    localStorage.setItem(storageKey, 'true');
    setIsAccepted(true);
  }, [storageKey]);

  // 登録表にないパスか、既に受諾済みの場合はErrorBoundaryでラップして表示
  if (!game || isAccepted) {
    return <ErrorBoundary>{children}</ErrorBoundary>;
  }

  return <GameNotice title={game.title} notice={game.notice} onAccept={handleAccept} />;
};
