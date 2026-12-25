import React from 'react';
import { MENUS, MENU_SOUND, volumeLabel } from '../ui-config';
import {
  TitleLayer,
  TitleText,
  TitleSub,
  TitlePt,
  TitleBest,
  TitleMenu,
  TitleMenuItem,
  MenuArrow,
  MenuLabel,
  TitleHow,
} from './styles';

interface Props {
  active: boolean;
  /** 現在選択中のメニューインデックス */
  menuIndex: number;
  /** ポイント残高 */
  pts: number;
  /** ベストスコア（0 なら非表示） */
  best: number;
  /** 音量の段階 */
  volume: number;
  /** メニュー項目クリック時のコールバック */
  onMenuClick?: (index: number) => void;
}

// タイトル画面（GAME START / PLAY STYLE / UNLOCK / HELP メニュー）
const TitleScreen: React.FC<Props> = ({ active, menuIndex, pts, best, volume, onMenuClick }) => (
  <TitleLayer $active={active}>
    <TitlePt>PT:{pts}</TitlePt>
    {best > 0 && <TitleBest>BEST:{best}</TitleBest>}
    <TitleText>
      RISK
      <br />
      LCD
    </TitleText>
    <TitleSub>── CHOOSE YOUR FATE ──</TitleSub>
    <TitleMenu>
      {MENUS.map((label, i) => (
        <TitleMenuItem key={label} $selected={i === menuIndex} onClick={() => onMenuClick?.(i)}>
          <MenuArrow $visible={i === menuIndex}>▶</MenuArrow>
          <MenuLabel>{i === MENU_SOUND ? `${label} ${volumeLabel(volume)}` : label}</MenuLabel>
        </TitleMenuItem>
      ))}
    </TitleMenu>
    <TitleHow>
      ◀▶ 移動 ─ ● 決定 ─ ▲▼ 選択 ─ Esc・Ⅱ 中断
      <br />
      予告の長さはステージ毎にランダムで各レーンに割振
      <br />
      パークを重ねてビルドを構築せよ
    </TitleHow>
  </TitleLayer>
);

export default TitleScreen;
