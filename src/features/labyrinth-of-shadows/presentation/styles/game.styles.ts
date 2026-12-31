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

/** 題名と物語に使う明朝体 */
const SERIF = "'Hiragino Mincho ProN', 'Yu Mincho', YuMincho, 'Noto Serif JP', 'Noto Serif CJK JP', serif";

export const PageContainer = styled.div`
  position: fixed;
  inset: 0;
  z-index: 50;
  padding-top: 80px;
  box-sizing: border-box;
  height: 100dvh;
  background: radial-gradient(ellipse at 60% 30%, #171a24, #07080d 60%, #000);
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

  /* 広い画面では左に寄せ、右に廊下の奥を見せる */
  @media (min-width: 900px) and (min-height: 501px) {
    align-self: flex-start;
    align-items: flex-start;
    margin-left: clamp(3rem, 9vw, 9rem);
  }

  ${SHORT_SCREEN} {
    width: 100%;
    padding: 0 1rem;
  }
`;

export const TitleMain = styled.h1`
  font-family: ${SERIF};
  font-size: 3rem;
  font-weight: 600;
  margin: 0 0 0.25rem;
  letter-spacing: 0.14em;
  line-height: 1.15;
  color: #f3ead8;
  text-shadow: 0 0 34px rgba(255, 160, 70, 0.45), 0 2px 12px #000;

  @media (min-width: 768px) {
    font-size: 4.25rem;
  }

  ${SMALL_PORTRAIT} {
    font-size: 2.125rem;
  }

  ${SHORT_SCREEN} {
    font-size: 1.75rem;
    margin-bottom: 0;
    line-height: 1.2;
  }
`;

export const TitleSub = styled.p`
  font-family: ${SERIF};
  color: #c9a878;
  font-size: 1rem;
  margin: 0 0 0.75rem;
  letter-spacing: 0.32em;
  text-shadow: 0 1px 8px #000;

  ${SMALL_PORTRAIT} {
    font-size: 0.8125rem;
    margin-bottom: 0.375rem;
  }

  ${SHORT_SCREEN} {
    font-size: 0.8125rem;
    margin-bottom: 0;
  }
`;

/** 章の名前。一度抜けると、続きがあることを示す */
export const TitleChapter = styled.p`
  font-family: ${SERIF};
  color: #d8d2c4;
  font-size: 0.9375rem;
  letter-spacing: 0.12em;
  margin: 0 0 1.5rem;
  padding-top: 0.625rem;
  border-top: 1px solid rgba(201, 168, 120, 0.4);
  text-shadow: 0 1px 8px #000;

  ${SMALL_PORTRAIT} {
    margin-bottom: 0.625rem;
    padding-top: 0.375rem;
    font-size: 0.8125rem;
  }

  ${SHORT_SCREEN} {
    margin-bottom: 0.625rem;
    padding-top: 0.25rem;
    font-size: 0.8125rem;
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

const DIFFICULTY_COLOR: Record<string, string> = { easy: '#7ea878', normal: '#d9973f', hard: '#c2453a' };

export const DiffButton = styled.button<{ $gradientClass: string }>`
  padding: 0.75rem 1.25rem;
  border-radius: 2px;
  font-weight: bold;
  font-size: 1.0625rem;
  letter-spacing: 0.08em;
  transition: background 0.2s, padding 0.2s;
  border: 1px solid rgba(243, 234, 216, 0.16);
  border-left: 3px solid ${props => DIFFICULTY_COLOR[props.$gradientClass] ?? '#c9a878'};
  background: linear-gradient(to right, rgba(10, 10, 14, 0.88), rgba(10, 10, 14, 0.6));
  color: #f3ead8;
  width: 100%;
  text-align: left;
  cursor: pointer;

  &:hover,
  &:focus-visible {
    background: linear-gradient(to right, rgba(74, 48, 22, 0.92), rgba(20, 16, 14, 0.7));
    padding-left: 1.5rem;
  }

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

const rise = keyframes`
  from { opacity: 0; transform: translateY(0.5rem); }
  to { opacity: 1; transform: none; }
`;

/** 物語の画面。後ろの3Dが見えるよう、下だけを暗くする */
export const StoryStage = styled.div<{ $showsResult: boolean }>`
  position: absolute;
  inset: 0;
  z-index: 50;
  display: flex;
  flex-direction: column;
  align-items: center;
  transition: background 1.5s;
  background: ${props => (props.$showsResult
    ? 'rgba(2, 3, 6, 0.6)'
    : 'linear-gradient(to bottom, rgba(0, 0, 0, 0.35), transparent 25%, transparent 45%, rgba(0, 0, 0, 0.88) 88%)')};
`;

/** 扉の先のまぶしさ */
export const Glare = styled.div<{ $level: number }>`
  position: absolute;
  inset: 0;
  pointer-events: none;
  opacity: ${props => props.$level};
  background: radial-gradient(ellipse at 50% 46%, #fffaf0, #dfe9ff 45%, #8fa9d8);
  transition: opacity ${props => (props.$level > 0 ? '2.4s' : '1.6s')} ease-in;
`;

/** 物語の1行。今の行だけを出す */
export const StoryLine = styled.p`
  font-family: ${SERIF};
  max-width: 40rem;
  margin: auto 0 0;
  padding: 0 1.5rem;
  color: #f6f0e4;
  font-size: 1.5rem;
  line-height: 1.8;
  letter-spacing: 0.06em;
  text-align: center;
  text-shadow: 0 0 6px #000, 0 0 18px #000, 0 2px 3px #000;
  animation: ${rise} 0.9s ease-out;

  ${NARROW_SCREEN} {
    font-size: 1.1875rem;
  }

  ${SHORT_SCREEN} {
    font-size: 1.125rem;
  }

  @media (prefers-reduced-motion: reduce) {
    animation: none;
  }
`;

const reveal = keyframes`
  from { opacity: 0; letter-spacing: 0.5em; }
  to { opacity: 1; letter-spacing: 0.24em; }
`;

/** 章の終わりに出す題字 */
export const ChapterCard = styled.div`
  font-family: ${SERIF};
  margin: auto 0;
  text-align: center;
  color: #f6f0e4;
  text-shadow: 0 0 40px rgba(143, 180, 232, 0.8), 0 2px 10px #000;

  h2 {
    margin: 0;
    font-size: clamp(2rem, 6vw, 4rem);
    font-weight: 600;
    letter-spacing: 0.24em;
    animation: ${reveal} 2.4s ease-out;
  }

  p {
    margin: 1.25rem 0 0;
    font-size: clamp(1.125rem, 2.5vw, 1.625rem);
    letter-spacing: 0.4em;
    color: #cfdcf5;
    animation: ${fadeIn} 1.8s 2.2s ease-out both;
  }

  @media (prefers-reduced-motion: reduce) {
    h2,
    p {
      animation: none;
    }
  }
`;

/** 結果の上に残す、章の名前 */
export const ChapterHeading = styled.p`
  font-family: ${SERIF};
  margin: 0;
  color: #f6f0e4;
  font-size: 1.375rem;
  letter-spacing: 0.16em;
  text-align: center;
  text-shadow: 0 2px 10px #000;

  ${SHORT_SCREEN} {
    font-size: 1rem;
  }
`;

/** 拾った手記・タイトルで読み返す手記の紙 */
export const NotePaper = styled.article`
  font-family: ${SERIF};
  color: #33241a;
  background: linear-gradient(160deg, #e9d9b2, #d3bb86);
  box-shadow: inset 0 0 28px rgba(96, 60, 20, 0.45), 0 10px 30px rgba(0, 0, 0, 0.6);
  padding: 1rem 1.375rem;
  line-height: 1.8;

  h3 {
    margin: 0 0 0.25rem;
    font-size: 1rem;
    letter-spacing: 0.1em;
  }

  p {
    margin: 0;
    font-size: 0.9375rem;
  }
`;

/** 迷宮の中で手記を拾ったときの置き場所。操作の邪魔をしない */
export const FoundNote = styled.div`
  position: absolute;
  z-index: 11;
  top: 5.5rem;
  left: 50%;
  transform: translateX(-50%) rotate(-0.8deg);
  width: min(23rem, 62vw);
  pointer-events: none;
  animation: ${fadeIn} 0.5s ease-out;

  small {
    display: block;
    margin-top: 0.375rem;
    text-align: right;
    opacity: 0.7;
  }

  ${NARROW_SCREEN} {
    top: 15.5rem;
    width: min(21rem, 88vw);
  }

  ${SHORT_SCREEN} {
    top: 3.75rem;
    width: min(21rem, 48vw);
  }
`;

export const JournalList = styled.div`
  display: grid;
  gap: 0.75rem;
  margin-top: 0.5rem;
`;

export const UnreadNote = styled.p`
  margin: 0;
  padding: 0.875rem 1.375rem;
  border: 1px dashed rgba(243, 234, 216, 0.25);
  color: #8d8778;
  text-align: center;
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
  background-color: ${props => props.$bg || 'rgba(8, 8, 12, 0.62)'};
  padding: 0.5rem 0.75rem;
  border-radius: 3px;
  border: 1px solid ${props => props.$borderColor || 'rgba(243, 234, 216, 0.14)'};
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
  background-color: rgba(8, 8, 12, 0.7);
  padding: 0.5rem;
  border-radius: 3px;
  border: 1px solid rgba(243, 234, 216, 0.14);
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
  background: rgba(11, 11, 15, 0.93);
  border-radius: 4px;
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
  /* 正面の影を隠さないよう、中央より少し下に出す */
  top: 64%;
  left: 50%;
  transform: translate(-50%, -50%);
  /* left: 50% のままだと画面の半分の幅で折り返すので、文の長さに合わせる */
  width: max-content;
  max-width: 90%;
  box-sizing: border-box;
  background: linear-gradient(to right, transparent, rgba(0, 0, 0, 0.78) 18%, rgba(0, 0, 0, 0.78) 82%, transparent);
  padding: 0.875rem min(4rem, 9vw);
  color: #f3ead8;
  font-weight: bold;
  font-size: 1.125rem;
  letter-spacing: 0.04em;
  text-shadow: 0 1px 6px #000;
  opacity: ${props => (props.$visible ? 1 : 0)};
  transition: opacity 0.2s;
  pointer-events: none;
  /* 鍵を取ったときは、点数と「何かが気づいた…」を2行で出す */
  white-space: pre-line;
  /* 折り返すときは、文節の切れ目で折る（対応するブラウザだけ） */
  word-break: auto-phrase;
  text-align: center;
  /* 縦長の画面では、下の操作ボタンに重ならない高さへ上げる */
  @media (max-width: 640px) {
    top: 44%;
    font-size: 1rem;
  }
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
  width: 100%;
  max-width: 18rem;
  text-align: center;

  ${SHORT_SCREEN} {
    max-width: 40rem;
  }
`;

/** 「遊び方」と「手記」のボタンを横に並べる */
export const HelpButtons = styled.div`
  display: flex;
  gap: 0.5rem;
`;

export const HelpButton = styled.button`
  width: 100%;
  min-height: 2.75rem;
  padding: 0.5rem 1rem;
  border-radius: 2px;
  border: 1px solid rgba(243, 234, 216, 0.22);
  background-color: rgba(10, 10, 14, 0.8);
  color: #f3ead8;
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
    color: #e6b450;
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
  color: #e6b450;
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

/** 結果の置き場所。入りきらない分は枠の中で送る */
export const StoryMain = styled.div`
  position: relative;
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
  > ${StoryLine}:last-child {
    margin-bottom: 0;
  }

  ${SHORT_SCREEN} {
    padding: 0.5rem 1rem 0 4rem;
  }
`;

/** 物語の画面の「スキップ」と「ゲーム開始 / タイトルへ」 */
export const StoryActions = styled.div`
  position: relative;
  display: flex;
  flex-shrink: 0;
  gap: 1rem;
  margin: 1rem 0 2.5rem;

  ${SHORT_SCREEN} {
    margin: 0.5rem 0 1rem;
  }
`;
