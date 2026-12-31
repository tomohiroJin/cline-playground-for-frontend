// メニューUI コンポーネント

import React from 'react';
import {
  ControlGroup,
  Label,
  Button,
  Overlay,
  ResultTitle,
  ActionButton,
  Btn,
  ColorBtn,
  DrivingHint,
  SettingsDetails,
} from '../RacingGamePage.styles';
import { COLORS } from '../../infrastructure/renderer/constants';
import { OPTIONS } from '../constants';
import { COURSES } from '../../domain/track/course';

export interface MenuPanelProps {
  mode: string;
  setMode: (m: string) => void;
  course: number;
  setCourse: (c: number) => void;
  speed: number;
  setSpeed: (s: number) => void;
  cpu: number;
  setCpu: (c: number) => void;
  laps: number;
  setLaps: (l: number) => void;
  c1: number;
  setC1: (c: number) => void;
  c2: number;
  setC2: (c: number) => void;
  cardsEnabled: boolean;
  setCardsEnabled: (e: boolean) => void;
  onStart: () => void;
  /** キャンペーンモード突入 */
  onStartCampaign?: () => void;
}

export const MenuPanel: React.FC<MenuPanelProps> = ({
  mode, setMode, course, setCourse, speed, setSpeed,
  cpu, setCpu, laps, setLaps, c1, setC1, c2, setC2,
  cardsEnabled, setCardsEnabled, onStart, onStartCampaign,
}) => (
  <Overlay>
    <ResultTitle style={{ margin: 0, color: '#fbbf24', fontSize: '1.25rem' }}>
      🏎️ レースゲーム
    </ResultTitle>

    <ControlGroup style={{ padding: '0.25rem 0.5rem' }}>
      <Label style={{ fontSize: '0.8rem' }}>Mode</Label>
      <Btn $sel={mode === 'solo'} onClick={() => setMode('solo')} $color="#3b82f6">
        🏃ソロ
      </Btn>
      <Btn $sel={mode === '2p'} onClick={() => setMode('2p')} $color="#10b981">
        👫2人
      </Btn>
      <Btn $sel={mode === 'cpu'} onClick={() => setMode('cpu')} $color="#a855f7">
        🤖CPU
      </Btn>
    </ControlGroup>

    {mode === 'cpu' && (
      <ControlGroup style={{ padding: '0.25rem 0.5rem' }}>
        <Label style={{ fontSize: '0.8rem' }}>CPU Level</Label>
        {OPTIONS.cpu.map((c, i) => (
          <Btn key={i} $sel={cpu === i} onClick={() => setCpu(i)} $color="#f97316">
            {c.label.split(' ')[0]}
          </Btn>
        ))}
      </ControlGroup>
    )}

    <DrivingHint>車は自動で進む。曲がるだけ。内側ほど速い</DrivingHint>

    <ActionButton
      onClick={onStart}
      style={{
        marginTop: '0.25rem',
        padding: '0.65rem 2.5rem',
        background: 'linear-gradient(to right, #4ade80, #facc15)',
        color: '#000',
        fontSize: '1.15rem',
      }}
    >
      🏁 スタート!
    </ActionButton>

    {onStartCampaign && (
      <ActionButton
        onClick={onStartCampaign}
        style={{
          padding: '0.4rem 1.75rem',
          background: 'linear-gradient(to right, #FFD166, #E63946)',
          color: '#000',
          fontSize: '0.9rem',
          letterSpacing: '2px',
        }}
      >
        ▶ CAMPAIGN
      </ActionButton>
    )}

    <SettingsDetails>
      <summary>⚙️ 設定（コース・速さ・周回・色・カード）</summary>
      <div>
        <ControlGroup style={{ padding: '0.25rem 0.5rem' }}>
          <Label style={{ fontSize: '0.8rem' }}>P1 Color</Label>
          <div style={{ display: 'flex', gap: '4px' }}>
            {COLORS.car.map((c, i) => (
              <ColorBtn
                key={i}
                $color={c}
                $sel={c1 === i}
                onClick={() => setC1(i)}
                label={`P1 Color ${i + 1}`}
              />
            ))}
          </div>
        </ControlGroup>

        {mode !== 'solo' && (
          <ControlGroup style={{ padding: '0.25rem 0.5rem' }}>
            <Label style={{ fontSize: '0.8rem' }}>{mode === 'cpu' ? 'CPU' : 'P2'} Color</Label>
            <div style={{ display: 'flex', gap: '4px' }}>
              {COLORS.car.map((c, i) => (
                <ColorBtn
                  key={i}
                  $color={c}
                  $sel={c2 === i}
                  onClick={() => setC2(i)}
                  label={`P2 Color ${i + 1}`}
                />
              ))}
            </div>
          </ControlGroup>
        )}

        <ControlGroup
          style={{
            padding: '0.25rem 0.5rem',
            maxWidth: '800px',
            flexWrap: 'wrap',
            justifyContent: 'center',
          }}
        >
          <Label style={{ fontSize: '0.8rem' }}>Course</Label>
          {COURSES.map((c, i) => (
            <Button
              key={i}
              $active={course === i}
              onClick={() => setCourse(i)}
              $color="#eab308"
              style={{
                color: course === i ? '#000' : undefined,
                marginRight: '2px',
                padding: '0.25rem 0.5rem',
                fontSize: '0.75rem',
              }}
            >
              {c.name}
            </Button>
          ))}
        </ControlGroup>

        <ControlGroup style={{ padding: '0.25rem 0.5rem' }}>
          <Label style={{ fontSize: '0.8rem' }}>Speed</Label>
          {OPTIONS.speed.map((s, i) => (
            <Btn key={i} $sel={speed === i} onClick={() => setSpeed(i)} $color="#3b82f6">
              {s.label.split(' ')[0]}
            </Btn>
          ))}
        </ControlGroup>

        <ControlGroup style={{ padding: '0.25rem 0.5rem' }}>
          <Label style={{ fontSize: '0.8rem' }}>Laps</Label>
          {OPTIONS.laps.map(l => (
            <Btn key={l} $sel={laps === l} onClick={() => setLaps(l)} $color="#ec4899">
              {l}周
            </Btn>
          ))}
        </ControlGroup>

        {mode !== 'solo' && (
          <ControlGroup style={{ padding: '0.25rem 0.5rem' }}>
            <Label style={{ fontSize: '0.8rem' }}>Cards</Label>
            <Btn
              $sel={cardsEnabled}
              onClick={() => setCardsEnabled(true)}
              $color="#10b981"
            >
              ON
            </Btn>
            <Btn
              $sel={!cardsEnabled}
              onClick={() => setCardsEnabled(false)}
              $color="#ef4444"
            >
              OFF
            </Btn>
          </ControlGroup>
        )}
      </div>
    </SettingsDetails>

    <details style={{ marginTop: '0.75rem', textAlign: 'left', maxWidth: '400px', width: '100%' }}>
      <summary style={{ color: '#fbbf24', fontSize: '0.85rem', cursor: 'pointer', textAlign: 'center' }}>
        🎮 遊び方
      </summary>
      <div style={{
        color: '#d1d5db', fontSize: '0.7rem', lineHeight: '1.6',
        marginTop: '0.5rem', padding: '0.5rem 0.75rem',
        background: 'rgba(0,0,0,0.3)', borderRadius: '0.5rem',
      }}>
        <p>🏎️ <strong>ドリフト:</strong> Space/Shift+左右キーで横滑り走行。長く維持するほどブースト大! シティとスノーは路面が滑り、内側へ深く切り込める</p>
        <p>📱 <strong>タッチ:</strong> ◀ ▶ で曲がり、押しながら DRIFT でドリフト（離すと加速）。⏸ でポーズ。カードはタップで決定</p>
        <p>🌡️ <strong>HEAT:</strong> 壁ギリギリ走行や接近で蓄積→速度ブースト発動</p>
        <p>🃏 <strong>カード:</strong> ラップ完了時にカードを1枚選択。速度UP・防御・特殊効果。CPUはコースや順位に合うカードを選ぶ</p>
        <p>⭐ <strong>ハイライト:</strong> ドリフト・逆転・ニアミス等でスコアポイント獲得</p>
      </div>
    </details>
  </Overlay>
);
