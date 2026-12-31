import React from 'react';
import { CONFIG } from '../../domain/config';
import { speedDomain } from '../../domain/services/speed-service';

const { midFrom, highFrom } = CONFIG.speed;

/** 速度帯ごとの規則 */
const SPEED_RULES = [
  { name: 'LOW', range: `${midFrom}未満`, speed: 0, text: '小さい穴に落ちる。敵に弾かれる' },
  { name: 'MID', range: `${midFrom}以上`, speed: midFrom, text: `小さい穴を素通り。敵を倒せる（+${CONFIG.score.enemy}）` },
  { name: 'HIGH', range: `${highFrom}以上`, speed: highFrom, text: `坂の得点${speedDomain.getMultiplier(highFrom)}倍。敵に触れるとミス` },
] as const;

const OBSTACLE_RULES = [
  { mark: '★', color: '#ffe066', text: '進む向きと逆の矢印で踏ん張ると、速度が下がる（止まれない）' },
  { mark: '●', color: '#ff6666', text: '大きい穴・岩・赤い敵は、ジャンプで越える' },
  { mark: '●', color: '#b08cff', text: '紫の飛ぶ敵は、跳ばずに下をくぐる' },
  {
    mark: '★',
    color: '#ffcc00',
    text: `$ +${CONFIG.score.item} / ↺ 左右が逆になる / ⇡ 勝手に跳ぶ（${CONFIG.effect.duration / 60}秒）`,
  },
  {
    mark: '★',
    color: '#ffaa44',
    text: `速度${CONFIG.combo.minSpeed}以上で坂を続けて下るとコンボ（MID は${CONFIG.combo.maxMid}x、HIGH は${CONFIG.combo.maxHigh}xまで）`,
  },
] as const;

/** 遊び方（タイトルとポーズ中に出す） */
export const HowToPlay: React.FC<{ isMobile: boolean }> = ({ isMobile }) => (
  <section
    aria-label="遊び方"
    style={{
      boxSizing: 'border-box',
      width: 'calc(100% - 24px)',
      maxWidth: 360,
      padding: '10px 12px',
      background: 'rgba(0,150,200,0.12)',
      border: '1px solid rgba(0,200,255,0.25)',
      borderRadius: 8,
      color: '#cfe4f2',
      fontSize: 11,
      lineHeight: 1.5,
    }}
  >
    <div style={{ textAlign: 'center', fontSize: 12, marginBottom: 6 }}>
      {isMobile ? '◀ ▶ 移動 / ACCEL 加速 / JUMP ジャンプ' : '← → 移動 / Z 加速 / X ジャンプ / P ポーズ'}
    </div>
    {SPEED_RULES.map(({ name, range, speed, text }) => (
      <div key={name} style={{ display: 'flex', gap: 6 }}>
        <span style={{ flex: '0 0 78px', color: speedDomain.getColor(speed), fontWeight: 'bold' }}>
          {name} <span style={{ fontWeight: 'normal' }}>{range}</span>
        </span>
        <span>{text}</span>
      </div>
    ))}
    <div style={{ marginTop: 6 }}>
      {OBSTACLE_RULES.map(({ mark, color, text }) => (
        <div key={text} style={{ display: 'flex', gap: 6 }}>
          <span aria-hidden="true" style={{ color }}>{mark}</span>
          <span>{text}</span>
        </div>
      ))}
    </div>
  </section>
);
