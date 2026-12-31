import styled from 'styled-components';
import { GlassCard } from '../../../shared/components/GlassCard';

// ページ全体のレイアウト
export const PageContainer = styled.div`
  display: flex;
  flex-direction: column;
  align-items: center;
  height: 100vh;
  background: var(--bg-gradient);
  padding: 20px;
  overflow-y: auto;
`;

// ゲームタイトル
export const GameTitle = styled.h1`
  font-size: 2rem;
  font-weight: 800;
  color: var(--accent-color);
  margin-bottom: 20px;
  text-shadow: 0 0 10px rgba(0, 210, 255, 0.5);
`;

// メニュー / リザルトカード
export const MenuCard = styled(GlassCard)`
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 40px;
  max-width: 600px;
  width: 100%;
  margin: auto 0;
  /* 光の帯（GlassCard の ::before）は枠で切り取る。低い画面でも縮めて中身を切らない */
  flex-shrink: 0;
`;

// オプション選択エリア
export const OptionContainer = styled.div`
  background: rgba(0, 0, 0, 0.3);
  border-radius: 12px;
  padding: 16px;
  margin-bottom: 20px;
  width: 100%;
`;

export const OptionTitle = styled.p`
  color: var(--text-primary);
  font-size: 0.9rem;
  margin-bottom: 10px;
  text-align: center;
  font-weight: 600;
`;

export const ButtonGroup = styled.div`
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
`;

export const ModeButton = styled.button<{ $selected?: boolean }>`
  flex: 1 1 calc(33.33% - 10px);
  padding: 10px;
  border-radius: 8px;
  border: 1px solid ${props => (props.$selected ? 'var(--accent-color)' : 'transparent')};
  background: ${props => (props.$selected ? 'rgba(0, 210, 255, 0.2)' : 'rgba(255, 255, 255, 0.1)')};
  color: ${props => (props.$selected ? 'var(--accent-color)' : 'var(--text-secondary)')};
  font-weight: 600;
  cursor: pointer;
  transition: all 0.2s;

  &:hover {
    background: rgba(0, 210, 255, 0.1);
  }
`;

// 開始ボタン
export const StartButton = styled.button`
  background: linear-gradient(135deg, var(--accent-color), #3a7bd5);
  color: white;
  font-size: 1.2rem;
  font-weight: 800;
  width: 100%;
  padding: 15px 60px;
  border-radius: 50px;
  border: none;
  cursor: pointer;
  margin-top: 20px;
  box-shadow: 0 4px 15px rgba(0, 210, 255, 0.3);
  transition: all 0.2s;
  box-sizing: border-box;

  &:hover {
    transform: scale(1.05);
    box-shadow: 0 6px 20px rgba(0, 210, 255, 0.5);
  }
`;

/** これ以下の幅では、中央に置いた 600px のスコアボードの左端がホームボタンに届く */
const HOME_BUTTON_OVERLAP_WIDTH = 720;

// スコアボード
export const ScoreBoardContainer = styled.div`
  display: flex;
  justify-content: space-between;
  width: 100%;
  max-width: 600px;
  margin-bottom: 10px;

  /* 左上に固定された共通のホームボタン（右端 52px）が、相手の名前に重なる幅では右へよける */
  @media (max-width: ${HOME_BUTTON_OVERLAP_WIDTH}px) {
    padding-left: 40px;
    gap: 6px;
  }
`;

export const ScoreText = styled.span<{ $color: string }>`
  font-size: 1.5rem;
  font-weight: 800;
  color: ${props => props.$color};
  text-shadow: 0 0 10px ${props => props.$color};
  white-space: nowrap;

  /* ホームボタンをよけた残りの幅に、長い名前も1行で収める */
  @media (max-width: 480px) {
    font-size: 1.05rem;
    align-self: center;
  }
`;

// ゲームキャンバス（レスポンシブ: CSS でビューポートにスケーリング）
export const GameCanvas = styled.canvas<{ $reservedHeight: number }>`
  border-radius: 12px;
  border: 2px solid var(--glass-border);
  box-shadow: 0 0 20px rgba(0, 0, 0, 0.5);
  background: #0d1117;
  box-sizing: border-box;
  flex-shrink: 0;
  /* 高さが足りない画面では、幅のほうを縮める（max-height で抑えると 1:2 の比が崩れ、円がつぶれる） */
  width: min(100%, 600px, calc((100vh - ${props => props.$reservedHeight}px) / 2));
  aspect-ratio: 1 / 2;
  height: auto;
  touch-action: none;
`;

// メニューボタン
export const MenuButton = styled.button`
  background: none;
  border: 1px solid var(--text-secondary);
  color: var(--text-secondary);
  padding: 5px 15px;
  border-radius: 20px;
  white-space: nowrap;
  cursor: pointer;

  &:hover {
    background: rgba(255, 255, 255, 0.1);
    color: var(--text-primary);
  }
`;
