// ============================================================================
// Deep Sea Interceptor - 敵描画コンポーネント
// ============================================================================

import React, { memo } from 'react';
import { COLOR_PALETTE } from '../../domain/constants';
import { isStaggered, isStaggerFrozen } from '../../domain/enemy';
import type { Enemy } from '../../domain/types';
import { getEnemyVisual, isEnemyTelegraphing, isEnemyHitFlashing, type EnemySilhouette } from '../../domain/enemy-visual';
import { neonGlow } from '../visuals';

/** ひるんだ直後に、上へのけぞる長さ */
const STAGGER_RECOIL = 14;

/** ひるんでいる間の見た目。連射が強く効く時間だと分かるように明るくする */
const STAGGER_FILTER = 'brightness(1.7) drop-shadow(0 0 14px #9df)';

/** ボスの名称マップ */
const BOSS_DISPLAY_NAMES: Record<string, string> = {
  boss: 'アンコウ・ガーディアン',
  boss1: 'アンコウ・ガーディアン',
  boss2: 'マインレイヤー',
  boss3: 'サーマルドラゴン',
  boss4: 'ルミナス・リヴァイアサン',
  boss5: 'アビサル・コア',
};

/** ボスタイプ別のSVG描画 */
function BossSvg({ enemy, color }: { enemy: Enemy; color: string }) {
  const s = enemy.size;
  const t = enemy.enemyType;

  // boss2: ウミウシ型（丸みのある体 + 突起）
  if (t === 'boss2') {
    return (
      <svg width={s} height={s} viewBox="0 0 40 40">
        <ellipse cx="20" cy="22" rx="17" ry="14" fill={color} opacity="0.9" />
        <ellipse cx="20" cy="22" rx="10" ry="8" fill="rgba(0,0,0,0.3)" />
        <circle cx="12" cy="14" r="3" fill="#c6c" opacity="0.8" />
        <circle cx="28" cy="14" r="3" fill="#c6c" opacity="0.8" />
        {/* 突起 */}
        <circle cx="8" cy="10" r="2.5" fill={color} opacity="0.7" />
        <circle cx="32" cy="10" r="2.5" fill={color} opacity="0.7" />
        <circle cx="20" cy="6" r="2" fill={color} opacity="0.7" />
      </svg>
    );
  }

  // boss3: チューブワーム集合体（複数の管状構造）
  if (t === 'boss3') {
    return (
      <svg width={s} height={s} viewBox="0 0 40 40">
        <ellipse cx="20" cy="20" rx="18" ry="16" fill={color} opacity="0.85" />
        {[10, 16, 22, 28].map(x => (
          <rect key={x} x={x - 2} y="6" width="4" height="18" rx="2" fill="#c44" opacity="0.6" />
        ))}
        <ellipse cx="20" cy="20" rx="10" ry="8" fill="rgba(0,0,0,0.3)" />
        <circle cx="14" cy="18" r="3" fill="#f84" opacity="0.8" />
        <circle cx="26" cy="18" r="3" fill="#f84" opacity="0.8" />
      </svg>
    );
  }

  // boss4: クラゲ集合体（半透明のドーム + 触手）
  if (t === 'boss4') {
    return (
      <svg width={s} height={s} viewBox="0 0 40 40">
        <ellipse cx="20" cy="16" rx="18" ry="12" fill={color} opacity="0.7" />
        <ellipse cx="20" cy="16" rx="12" ry="8" fill="rgba(100,150,255,0.3)" />
        <circle cx="14" cy="14" r="3" fill="#8af" opacity="0.9" />
        <circle cx="26" cy="14" r="3" fill="#8af" opacity="0.9" />
        {/* 触手 */}
        {[8, 14, 20, 26, 32].map(x => (
          <path
            key={x}
            d={`M${x} 26 Q${x + 2} 34 ${x - 1} 40`}
            stroke={color}
            strokeWidth="2"
            fill="none"
            opacity="0.5"
          />
        ))}
      </svg>
    );
  }

  // boss5: アビサル・コア（3段階変形）
  if (t === 'boss5') {
    const phase = enemy.bossPhase || 1;
    const isOpen = enemy.shellOpen ?? false;

    // 第3形態「暴走コア」: 赤発光・小型コア・回転放射線
    if (phase === 3) {
      const hpRatio = enemy.maxHp > 0 ? enemy.hp / enemy.maxHp : 1;
      const pulseOpacity = hpRatio < 0.15 ? 0.6 : 0.9;
      return (
        <svg width={s} height={s} viewBox="0 0 40 40">
          <circle cx="20" cy="20" r="12" fill="#ff2a2a" opacity={pulseOpacity}>
            <animate attributeName="r" values="12;14;12" dur="0.4s" repeatCount="indefinite" />
          </circle>
          <circle cx="20" cy="20" r="7" fill="#ff6644" opacity="0.8">
            <animate attributeName="opacity" values="0.8;0.4;0.8" dur="0.3s" repeatCount="indefinite" />
          </circle>
          <circle cx="20" cy="20" r="3" fill="#fff" opacity="0.9" />
          {/* 激しく回転する放射線 */}
          {[0, 30, 60, 90, 120, 150, 180, 210, 240, 270, 300, 330].map(deg => (
            <line
              key={deg}
              x1="20" y1="20"
              x2={20 + Math.cos((deg * Math.PI) / 180) * 18}
              y2={20 + Math.sin((deg * Math.PI) / 180) * 18}
              stroke="#ff4444" strokeWidth="1.5" opacity="0.6"
            >
              <animate attributeName="opacity" values="0.6;0.2;0.6" dur="0.2s" begin={`${deg / 360}s`} repeatCount="indefinite" />
            </line>
          ))}
        </svg>
      );
    }

    // 第2形態「内核露出」: オレンジ系・触手・パルスアニメ
    if (phase === 2) {
      return (
        <svg width={s} height={s} viewBox="0 0 40 40">
          <circle cx="20" cy="20" r="16" fill="#cc6620" opacity="0.85" />
          <circle cx="20" cy="20" r="9" fill="#ff8830" opacity="0.6">
            <animate attributeName="r" values="9;11;9" dur="0.8s" repeatCount="indefinite" />
          </circle>
          <circle cx="20" cy="20" r="5" fill="#ffcc44" opacity="0.9">
            <animate attributeName="opacity" values="0.9;0.5;0.9" dur="0.6s" repeatCount="indefinite" />
          </circle>
          {/* 触手状の付属物 */}
          {[0, 72, 144, 216, 288].map(deg => (
            <path
              key={deg}
              d={`M${20 + Math.cos((deg * Math.PI) / 180) * 14} ${20 + Math.sin((deg * Math.PI) / 180) * 14} Q${20 + Math.cos(((deg + 20) * Math.PI) / 180) * 22} ${20 + Math.sin(((deg + 20) * Math.PI) / 180) * 22} ${20 + Math.cos(((deg + 40) * Math.PI) / 180) * 18} ${20 + Math.sin(((deg + 40) * Math.PI) / 180) * 18}`}
              stroke="#ffaa44" strokeWidth="1.5" fill="none" opacity="0.5"
            />
          ))}
          <circle cx="15" cy="16" r="3" fill="#ffdd66" opacity="0.8" />
          <circle cx="25" cy="16" r="3" fill="#ffdd66" opacity="0.8" />
        </svg>
      );
    }

    // 第1形態「外殻」: 青系、閉/開で色と構造が変化
    const shellColor = isOpen ? '#2a8a8a' : '#2a3a6a';
    const coreVisible = isOpen;
    const lineWidth = isOpen ? 2 : 1;
    const lineColor = isOpen ? '#44ffcc' : '#4466aa';
    return (
      <svg width={s} height={s} viewBox="0 0 40 40">
        <circle cx="20" cy="20" r="18" fill={shellColor} opacity="0.85" />
        {isOpen && (
          <>
            {/* 外殻が割れる表現 */}
            <path d="M 20 2 L 18 10 L 22 10 Z" fill="#0a1a2a" opacity="0.6" />
            <path d="M 38 20 L 30 18 L 30 22 Z" fill="#0a1a2a" opacity="0.6" />
            <path d="M 20 38 L 18 30 L 22 30 Z" fill="#0a1a2a" opacity="0.6" />
            <path d="M 2 20 L 10 18 L 10 22 Z" fill="#0a1a2a" opacity="0.6" />
          </>
        )}
        <circle cx="20" cy="20" r="10" fill={coreVisible ? 'rgba(40,200,200,0.5)' : 'rgba(40,60,120,0.4)'} />
        {coreVisible && (
          <circle cx="20" cy="20" r="5" fill="#44ffcc" opacity="0.9">
            <animate attributeName="opacity" values="0.9;0.5;0.9" dur="0.5s" repeatCount="indefinite" />
          </circle>
        )}
        {!coreVisible && <circle cx="20" cy="20" r="5" fill="#4466aa" opacity="0.5" />}
        {/* 放射状の線 */}
        {[0, 45, 90, 135, 180, 225, 270, 315].map(deg => (
          <line
            key={deg}
            x1="20" y1="20"
            x2={20 + Math.cos((deg * Math.PI) / 180) * 16}
            y2={20 + Math.sin((deg * Math.PI) / 180) * 16}
            stroke={lineColor} strokeWidth={lineWidth}
            opacity={isOpen ? 0.7 : 0.4}
          />
        ))}
        <circle cx="15" cy="16" r="3" fill={isOpen ? '#44ffcc' : '#6688cc'} opacity="0.8" />
        <circle cx="25" cy="16" r="3" fill={isOpen ? '#44ffcc' : '#6688cc'} opacity="0.8" />
      </svg>
    );
  }

  // boss / boss1: アンコウ（デフォルト）
  return (
    <svg width={s} height={s} viewBox="0 0 40 40">
      <ellipse cx="20" cy="20" rx="18" ry="16" fill={color} opacity="0.9" />
      <ellipse cx="20" cy="20" rx="12" ry="10" fill="rgba(0,0,0,0.4)" />
      <circle cx="13" cy="15" r="4" fill="#f66" opacity="0.8" />
      <circle cx="27" cy="15" r="4" fill="#f66" opacity="0.8" />
      {/* 提灯（アンコウの特徴） */}
      <line x1="20" y1="4" x2="20" y2="10" stroke={color} strokeWidth="2" opacity="0.7" />
      <circle cx="20" cy="3" r="3" fill="#ff8" opacity="0.8" />
      {[0, 1, 2, 3].map(i => (
        <path
          key={i}
          d={`M${8 + i * 8} 34 Q${10 + i * 8} 42 ${6 + i * 9} 48`}
          stroke={color}
          strokeWidth="2.5"
          fill="none"
          opacity="0.6"
        />
      ))}
    </svg>
  );
}

/** ミッドボスの SVG 描画 */
function MidbossSvg({ enemy, color }: { enemy: Enemy; color: string }) {
  const s = enemy.size;
  const t = enemy.enemyType;

  if (t === 'midboss2') {
    // 双子エイ
    return (
      <svg width={s} height={s} viewBox="0 0 40 40">
        <ellipse cx="12" cy="20" rx="10" ry="8" fill={color} opacity="0.85" />
        <ellipse cx="28" cy="20" rx="10" ry="8" fill={color} opacity="0.85" />
        <circle cx="10" cy="18" r="2" fill="#6cf" opacity="0.9" />
        <circle cx="26" cy="18" r="2" fill="#6cf" opacity="0.9" />
      </svg>
    );
  }
  if (t === 'midboss3') {
    // 溶岩カメ
    return (
      <svg width={s} height={s} viewBox="0 0 40 40">
        <ellipse cx="20" cy="22" rx="16" ry="12" fill={color} opacity="0.9" />
        <ellipse cx="20" cy="22" rx="10" ry="7" fill="#a64" opacity="0.6" />
        <circle cx="14" cy="18" r="2.5" fill="#f84" opacity="0.8" />
        <circle cx="26" cy="18" r="2.5" fill="#f84" opacity="0.8" />
      </svg>
    );
  }
  if (t === 'midboss4') {
    // 発光イカ
    return (
      <svg width={s} height={s} viewBox="0 0 40 40">
        <ellipse cx="20" cy="16" rx="12" ry="10" fill={color} opacity="0.75" />
        <circle cx="16" cy="14" r="2.5" fill="#adf" opacity="0.9" />
        <circle cx="24" cy="14" r="2.5" fill="#adf" opacity="0.9" />
        {[12, 16, 20, 24, 28].map(x => (
          <line key={x} x1={x} y1="26" x2={x + (Math.random() - 0.5) * 4} y2="38" stroke={color} strokeWidth="1.5" opacity="0.5" />
        ))}
      </svg>
    );
  }
  if (t === 'midboss5') {
    // 深海サメ
    return (
      <svg width={s} height={s} viewBox="0 0 40 40">
        <ellipse cx="20" cy="20" rx="18" ry="10" fill={color} opacity="0.9" />
        <polygon points="20,4 16,14 24,14" fill={color} opacity="0.7" />
        <circle cx="12" cy="18" r="2.5" fill="#f44" opacity="0.8" />
        <circle cx="28" cy="18" r="2.5" fill="#f44" opacity="0.8" />
      </svg>
    );
  }
  // midboss1: ヤドカリ（デフォルト）
  return (
    <svg width={s} height={s} viewBox="0 0 40 40">
      <ellipse cx="20" cy="22" rx="14" ry="12" fill={color} opacity="0.9" />
      <ellipse cx="20" cy="12" rx="10" ry="8" fill="#a86" opacity="0.6" />
      <circle cx="15" cy="18" r="2.5" fill="#f66" opacity="0.8" />
      <circle cx="25" cy="18" r="2.5" fill="#f66" opacity="0.8" />
    </svg>
  );
}

/** 機雷の SVG 描画 */
function MineSvg({ size, color }: { size: number; color: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 40 40">
      <circle cx="20" cy="20" r="14" fill={color} opacity="0.8" />
      <circle cx="20" cy="20" r="6" fill="#f44" opacity="0.6" />
      {[0, 60, 120, 180, 240, 300].map(deg => (
        <circle
          key={deg}
          cx={20 + Math.cos((deg * Math.PI) / 180) * 14}
          cy={20 + Math.sin((deg * Math.PI) / 180) * 14}
          r="3"
          fill="#ff8"
          opacity="0.7"
        />
      ))}
    </svg>
  );
}

/** 通常敵の型別シルエット（viewBox 0 0 40 40 内に描画） */
function RegularEnemySilhouette({
  silhouette,
  color,
  telegraphing,
}: {
  silhouette: EnemySilhouette;
  color: string;
  telegraphing: boolean;
}) {
  if (silhouette === 'jellyfish') {
    // クラゲ: 半透明ドーム＋触手
    return (
      <>
        <ellipse cx="20" cy="15" rx="13" ry="10" fill={color} opacity="0.85" />
        <ellipse cx="20" cy="13" rx="8" ry="6" fill="rgba(255,255,255,0.25)" />
        {[10, 15, 20, 25, 30].map(x => (
          <path key={x} d={`M${x} 23 Q${x + 1} 32 ${x - 1} 38`} stroke={color} strokeWidth="2" fill="none" opacity="0.55" />
        ))}
        <circle cx="16" cy="14" r="1.6" fill="#fff" opacity="0.8" />
        <circle cx="24" cy="14" r="1.6" fill="#fff" opacity="0.8" />
      </>
    );
  }
  if (silhouette === 'dart') {
    // 深海ダーツ: 下向きの鋭い矢尻
    return (
      <>
        <path d="M20 37 L11 12 L20 18 L29 12 Z" fill={color} opacity="0.9" />
        <path d="M20 30 L16 16 L20 19 L24 16 Z" fill="rgba(255,255,255,0.3)" />
        <circle cx="17" cy="15" r="1.5" fill="#fff" opacity="0.85" />
        <circle cx="23" cy="15" r="1.5" fill="#fff" opacity="0.85" />
      </>
    );
  }
  if (silhouette === 'angler') {
    // 提灯アンコウ: 丸い体＋発光ルアー（予兆時に強く光る）＋口
    const lureRadius = telegraphing ? 4 : 2.2;
    return (
      <>
        <ellipse cx="20" cy="23" rx="14" ry="12" fill={color} opacity="0.9" />
        <line x1="20" y1="11" x2="20" y2="5" stroke={color} strokeWidth="2" opacity="0.8" />
        {telegraphing && (
          <circle data-testid="enemy-telegraph" cx="20" cy="4" r={lureRadius + 3} fill="#fff3b0" opacity="0.5">
            <animate attributeName="opacity" values="0.5;0.15;0.5" dur="0.3s" repeatCount="indefinite" />
          </circle>
        )}
        <circle cx="20" cy="4" r={lureRadius} fill="#ffec8a" opacity="0.95" />
        <path d="M12 27 Q20 33 28 27" stroke="#2a0a1a" strokeWidth="1.5" fill="none" opacity="0.6" />
        <circle cx="14" cy="20" r="2.4" fill="#fff" opacity="0.85" />
        <circle cx="26" cy="20" r="2.4" fill="#fff" opacity="0.85" />
      </>
    );
  }
  // shell: 甲殻ユニット（六角の装甲＋プレート線）
  return (
    <>
      <polygon points="20,6 32,14 32,28 20,36 8,28 8,14" fill={color} opacity="0.9" />
      <polygon points="20,12 27,16 27,26 20,30 13,26 13,16" fill="rgba(0,0,0,0.25)" />
      <line x1="8" y1="21" x2="32" y2="21" stroke="rgba(255,255,255,0.25)" strokeWidth="1" />
      <circle cx="16" cy="18" r="2" fill="#fff" opacity="0.8" />
      <circle cx="24" cy="18" r="2" fill="#fff" opacity="0.8" />
    </>
  );
}

interface EnemySpriteProps {
  enemy: Enemy;
  /** ゲームの中の時刻 */
  now: number;
}

/** 通常敵4種の SVG（型別シルエット＋ネオン発光＋危険リング＋発射予兆） */
function RegularEnemySvg({ enemy, now }: EnemySpriteProps) {
  const visual = getEnemyVisual(enemy.enemyType);
  if (!visual) {
    // 想定外の通常敵: 従来の汎用描画にフォールバック
    const fallbackColor = COLOR_PALETTE.enemy[enemy.enemyType] || COLOR_PALETTE.enemy.basic;
    return (
      <svg width={enemy.size} height={enemy.size} viewBox="0 0 40 40">
        <ellipse cx="20" cy="20" rx="16" ry="14" fill={fallbackColor} opacity="0.9" />
        <circle cx="13" cy="15" r="3" fill="#f66" opacity="0.8" />
        <circle cx="27" cy="15" r="3" fill="#f66" opacity="0.8" />
      </svg>
    );
  }
  const telegraphing = isEnemyTelegraphing(enemy, now);
  const isHighDanger = visual.danger === 'high';
  return (
    <svg
      width={enemy.size}
      height={enemy.size}
      viewBox="0 0 40 40"
      style={{ filter: neonGlow(visual.glowColor, isHighDanger ? 'strong' : 'soft') }}
      data-testid={`enemy-silhouette-${visual.silhouette}`}
    >
      {isHighDanger && (
        <circle data-testid="enemy-danger-ring" cx="20" cy="20" r="19" fill="none" stroke={visual.glowColor} strokeWidth="1" opacity="0.5">
          <animate attributeName="opacity" values="0.5;0.15;0.5" dur="0.6s" repeatCount="indefinite" />
        </circle>
      )}
      <RegularEnemySilhouette silhouette={visual.silhouette} color={visual.glowColor} telegraphing={telegraphing} />
      {isEnemyHitFlashing(enemy, now) && (
        <ellipse data-testid="enemy-hit-flash" cx="20" cy="20" rx="18" ry="16" fill="#ffffff" opacity="0.65" />
      )}
    </svg>
  );
}

/** 敵キャラクターのスプライト */
const EnemySprite = memo(function EnemySprite({ enemy, now }: EnemySpriteProps) {
  const color = COLOR_PALETTE.enemy[enemy.enemyType] || COLOR_PALETTE.enemy.basic;
  const isBoss = enemy.enemyType === 'boss' || enemy.enemyType.startsWith('boss');
  const isMidboss = enemy.enemyType.startsWith('midboss');
  const isMine = enemy.enemyType === 'mine';

  const staggered = isStaggered(enemy, now);
  const recoil = isStaggerFrozen(enemy, now) ? STAGGER_RECOIL : 0;

  return (
    <div
      data-staggered={staggered || undefined}
      style={{
        position: 'absolute',
        left: enemy.x - enemy.size / 2,
        top: enemy.y - enemy.size / 2 - recoil,
        ...(staggered && { filter: STAGGER_FILTER }),
      }}
    >
      {isBoss ? (
        <BossSvg enemy={enemy} color={color} />
      ) : isMidboss ? (
        <MidbossSvg enemy={enemy} color={color} />
      ) : isMine ? (
        <MineSvg size={enemy.size} color={color} />
      ) : (
        <RegularEnemySvg enemy={enemy} now={now} />
      )}
    </div>
  );
});

export { BOSS_DISPLAY_NAMES };
export default EnemySprite;
