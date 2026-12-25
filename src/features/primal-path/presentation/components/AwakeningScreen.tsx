import React, { useState } from 'react';
import type { RunState } from '../../domain/types/game-state';
import type { CivTypeExt, SfxType } from '../../domain/types/common';
import type { GameAction } from '../hooks/actions';
import { AWK_SA, AWK_FA } from '../../domain/constants/awakening';
import { awkEffectMul } from '../../domain/awakening/awakening-service';
import { StatLine } from './shared/StatLine';
import {
  Screen,
  SubTitle,
  Divider,
  GameButton,
  GamePanel,
  StatText,
  AwkFlashOverlay,
  BiomeBg,
} from '../styles';

interface Props {
  run: RunState;
  awkId: string;
  awkType: CivTypeExt;
  awkTier: number;
  dispatch: React.Dispatch<GameAction>;
  playSfx: (t: SfxType) => void;
  showOverlay: (icon: string, text: string, ms?: number) => Promise<void>;
}

export const AwakeningScreen: React.FC<Props> = ({ run, awkId: _awkId, awkType, awkTier, dispatch, playSfx, showOverlay }) => {
  const info = awkTier === 1 ? AWK_SA[awkType] : AWK_FA[awkType];
  const isFinal = awkTier === 2;
  const effectMul = awkEffectMul(run);
  const icon = isFinal ? '⚡' : '🔥';
  const [showFlash, setShowFlash] = useState(false);

  const handleAwaken = async () => {
    playSfx('win');
    setShowFlash(true);
    setTimeout(() => setShowFlash(false), 600);
    await showOverlay(icon, info.nm + 'に覚醒！', 1300);
    dispatch({ type: 'PROCEED_TO_BATTLE' });
  };

  return (
    <Screen $center>
      <BiomeBg $biome={run.cBT as string} />
      {showFlash && <AwkFlashOverlay $cl={info.cl + '80'} />}
      <div style={{ fontSize: 36, filter: `drop-shadow(0 0 16px ${info.cl}60)` }}>{icon}</div>
      <SubTitle style={{ textShadow: '0 0 16px #f0c04060', letterSpacing: 2 }}>
        {isFinal ? '大覚醒' : '小覚醒'}
      </SubTitle>
      <Divider />
      <GamePanel style={{ textAlign: 'center', padding: 16 }}>
        <div style={{ fontSize: 18, color: info.cl, marginBottom: 8, textShadow: `0 0 14px ${info.cl}50`, letterSpacing: 1 }}>
          {icon} {info.nm}
        </div>
        <div style={{ color: '#a09878', lineHeight: 1.6, marginBottom: 10, fontSize: 13 }}>{info.ds}</div>
        {info.bn && (
          <div style={{
            color: '#f0c040', fontSize: 13, background: '#f0c04010',
            padding: '6px 10px', border: '1px solid #f0c04025', borderRadius: 3,
            display: 'inline-block', lineHeight: 1.4,
          }}>
            {info.bn}
          </div>
        )}
        {effectMul > 1 && (
          <div style={{ color: '#d060ff', fontSize: 12, marginTop: 6 }}>👻 覚醒効果 ×{Number(effectMul.toFixed(2))}</div>
        )}
        <StatText style={{ marginTop: 8, fontSize: 11 }}>現在: <StatLine run={run} /></StatText>
      </GamePanel>
      <GameButton
        style={{ marginTop: 10, borderColor: info.cl + '60', color: info.cl, minWidth: 190, fontSize: 13 }}
        onClick={handleAwaken}
      >
        {icon} 覚醒する
      </GameButton>
    </Screen>
  );
};
