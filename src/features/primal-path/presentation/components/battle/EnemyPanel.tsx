/**
 * 敵表示パネルコンポーネント
 * 敵スプライト、HP/ステータス、ダメージポップアップを表示
 */
import React, { useRef, useEffect } from 'react';
import type { Enemy } from '../../../domain/types/units';
import { TRAITS } from '../../../domain/constants/battle';
import { bossArmorMax } from '../../../domain/battle/boss-service';
import { drawEnemy, drawBurnFx } from '../../sprites';
import { HpBar } from '../shared/HpBar';
import { ArmorBreakBanner, CappedMark, GamePanel, EnemySprite, StatText, PopupContainer, PopupText } from '../../styles';
import type { PopupEntry } from './use-battle-popups';

export interface EnemyPanelProps {
  enemy: Enemy;
  boss: boolean;
  burn: number;
  turn: number;
  isHit: boolean;
  popups: PopupEntry[];
  /** 直前のターンに、1ターンの上限で止まったダメージ（通った量） */
  cappedDamage?: number;
  /** 装甲を割った直後か */
  isArmorBroken?: boolean;
}

/** ボスの装甲の残り。割れるまで本体の HP が減らないことを、HP の上に重ねて見せる */
const BossArmor: React.FC<{ enemy: Enemy }> = ({ enemy }) => {
  if (enemy.armor === undefined) return null;
  if (enemy.armor <= 0) return <div style={{ fontSize: 11, color: '#f0c040' }}>装甲なし: HP に直接通る</div>;
  return <HpBar value={enemy.armor} max={bossArmorMax(enemy)} variant="armor" label="🛡️ 装甲" />;
};

export const EnemyPanel: React.FC<EnemyPanelProps> = ({ enemy, boss, burn, turn, isHit, popups, cappedDamage, isArmorBroken }) => {
  const esprRef = useRef<HTMLCanvasElement>(null);
  const burnFrameRef = useRef(0);
  const trait = enemy.trait && TRAITS[enemy.trait];

  // 敵スプライト描画
  useEffect(() => {
    if (esprRef.current) {
      drawEnemy(esprRef.current, enemy.n, boss);
      if (burn) {
        const ctx = esprRef.current.getContext('2d');
        if (ctx) {
          burnFrameRef.current++;
          drawBurnFx(ctx, esprRef.current.width, esprRef.current.height, burnFrameRef.current);
        }
      }
    }
  }, [enemy.n, enemy.hp, enemy.mhp, boss, burn, turn]);

  return (
    <GamePanel style={{ position: 'relative' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
        <EnemySprite ref={esprRef} aria-hidden="true" $hit={isHit} $burn={!!burn} style={{
          width: boss ? 76 : 52, height: boss ? 76 : 52,
        }} />
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ fontSize: 12, color: boss ? '#ff6040' : '#f05050', marginBottom: 2 }}>
            {boss ? '👑 ' : ''}{enemy.elite ? '⭐精鋭 ' : ''}{enemy.n}{enemy.hp <= 0 ? ' 💀' : ''}
            {burn ? <span style={{ marginLeft: 4, fontSize: 13, animation: 'none' }}>🔥</span> : null}
            {cappedDamage !== undefined && <CappedMark title="1ターンに通るダメージの上限">上限 {cappedDamage}</CappedMark>}
          </div>
          <BossArmor enemy={enemy} />
          <HpBar value={enemy.hp} max={enemy.mhp} variant="eh" showPct />
          <StatText>ATK {enemy.atk} DEF {enemy.def} <span style={{ color: '#c0a040' }}>🦴{enemy.bone}</span></StatText>
          {trait && <div style={{ fontSize: 11, color: '#c0a080' }}>{trait.ic}{trait.nm}: {trait.desc}</div>}
        </div>
      </div>
      {isArmorBroken && <ArmorBreakBanner>装甲ブレイク！</ArmorBreakBanner>}
      <PopupContainer>
        {popups.map(p => (
          <PopupText key={p.id} style={{ left: `${p.x}%`, color: p.cl, fontSize: p.fs }}>{p.v}</PopupText>
        ))}
      </PopupContainer>
    </GamePanel>
  );
};
