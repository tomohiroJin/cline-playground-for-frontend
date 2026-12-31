import styled, { css } from 'styled-components';

export const PageContainer = styled.div`
  display: flex;
  flex-direction: column;
  min-height: 100vh;
  background: linear-gradient(135deg, #1a1a2e 0%, #16213e 100%);
  color: white;
  padding: 2rem;
  font-family: 'Inter', sans-serif;
`;

export const GameContainer = styled.div`
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 1.5rem;
  max-width: 1200px;
  margin: 0 auto;
  width: 100%;
`;

export const Title = styled.h2`
  font-size: 2.5rem;
  font-weight: 800;
  background: linear-gradient(to right, #4facfe 0%, #00f2fe 100%);
  -webkit-background-clip: text;
  background-clip: text;
  -webkit-text-fill-color: transparent;
  text-shadow: 0 0 20px rgba(79, 172, 254, 0.5);
  margin-bottom: 0.5rem;
`;

export const SubTitle = styled.div`
  font-size: 1.1rem;
  color: rgba(255, 255, 255, 0.8);
  display: flex;
  align-items: center;
  gap: 0.5rem;
`;

export const Overlay = styled.div`
  position: absolute;
  top: 0;
  left: 0;
  width: 100%;
  height: 100%;
  background: rgba(0, 0, 0, 0.7);
  backdrop-filter: blur(5px);
  display: flex;
  flex-direction: column;
  justify-content: flex-start;
  align-items: center;
  gap: 0.5rem;
  z-index: 10;
  padding: 1rem 0;
  overflow-y: auto;

  @keyframes fadeIn {
    from {
      opacity: 0;
    }
    to {
      opacity: 1;
    }
  }
`;

/** $fitContent: メニューと結果では、狭い画面で枠を中身の高さまで伸ばす（枠の中をスクロールさせない） */
export const CanvasContainer = styled.div<{ $fitContent?: boolean }>`
  position: relative;
  /* 明示幅を持たせて Canvas の width:100% が親（GameContainer）基準で解決されるようにする。
     これが無いと Canvas 表示幅が canvas の intrinsic サイズ（width 属性）依存になり、
     キャンペーンから戻った直後にレイアウト未確定で小さい枠に固定される循環依存が起きる。 */
  width: 100%;
  /* 背の低い画面で下端のスタート位置が切れないよう、見出しの分（190px）を除いた高さにも収める */
  max-width: clamp(480px, calc((100vh - 190px) * 900 / 700), 900px);
  border-radius: 12px;
  overflow: hidden;
  box-shadow: 0 10px 30px rgba(0, 0, 0, 0.5);
  border: 1px solid rgba(255, 255, 255, 0.1);
  background: #000;

  ${props => props.$fitContent && css`
    @media (max-width: 640px) {
      & > canvas {
        position: absolute;
        inset: 0;
      }
      & > ${Overlay} {
        position: relative;
        height: auto;
        min-height: 250px;
      }
    }
  `}
`;

export const Canvas = styled.canvas`
  display: block;
  width: 100%;
  max-width: 900px;
  height: auto;
  aspect-ratio: 900 / 700;
  touch-action: none;
`;

export const ControlGroup = styled.div`
  display: flex;
  align-items: center;
  gap: 0.5rem;
  background: rgba(0, 0, 0, 0.2);
  padding: 0.5rem 1rem;
  border-radius: 8px;
`;

export const Label = styled.div`
  font-size: 0.9rem;
  font-weight: 600;
  color: #aaa;
  margin-right: 0.5rem;
`;

export const Button = styled.button<{ $active?: boolean; $color?: string }>`
  padding: 0.5rem 1rem;
  border-radius: 6px;
  font-size: 0.85rem;
  font-weight: 700;
  transition: all 0.2s ease;
  border: none;
  cursor: pointer;

  ${props =>
    props.$active
      ? css`
          background: ${props.$color || '#4facfe'};
          color: white;
          box-shadow: 0 0 15px ${props.$color || '#4facfe'}80;
          transform: translateY(-1px);
        `
      : css`
          background: rgba(255, 255, 255, 0.1);
          color: rgba(255, 255, 255, 0.7);
          &:hover {
            background: rgba(255, 255, 255, 0.15);
            color: white;
          }
        `}
`;

export const ResultCard = styled.div`
  background: rgba(255, 255, 255, 0.1);
  padding: 1rem 1.5rem;
  border-radius: 16px;
  border: 1px solid rgba(255, 255, 255, 0.2);
  text-align: center;
  min-width: 280px;
`;

export const ResultTitle = styled.h3`
  font-size: 1.5rem;
  margin-bottom: 0.5rem;
  color: #fff;
`;

export const ResultRow = styled.div`
  display: flex;
  justify-content: space-between;
  margin-bottom: 0.25rem;
  font-size: 1rem;
  padding: 0.35rem 0.5rem;
  border-radius: 4px;
  background: rgba(0, 0, 0, 0.2);
`;

export const ActionButton = styled.button`
  background: linear-gradient(to right, #4facfe 0%, #00f2fe 100%);
  border: none;
  padding: 1rem 3rem;
  border-radius: 50px;
  color: white;
  font-size: 1.2rem;
  font-weight: 800;
  cursor: pointer;
  transition: all 0.2s ease;
  box-shadow: 0 4px 15px rgba(79, 172, 254, 0.4);

  &:hover {
    transform: scale(1.05);
    box-shadow: 0 6px 20px rgba(79, 172, 254, 0.6);
  }

  &:active {
    transform: scale(0.95);
  }
`;

/** タッチ用のボタン。狭い画面と、マウスの無い機器（横向きのタブレットなど）で出す */
export const MobileControls = styled.div`
  width: 100%;
  max-width: 900px;
  padding: 0 1rem;
  box-sizing: border-box;
  pointer-events: auto;
  user-select: none;
  -webkit-user-select: none;
  -webkit-touch-callout: none;

  @media (min-width: 1024px) and (hover: hover) and (pointer: fine) {
    display: none;
  }
`;

export const TouchRow = styled.div`
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
`;

export const TouchActions = styled.div`
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 1rem;
`;

export const TouchHint = styled.p`
  margin: 0.75rem 0 0;
  text-align: center;
  font-size: 0.75rem;
  color: #9ca3af;
`;

export const TouchButton = styled.button`
  width: 64px;
  height: 64px;
  border-radius: 50%;
  background: rgba(55, 65, 81, 0.8);
  border: none;
  color: white;
  font-size: 1.875rem;
  display: flex;
  justify-content: center;
  align-items: center;
  touch-action: none;
  user-select: none;

  &:active {
    background: rgba(107, 114, 128, 1);
  }
`;

export const TouchDriftButton = styled(TouchButton)`
  width: 112px;
  border-radius: 32px;
  background: rgba(194, 65, 12, 0.9);
  font-size: 1.125rem;
  font-weight: 800;

  &:active {
    background: rgba(249, 115, 22, 1);
  }
`;

export const TouchPauseButton = styled(TouchButton)`
  width: 64px;
  height: 44px;
  border-radius: 22px;
  font-size: 1.25rem;
`;

export const Btn = styled.button<{ $sel?: boolean; $color?: string }>`
  padding: 0.5rem 1rem;
  white-space: nowrap;

  /* 狭い画面でも「ふつう」などが途中で折り返さないよう、余白を詰める */
  @media (max-width: 640px) {
    padding: 0.5rem;
  }

  border-radius: 6px;
  font-size: 0.85rem;
  font-weight: 700;
  transition: all 0.2s ease;
  border: none;
  cursor: pointer;
  background: ${props => (props.$sel ? props.$color || '#4facfe' : 'rgba(255, 255, 255, 0.1)')};
  color: ${props => (props.$sel ? 'white' : 'rgba(255, 255, 255, 0.7)')};
  box-shadow: ${props => (props.$sel ? `0 0 15px ${props.$color || '#4facfe'}80` : 'none')};
  transform: ${props => (props.$sel ? 'translateY(-1px)' : 'none')};

  &:hover {
    background: ${props => (props.$sel ? props.$color || '#4facfe' : 'rgba(255, 255, 255, 0.15)')};
    color: white;
  }
`;

export const ColorBtn = styled.button<{ $color: string; $sel?: boolean; label?: string }>`
  width: 30px;
  height: 30px;
  border-radius: 50%;
  border: 2px solid ${props => (props.$sel ? '#fff' : 'transparent')};
  background-color: ${props => props.$color};
  cursor: pointer;
  transition: transform 0.2s;
  box-shadow: ${props => (props.$sel ? `0 0 10px ${props.$color}` : 'none')};
  transform: ${props => (props.$sel ? 'scale(1.2)' : 'scale(1)')};

  &:hover {
    transform: scale(1.2);
  }
`;

/** スタートの前に出す、操作の1行の説明 */
export const DrivingHint = styled.p`
  margin: 0;
  padding: 0 0.5rem;
  font-size: 0.9rem;
  font-weight: 700;
  text-align: center;
  color: #fff;
`;

/** 走る前に変えなくてもよい設定。閉じておく */
export const SettingsDetails = styled.details`
  width: 100%;
  max-width: 800px;

  & > summary {
    padding: 0.4rem;
    font-size: 0.85rem;
    text-align: center;
    color: #fbbf24;
    cursor: pointer;
  }

  & > div {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 0.5rem;
  }
`;

/** 結果の画面の、車ごとのタイムの表 */
export const ResultTable = styled.table`
  border-collapse: collapse;
  font-size: 0.95rem;

  th,
  td {
    padding: 0.2rem 0.6rem;
    text-align: right;
    white-space: nowrap;
  }

  th:first-child {
    text-align: left;
    font-weight: 600;
    color: #a5b4fc;
  }

  tr[data-main] td {
    font-size: 1.15rem;
    font-weight: 700;
  }
`;

export const ResultActions = styled.div`
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  align-items: center;
  gap: 0.75rem;
`;
