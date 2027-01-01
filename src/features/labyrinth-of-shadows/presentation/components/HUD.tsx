import React from 'react';
import type { HUDData } from '../hud-data';
import { CONTENT } from '../../domain/content';
import { HIDE_SPOT_COLOR } from '../hide-spot-color';
import { HudIcon } from './HudIcon';
import { formatTime } from '../format-time';
import {
  HUDContainer,
  HUDGroup,
  HUDPanel,
  BarContainer,
  BarFill,
  PauseButton,
} from '../styles/game.styles';

interface HUDProps {
  h: HUDData;
  onPause: () => void;
}

export const HUD: React.FC<HUDProps> = ({ h, onPause }) => (
  <HUDContainer data-testid="hud">
    <HUDGroup>
      <HUDPanel $animate={h.escaping} $borderColor={h.escaping ? '#e6b450' : undefined}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          <HudIcon name="key" color="#e6b450" size={24} label="鍵" />
          <div>
            <div style={{ color: '#f0d9a8', fontWeight: 'bold' }}>
              {h.keys} / {h.req}
            </div>
            <div style={{ color: '#f0d9a8', opacity: 0.6, fontSize: '0.75rem' }}>{h.escaping ? '扉へ逃げろ！' : '鍵を集めろ'}</div>
          </div>
        </div>
      </HUDPanel>
      <HUDPanel>
        <div style={{ display: 'flex', gap: '0.25rem' }}>
          {Array.from({ length: h.maxL }).map((_, i) => (
            <HudIcon key={i} name="heart" color={i < h.lives ? '#c8322b' : 'rgba(255, 255, 255, 0.16)'} size={20} />
          ))}
        </div>
      </HUDPanel>
      <HUDPanel>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          <HudIcon name="stamina" color="#a8c48a" size={16} label="スタミナ" />
          <BarContainer>
            <BarFill $percent={h.stamina} $color={h.stamina > 30 ? '#8fae6b' : '#d9772b'} />
          </BarContainer>
        </div>
      </HUDPanel>
      <HUDPanel>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          <HudIcon name="stone" color="#b7b0a2" label="小石" />
          <span style={{ color: '#d6d3d1', fontWeight: 'bold' }}>{h.stones}</span>
        </div>
      </HUDPanel>
      <HUDPanel
        $borderColor={h.boostActive ? '#e6b450' : undefined}
        $bg={h.boostActive ? 'rgba(180, 83, 9, 0.4)' : undefined}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          {h.boostActive
            ? <HudIcon name="bolt" color="#e6b450" label="加速中" />
            : <span aria-hidden style={{ width: 20, textAlign: 'center' }}>{h.tool ? CONTENT.items[h.tool].emoji : '✋'}</span>}
          <span style={{ color: h.tool ? '#f0d9a8' : '#9aa3b5', fontWeight: 'bold', fontSize: '0.75rem', whiteSpace: 'nowrap' }}>
            {h.tool ? CONTENT.items[h.tool].name : h.boostActive ? '加速中' : '道具なし'}
          </span>
        </div>
      </HUDPanel>
    </HUDGroup>

    <HUDGroup $align="right">
      <PauseButton onClick={onPause} aria-label="ポーズ">
        ⏸
      </PauseButton>
      <HUDPanel $animate={h.time <= 30} $borderColor={h.time <= 30 ? '#ef4444' : undefined}>
        <div style={{ fontSize: '0.75rem', opacity: 0.5, marginBottom: '0.125rem' }}>{h.omen || '残り時間'}</div>
        <div
          style={{
            fontFamily: 'monospace',
            fontWeight: 'bold',
            fontSize: '1.5rem',
            color: h.time <= 30 ? '#f87171' : h.time <= 60 ? '#facc15' : 'white',
          }}
        >
          {formatTime(h.time)}
        </div>
      </HUDPanel>
      <HUDPanel
        $bg={h.hide ? 'rgba(30, 58, 138, 0.4)' : undefined}
        $borderColor={h.hide || h.canHide ? HIDE_SPOT_COLOR : undefined}
      >
        <div
          style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.25rem' }}
        >
          <HudIcon name={h.hide ? 'hidden' : 'eye'} color={h.hide || h.canHide ? HIDE_SPOT_COLOR : '#9aa3b5'} size={18} />
          <span style={{ fontSize: '0.75rem', opacity: 0.6 }}>
            {h.hide ? '隠れ中' : h.canHide ? '隠れられる' : '隠れゲージ'}
          </span>
        </div>
        <div
          style={{
            width: '5rem',
            height: '0.625rem',
            backgroundColor: '#1f2937',
            borderRadius: '9999px',
            overflow: 'hidden',
          }}
        >
          <BarFill $percent={h.energy} $color={h.energy > 30 ? '#3b82f6' : '#ef4444'} />
        </div>
      </HUDPanel>
      {h.eNear > 0.2 && (
        <HUDPanel $bg="rgba(127, 29, 29, 0.9)" $borderColor="#ef4444" $animate>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <HudIcon name="danger" color="#f87171" />
            <div>
              <div style={{ color: '#fca5a5', fontSize: '0.75rem', fontWeight: 'bold' }}>
                敵が近い！
              </div>
              <div
                style={{
                  width: '3.5rem',
                  height: '0.5rem',
                  backgroundColor: '#1f2937',
                  borderRadius: '9999px',
                  overflow: 'hidden',
                }}
              >
                <BarFill $percent={h.eNear * 100} $color="#ef4444" />
              </div>
            </div>
          </div>
        </HUDPanel>
      )}
      <HUDPanel>
        <div style={{ color: '#f0d9a8', fontSize: '0.875rem', fontWeight: 'bold' }}>
          SCORE: {h.score.toLocaleString()}
        </div>
        <div style={{ color: '#f0d9a8', fontSize: '0.7rem', opacity: 0.6 }}>
          HI: {h.highScore.toLocaleString()}
        </div>
      </HUDPanel>
    </HUDGroup>
  </HUDContainer>
);
