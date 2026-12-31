import styled, { keyframes, css } from 'styled-components';

/** 操作ボタンが画面の左右いっぱいに広がる幅（縦持ちのスマートフォン） */
const NARROW_SCREEN = '@media (max-width: 767px)';
/**
 * 高さが足りず、部品を縦に積めない画面（横持ちのスマートフォン）。
 * 幅の条件とも同時に当てはまるため、各スタイルの最後に書いて上書きする
 */
const SHORT_SCREEN = '@media (max-height: 500px) and (orientation: landscape)';
/** 縦持ちのうち、特に小さいスマートフォン（320×568 など） */
const SMALL_PORTRAIT = '@media (max-width: 767px) and (max-height: 600px) and (orientation: portrait)';

export const PageContainer = styled.div`
  position: fixed;
  inset: 0;
  z-index: 50;
  padding-top: 80px;
  box-sizing: border-box;
  height: 100dvh;
  background: linear-gradient(to bottom, #030712, #111827, #000000);
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  color: white;
  overflow: hidden;
  font-family: sans-serif;

  ${SMALL_PORTRAIT} {
    padding-top: 60px;
  }

  /* 上の余白を取ると、タイトルの見出しとボタンが上下にはみ出す */
  ${SHORT_SCREEN} {
    padding-top: 0;
  }
`;

// Animations
const pulse = keyframes`
  0%, 100% { opacity: 1; }
  50% { opacity: 0.5; }
`;

const fadeIn = keyframes`
  from { opacity: 0; }
  to { opacity: 1; }
`;

export const Overlay = styled.div<{ $gradient?: string }>`
  position: absolute;
  inset: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  z-index: 50;
  background: ${props => props.$gradient || 'rgba(0,0,0,0.8)'};
  animation: ${fadeIn} 0.5s ease-out;
`;

export const TitleContainer = styled.div`
  position: relative;
  z-index: 10;
  display: flex;
  flex-direction: column;
  align-items: center;

  ${SHORT_SCREEN} {
    width: 100%;
    padding: 0 1rem;
  }
`;

export const TitleMain = styled.h1`
  font-size: 3rem;
  font-weight: bold;
  margin-bottom: 0.25rem;
  letter-spacing: 0.05em;
  text-shadow:
    0 0 40px #dc2626,
    0 0 80px #991b1b;
  color: white;

  @media (min-width: 768px) {
    font-size: 4rem;
  }

  ${SMALL_PORTRAIT} {
    font-size: 2.5rem;
  }

  ${SHORT_SCREEN} {
    font-size: 1.75rem;
    margin-bottom: 0;
    line-height: 1.2;
  }
`;

export const TitleSub = styled.p`
  color: #ef4444;
  font-size: 1.5rem;
  margin-bottom: 0.25rem;
  font-weight: 300;
  letter-spacing: 0.1em;

  ${SHORT_SCREEN} {
    font-size: 1rem;
    margin-bottom: 0;
  }
`;

export const TitleJapanese = styled.p`
  color: #6b7280;
  font-size: 0.75rem;
  margin-bottom: 1.5rem;

  ${SMALL_PORTRAIT} {
    margin-bottom: 0.75rem;
  }

  ${SHORT_SCREEN} {
    margin-bottom: 0.75rem;
  }
`;

export const MenuContainer = styled.div`
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
  margin-bottom: 1.5rem;
  width: 100%;
  max-width: 18rem;

  ${SMALL_PORTRAIT} {
    margin-bottom: 0.75rem;
  }

  /* 縦に積むと入らないので、3つの難易度を横に並べる */
  ${SHORT_SCREEN} {
    flex-direction: row;
    max-width: 40rem;
    margin-bottom: 0.75rem;
  }
`;

export const DiffButton = styled.button<{ $gradientClass: string }>`
  padding: 0.75rem 1.5rem;
  border-radius: 0.75rem;
  font-weight: bold;
  font-size: 1rem;
  transition: all 0.2s;
  box-shadow: 0 10px 15px -3px rgba(0, 0, 0, 0.1);
  border: 1px solid;
  color: white;
  width: 100%;
  text-align: left;

  &:hover {
    transform: scale(1.05);
  }

  ${props => {
    switch (props.$gradientClass) {
      case 'easy':
        return css`
          background: linear-gradient(to right, #065f46, #047857);
          border-color: rgba(16, 185, 129, 0.3);
        `;
      case 'normal':
        return css`
          background: linear-gradient(to right, #b45309, #d97706);
          border-color: rgba(245, 158, 11, 0.3);
        `;
      case 'hard':
        return css`
          background: linear-gradient(to right, #991b1b, #b91c1c);
          border-color: rgba(239, 68, 68, 0.3);
        `;
      default:
        return '';
    }
  }}

  ${SHORT_SCREEN} {
    padding: 0.625rem 0.75rem;
  }
`;

export const ButtonContent = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 1rem;

  ${SHORT_SCREEN} {
    gap: 0.5rem;
  }
`;

export const ButtonInfo = styled.div`
  text-align: right;
  font-size: 0.75rem;
  opacity: 0.7;
  font-weight: normal;
`;

export const StoryText = styled.p<{ $active: boolean }>`
  color: white;
  margin-bottom: 1rem;
  transition: all 0.7s;
  font-size: ${props => (props.$active ? '1.5rem' : '1.125rem')};
  opacity: ${props => (props.$active ? 1 : 0.3)};
  text-shadow: ${props => (props.$active ? '0 0 30px rgba(255,255,255,0.5)' : 'none')};
  text-align: center;

  ${SMALL_PORTRAIT} {
    margin-bottom: 0.5rem;
    font-size: ${props => (props.$active ? '1.125rem' : '0.875rem')};
  }

  ${SHORT_SCREEN} {
    margin-bottom: 0.375rem;
    font-size: ${props => (props.$active ? '1.125rem' : '0.875rem')};
  }
`;

export const HUDContainer = styled.div`
  position: absolute;
  top: 0;
  left: 0;
  right: 0;
  padding: 0.5rem;
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  z-index: 10;
  pointer-events: none;

  /* 左上に固定された共通のホームボタンが、鍵の数の表示を覆わないように右へずらす */
  > :first-child > :first-child {
    margin-left: 3rem;
  }
`;

export const HUDGroup = styled.div<{ $align?: 'left' | 'right' }>`
  display: flex;
  flex-direction: column;
  gap: 0.375rem;
  align-items: ${props => (props.$align === 'right' ? 'flex-end' : 'flex-start')};

  ${SHORT_SCREEN} {
    flex-flow: row wrap;
    justify-content: ${props => (props.$align === 'right' ? 'flex-end' : 'flex-start')};
    align-items: flex-start;
    max-width: ${props => (props.$align === 'right' ? '40%' : '60%')};
  }
`;

export const HUDPanel = styled.div<{ $borderColor?: string; $bg?: string; $animate?: boolean }>`
  background-color: ${props => props.$bg || 'rgba(0, 0, 0, 0.85)'};
  padding: 0.5rem 0.75rem;
  border-radius: 0.5rem;
  border: 1px solid ${props => props.$borderColor || 'rgba(255, 255, 255, 0.2)'};
  ${props =>
    props.$animate &&
    css`
      animation: ${pulse} 1s infinite;
    `}
`;

/** HUD は押下を素通しするので、このボタンだけ受け取れるようにする */
export const PauseButton = styled.button`
  pointer-events: auto;
  width: 2.75rem;
  height: 2.75rem;
  border-radius: 0.5rem;
  border: 1px solid rgba(255, 255, 255, 0.3);
  background-color: rgba(31, 41, 55, 0.95);
  color: white;
  font-size: 1.25rem;
  line-height: 1;
  cursor: pointer;
`;

export const BarContainer = styled.div`
  width: 4rem;
  height: 0.5rem;
  background-color: #1f2937;
  border-radius: 9999px;
  overflow: hidden;
`;

export const BarFill = styled.div<{ $percent: number; $color: string }>`
  height: 100%;
  width: ${props => props.$percent}%;
  background-color: ${props => props.$color};
  transition: width 0.2s;
`;

export const MinimapContainer = styled.div`
  position: absolute;
  bottom: 2rem;
  left: 0.75rem;
  background-color: rgba(0, 0, 0, 0.8);
  padding: 0.5rem;
  border-radius: 0.5rem;
  border: 1px solid rgba(255, 255, 255, 0.2);
  z-index: 10;
  transform: scale(0.8);
  transform-origin: bottom left;

  @media (min-width: 768px) {
    bottom: 2rem;
    transform: none;
  }

  /* 左下は移動ボタンが使うので、その上に置く */
  ${NARROW_SCREEN} {
    bottom: 10rem;
  }

  /* 左の移動ボタンと右のアクションボタンの間に置く */
  ${SHORT_SCREEN} {
    bottom: 0.5rem;
    left: 50%;
    transform: translateX(-50%) scale(0.8);
    transform-origin: bottom center;
  }
`;

export const ControlsContainer = styled.div`
  position: absolute;
  bottom: 0.5rem;
  left: 0;
  right: 0;
  display: flex;
  justify-content: center;
  gap: 1rem;
  align-items: flex-end;
  z-index: 10;
  padding-bottom: 20px;

  @media (min-width: 768px) {
    bottom: 2rem;
  }

  ${NARROW_SCREEN} {
    gap: 0.5rem;
  }

  ${SHORT_SCREEN} {
    bottom: 0.5rem;
    padding: 0 0.75rem;
    gap: 0.5rem;
    justify-content: flex-start;
  }
`;

/** 移動ボタンの並び。上段が横移動と前進、下段が旋回と後退 */
export const MoveButtons = styled.div`
  display: grid;
  grid-template-columns: repeat(3, auto);
  gap: 0.25rem 1rem;

  ${NARROW_SCREEN} {
    column-gap: 0.5rem;
  }

  ${SHORT_SCREEN} {
    column-gap: 0.5rem;
  }
`;

export const ButtonCaption = styled.span`
  font-size: 0.625rem;
  line-height: 1.2;
`;

/** 走る・隠れる・加速・小石のボタンの並び */
export const ActionButtons = styled.div`
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
  margin-left: 2rem;

  ${SHORT_SCREEN} {
    display: grid;
    grid-template-columns: repeat(2, auto);
    align-items: end;
    margin-left: auto;
  }
`;

export const ControlBtn = styled.button<{
  $active?: boolean;
  $variant?: 'dpad' | 'action' | 'shift';
}>`
  background-color: rgba(31, 41, 55, 0.95);
  border-radius: 0.75rem;
  color: white;
  border: 1px solid rgba(255, 255, 255, 0.3);
  box-shadow: 0 4px 6px -1px rgba(0, 0, 0, 0.1);
  display: flex;
  align-items: center;
  justify-content: center;
  user-select: none;
  touch-action: none;
  cursor: pointer;

  &:active {
    background-color: #4b5563;
  }

  ${props =>
    props.$variant === 'dpad' &&
    css`
      width: 3.5rem;
      height: 3.5rem;
      font-size: 1.5rem;
      line-height: 1;
      flex-direction: column;
    `}

  ${props =>
    props.$variant === 'shift' &&
    css`
      width: 5rem;
      height: 2.5rem;
      font-size: 0.875rem;
      font-weight: bold;
    `}
  
  ${props =>
    props.$variant === 'action' &&
    css`
      width: 5rem;
      height: 3.5rem;
      flex-direction: column;
    `}
`;

export const ModalContent = styled.div`
  background: linear-gradient(to bottom right, #111827, #1f2937);
  border-radius: 1rem;
  padding: 2rem;
  max-width: 28rem;
  width: 90%;
  border: 1px solid rgba(255, 255, 255, 0.2);
  box-shadow: 0 25px 50px -12px rgba(0, 0, 0, 0.25);
  display: flex;
  flex-direction: column;
  align-items: center;

  ${SHORT_SCREEN} {
    padding: 0.75rem 1.5rem;
    max-height: calc(100% - 1rem);
    overflow-y: auto;
  }
`;

export const MessageOverlay = styled.div<{ $visible: boolean }>`
  position: absolute;
  top: 50%;
  left: 50%;
  transform: translate(-50%, -50%);
  /* left: 50% のままだと画面の半分の幅で折り返すので、文の長さに合わせる */
  width: max-content;
  max-width: 90%;
  box-sizing: border-box;
  background-color: rgba(0, 0, 0, 0.8);
  padding: 1rem 2rem;
  border-radius: 0.5rem;
  border: 1px solid rgba(255, 255, 255, 0.3);
  color: white;
  font-weight: bold;
  font-size: 1.25rem;
  opacity: ${props => (props.$visible ? 1 : 0)};
  transition: opacity 0.2s;
  pointer-events: none;
  /* 鍵を取ったときは、点数と「何かが気づいた…」を2行で出す */
  white-space: pre-line;
  text-align: center;
`;

export const DemoDots = styled.div`
  display: flex;
  gap: 0.5rem;
`;

export const DemoDot = styled.div<{ $active: boolean }>`
  height: 0.5rem;
  border-radius: 9999px;
  transition: all 0.3s;
  background-color: ${props => (props.$active ? '#facc15' : '#4b5563')};
  width: ${props => (props.$active ? '1.5rem' : '0.5rem')};
`;

export const HelpPanel = styled.div`
  background-color: rgba(0, 0, 0, 0.5);
  border-radius: 0.75rem;
  padding: 1rem;
  border: 1px solid rgba(255, 255, 255, 0.1);
  max-width: 18rem;
  text-align: center;

  ${SMALL_PORTRAIT} {
    padding: 0.5rem;
  }

  ${SHORT_SCREEN} {
    max-width: 40rem;
    width: 100%;
    padding: 0.5rem;
  }
`;

export const HelpGrid = styled.div`
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 0.75rem;
  font-size: 0.875rem;
  margin-bottom: 0.75rem;

  /* キーボードの無いスマートフォンでは、場所を「遊び方」のボタンに譲る */
  ${SMALL_PORTRAIT} {
    display: none;
  }

  ${SHORT_SCREEN} {
    display: none;
  }
`;

export const HelpButton = styled.button`
  width: 100%;
  min-height: 2.75rem;
  padding: 0.5rem 1rem;
  border-radius: 0.5rem;
  border: 1px solid rgba(255, 255, 255, 0.3);
  background-color: rgba(31, 41, 55, 0.95);
  color: white;
  font-weight: bold;
  cursor: pointer;
`;

/** 遊び方の箱。項目が多いので、見出しと「閉じる」を残して中だけを送る */
export const HowToPlayPanel = styled(ModalContent)`
  max-width: 40rem;
  max-height: calc(100% - 2rem);
  padding: 1.25rem;
  overflow: hidden;

  ${SHORT_SCREEN} {
    padding: 0.75rem 1rem;
    overflow: hidden;
  }
`;

export const HowToPlayBody = styled.div`
  flex: 1;
  min-height: 0;
  width: 100%;
  margin: 0.75rem 0;
  overflow-y: auto;
  font-size: 0.875rem;
  line-height: 1.6;

  h3 {
    margin: 1rem 0 0.25rem;
    color: #facc15;
    font-weight: bold;
  }

  table {
    width: 100%;
    border-collapse: collapse;
  }

  th,
  td {
    padding: 0.375rem 0.5rem;
    border-bottom: 1px solid rgba(255, 255, 255, 0.15);
    text-align: left;
  }

  /* ボタンの名前は途中で折り返さない */
  td:last-child {
    white-space: nowrap;
  }
`;

export const KeyHelp = styled.div`
  background-color: rgba(31, 41, 55, 0.5);
  border-radius: 0.5rem;
  padding: 0.5rem;
  display: flex;
  flex-direction: column;
  align-items: center;

  ${SMALL_PORTRAIT} {
    padding: 0.25rem;
  }

  ${SHORT_SCREEN} {
    padding: 0.25rem;
  }
`;

export const DemoIcon = styled.div`
  font-size: 3rem;
  margin-bottom: 1rem;

  ${SHORT_SCREEN} {
    font-size: 1.75rem;
    margin-bottom: 0.25rem;
  }
`;

export const DemoTitle = styled.h2`
  font-size: 1.5rem;
  font-weight: bold;
  color: #facc15;
  margin-bottom: 1.5rem;

  ${SHORT_SCREEN} {
    font-size: 1.25rem;
    margin-bottom: 0.5rem;
  }
`;

export const DemoList = styled.ul`
  width: 100%;
  margin-bottom: 2rem;

  ${SHORT_SCREEN} {
    margin-bottom: 0.5rem;
  }
`;

/** 物語の後に出る、スコアとクリアタイムの箱 */
export const ResultPanel = styled(ModalContent)`
  margin-top: 1.5rem;
  width: 100%;
  max-width: 32rem;

  ${SMALL_PORTRAIT} {
    margin-top: 0.75rem;
    padding: 1rem;
  }
`;

/** スコアの内訳。縦に伸びないよう2列で並べる */
export const ResultDetails = styled.dl`
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 0.25rem 1.25rem;
  width: 100%;
  margin: 0 0 1rem;
  font-size: 0.8125rem;

  > div {
    display: flex;
    justify-content: space-between;
    gap: 0.5rem;
    border-bottom: 1px solid rgba(255, 255, 255, 0.1);
  }

  dt {
    color: #9ca3af;
  }

  dd {
    margin: 0;
    color: white;
    font-weight: bold;
    white-space: nowrap;
  }
`;

/**
 * 物語の文と結果の置き場所。
 * 下の操作ボタンの分を残した枠にし、入りきらない分は枠の中で送る
 */
export const StoryMain = styled.div`
  flex: 1;
  min-height: 0;
  width: 100%;
  overflow-y: auto;
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 1rem 1rem 0;

  /* justify-content: center だと、はみ出したときに先頭が読めなくなる */
  > :first-child {
    margin-top: auto;
  }
  > :last-child {
    margin-bottom: auto;
  }

  /* 高さが足りないので、文と結果を左右に並べる */
  ${SHORT_SCREEN} {
    flex-direction: row;
    justify-content: center;
    gap: 1rem;
    padding: 0.5rem 1rem 0 4rem;

    > * {
      margin-top: auto;
      margin-bottom: auto;
    }
  }
`;

/** 物語の画面の「スキップ」と「ゲーム開始 / タイトルへ」 */
export const StoryActions = styled.div`
  display: flex;
  flex-shrink: 0;
  gap: 1rem;
  margin: 1rem 0 2.5rem;

  ${SHORT_SCREEN} {
    margin: 0.5rem 0 1rem;
  }
`;
