import React from 'react';
import { CONFIG } from '../../domain/config';
import { RAMP_TYPE, OBSTACLE_TYPE } from '../../domain/constants';
import { collisionDomain } from '../../domain/services/collision-service';
import { geometryDomain } from '../../domain/services/geometry-service';
import { speedDomain } from '../../domain/services/speed-service';
import type { Squash } from '../../domain/services/squash-stretch-service';
import {
  DeathState,
  Obstacle,
  Particle,
  Player,
  Ramp,
} from '../../domain/types';

// ===== 視覚効果定数 =====
/** プレイヤーグロー: ぼかし半径（px）*/
const PLAYER_GLOW_BLUR = 4;
/** 危険障害物（岩・穴）縁取りグローの強さ */
const DANGER_GLOW_BLUR = 3;
/** アイテム（スコア・強制ジャンプ）金色グロー強さ */
const ITEM_GLOW_BLUR = 4;
/** 敵グロー強さ */
const ENEMY_GLOW_BLUR = 3;
/** ランプエッジハイライト透明度 */
const RAMP_HIGHLIGHT_OPACITY = 0.35;

// ===== SVG filter 定義コンポーネント =====

/** エンティティ共通の SVG filter 定義（PlayScreen の SVG 直下に1回だけ描画する） */
export const EntityFilterDefs: React.FC = () => (
  <defs>
    {/* プレイヤーグロー: 淡い発光効果 */}
    <filter id="playerGlow" x="-50%" y="-50%" width="200%" height="200%">
      <feGaussianBlur stdDeviation={PLAYER_GLOW_BLUR} result="blur" />
      <feMerge>
        <feMergeNode in="blur" />
        <feMergeNode in="SourceGraphic" />
      </feMerge>
    </filter>
    {/* 危険障害物グロー: 赤い発光 */}
    <filter id="dangerGlow" x="-60%" y="-60%" width="220%" height="220%">
      <feGaussianBlur stdDeviation={DANGER_GLOW_BLUR} result="blur" />
      <feMerge>
        <feMergeNode in="blur" />
        <feMergeNode in="SourceGraphic" />
      </feMerge>
    </filter>
    {/* アイテムグロー: 金色の発光 */}
    <filter id="itemGlow" x="-60%" y="-60%" width="220%" height="220%">
      <feGaussianBlur stdDeviation={ITEM_GLOW_BLUR} result="blur" />
      <feMerge>
        <feMergeNode in="blur" />
        <feMergeNode in="SourceGraphic" />
      </feMerge>
    </filter>
    {/* 敵グロー */}
    <filter id="enemyGlow" x="-50%" y="-50%" width="200%" height="200%">
      <feGaussianBlur stdDeviation={ENEMY_GLOW_BLUR} result="blur" />
      <feMerge>
        <feMergeNode in="blur" />
        <feMergeNode in="SourceGraphic" />
      </feMerge>
    </filter>
  </defs>
);

// ===== 障害物の個別レンダラー =====

const obstacleRenderers: Record<Obstacle['t'], React.FC<{ ox: number; oy: number; frame: number; obs: Obstacle }>> = {
  [OBSTACLE_TYPE.HOLE_S]: ({ ox, oy }) => (
    // 危険: 赤系の縁取り発光で視認性を高める
    <g filter="url(#dangerGlow)">
      <ellipse cx={ox} cy={oy + 2} rx="28" ry="8" fill="#000" />
      {/* グロー用の赤い縁取り層（半透明で重ねる） */}
      <ellipse cx={ox} cy={oy} rx="28" ry="8" fill="rgba(255,60,60,0.18)" />
      <ellipse
        cx={ox}
        cy={oy}
        rx="26"
        ry="7"
        fill="none"
        stroke="#ff6666"
        strokeWidth="2"
        strokeDasharray="4,2"
      />
    </g>
  ),
  [OBSTACLE_TYPE.HOLE_L]: ({ ox, oy }) => (
    // 危険（大）: 強い赤グロー
    <g filter="url(#dangerGlow)">
      <ellipse cx={ox} cy={oy + 2} rx="50" ry="10" fill="#000" />
      <ellipse cx={ox} cy={oy} rx="50" ry="10" fill="rgba(255,30,30,0.2)" />
      <ellipse cx={ox} cy={oy} rx="48" ry="9" fill="none" stroke="#ff2222" strokeWidth="3" />
      <text x={ox} y={oy + 4} textAnchor="middle" fill="#ff4444" fontSize="8" fontWeight="bold">
        DANGER
      </text>
    </g>
  ),
  [OBSTACLE_TYPE.ROCK]: ({ ox, oy }) => (
    // 危険（岩）: 赤い縁取り発光
    <g filter="url(#dangerGlow)">
      {/* 岩のグラデーション（上面が明るく、立体感） */}
      <polygon
        points={`${ox},${oy - 22} ${ox + 16},${oy + 4} ${ox - 16},${oy + 4}`}
        fill="#445"
        stroke="#778"
        strokeWidth="2"
      />
      {/* 上面ハイライト */}
      <polygon
        points={`${ox},${oy - 22} ${ox + 8},${oy - 9} ${ox - 8},${oy - 9}`}
        fill="rgba(180,190,210,0.22)"
      />
      <line x1={ox - 8} y1={oy - 8} x2={ox + 8} y2={oy + 2} stroke="#ff4444" strokeWidth="2" />
      <line x1={ox + 8} y1={oy - 8} x2={ox - 8} y2={oy + 2} stroke="#ff4444" strokeWidth="2" />
    </g>
  ),
  [OBSTACLE_TYPE.ENEMY]: ({ ox, oy, frame, obs }) => {
    const { dx, dy } = geometryDomain.getObstacleOffset(obs, frame);
    return (
      // 敵: 赤系グロー（危険の意味づけ）
      <g transform={`translate(${dx}, ${dy})`} filter="url(#enemyGlow)">
        <ellipse cx={ox} cy={oy - 8} rx="16" ry="14" fill="#ee4444" stroke="#ffaaaa" strokeWidth="2" />
        {/* 体上面ハイライト（立体感） */}
        <ellipse cx={ox} cy={oy - 13} rx="9" ry="5" fill="rgba(255,200,200,0.25)" />
        <circle cx={ox - 5} cy={oy - 11} r="4" fill="#fff" />
        <circle cx={ox + 5} cy={oy - 11} r="4" fill="#fff" />
        <circle cx={ox - 4} cy={oy - 10} r="2" fill="#222" />
        <circle cx={ox + 6} cy={oy - 10} r="2" fill="#222" />
      </g>
    );
  },
  [OBSTACLE_TYPE.ENEMY_V]: ({ ox, oy, frame, obs }) => {
    const { dx, dy } = geometryDomain.getObstacleOffset(obs, frame);
    const wing = Math.sin(frame * 0.4) * 14;
    return (
      <>
        {/* 自分の坂へ下ろす点線と影: 1段上の坂の敵に見えないようにし、下をくぐれることを示す */}
        <line x1={ox + dx} y1={oy + dy} x2={ox + dx} y2={oy} stroke="#d5c8ff" strokeWidth="1.5" strokeDasharray="3,3" opacity="0.8" />
        <ellipse cx={ox + dx} cy={oy} rx="13" ry="3.5" fill="rgba(0,0,0,0.55)" stroke="#bbaaff" strokeWidth="1" />
        {/* 飛行敵: 紫系グロー。下端が当たり判定の高さ（dy）に来る */}
        <g transform={`translate(${dx}, ${dy})`} filter="url(#enemyGlow)">
          <polygon
            points={`${ox - 24},${oy - 14} ${ox - 8},${oy - 5} ${ox - 8},${oy - 13}`}
            fill="#a070ff"
            stroke="#d5c8ff"
            strokeWidth="1"
            transform={`rotate(${wing}, ${ox - 8}, ${oy - 9})`}
          />
          <polygon
            points={`${ox + 24},${oy - 14} ${ox + 8},${oy - 5} ${ox + 8},${oy - 13}`}
            fill="#a070ff"
            stroke="#d5c8ff"
            strokeWidth="1"
            transform={`rotate(${-wing}, ${ox + 8}, ${oy - 9})`}
          />
          <ellipse cx={ox} cy={oy - 9} rx="12" ry="9" fill="#8844ee" stroke="#d5c8ff" strokeWidth="2" />
          <circle cx={ox - 4} cy={oy - 10} r="3" fill="#fff" />
          <circle cx={ox + 4} cy={oy - 10} r="3" fill="#fff" />
        </g>
      </>
    );
  },
  [OBSTACLE_TYPE.SCORE]: ({ ox, oy, frame }) => {
    const pulse = 1 + Math.sin(frame * 0.2) * 0.12;
    return (
      // アイテム: 金色グロー（実績/報酬の意味づけ）
      <g transform={`translate(${ox}, ${oy - 10}) scale(${pulse})`} filter="url(#itemGlow)">
        {/* 外側の金色グロー層 */}
        <circle cx={0} cy={0} r="16" fill="rgba(255,204,0,0.2)" />
        <circle cx={0} cy={0} r="12" fill="#ffcc00" stroke="#fff" strokeWidth="2" />
        {/* 上面ハイライト */}
        <ellipse cx={0} cy={-4} rx="6" ry="3" fill="rgba(255,255,180,0.45)" />
        <text x={0} y={5} textAnchor="middle" fill="#885500" fontSize="14" fontWeight="bold">
          $
        </text>
      </g>
    );
  },
  [OBSTACLE_TYPE.REVERSE]: ({ ox, oy }) => (
    // 特殊アイテム: 紫系グロー（情報の意味づけ）
    <g filter="url(#itemGlow)">
      <rect x={ox - 11} y={oy - 22} width="22" height="22" fill="#9944ff" stroke="#ddaaff" strokeWidth="2" rx="4" />
      {/* 上面ハイライト */}
      <rect x={ox - 9} y={oy - 20} width="18" height="6" fill="rgba(220,200,255,0.3)" rx="2" />
      <text x={ox} y={oy - 7} textAnchor="middle" fill="#fff" fontSize="14">
        ↺
      </text>
    </g>
  ),
  [OBSTACLE_TYPE.FORCE_JUMP]: ({ ox, oy }) => (
    // 強制ジャンプ: 青系グロー（情報=青の意味づけ）
    <g filter="url(#itemGlow)">
      <rect x={ox - 11} y={oy - 22} width="22" height="22" fill="#4499ff" stroke="#aaddff" strokeWidth="2" rx="4" />
      {/* 上面ハイライト */}
      <rect x={ox - 9} y={oy - 20} width="18" height="6" fill="rgba(180,230,255,0.35)" rx="2" />
      <text x={ox} y={oy - 6} textAnchor="middle" fill="#fff" fontSize="16">
        ⇡
      </text>
    </g>
  ),
  [OBSTACLE_TYPE.TAKEN]: () => <></>,
  [OBSTACLE_TYPE.DEAD]: () => <></>,
};

// ===== 障害物の描画コンポーネント =====
export const ObstacleRenderer: React.FC<{ obs: Obstacle; ox: number; oy: number; frame: number }> = ({
  obs,
  ox,
  oy,
  frame,
}) => {
  if (!collisionDomain.isActive(obs)) return <></>;
  const Renderer = obstacleRenderers[obs.t];
  if (!Renderer) return <></>;
  // フィルタ定義は PlayScreen の SVG 直下で一元管理するため、ここでは描画しない
  return <Renderer ox={ox} oy={oy} frame={frame} obs={obs} />;
};

// ===== ランプの描画コンポーネント =====
export const RampRenderer: React.FC<{
  ramp: Ramp;
  index: number;
  camY: number;
  frame: number;
  width: number;
  height: number;
  transitionEffect: number;
}> = React.memo(({ ramp, index, camY, frame, width, height, transitionEffect }) => {
  const ry = index * CONFIG.ramp.height - camY;
  if (!geometryDomain.isInViewport(ry, CONFIG.ramp.height, CONFIG.screen.height)) return <></>;
  const geo = geometryDomain.getRampGeometry(ramp, width, height);
  const { lx, rx, ty, by, midY } = geo;
  const colors = geometryDomain.getRampColor(index);
  const gradId = `rg${index}`;
  // エッジハイライト用グラデーション ID（上端の明るいストライプ）
  const edgeHighlightId = `reh${index}`;
  const flash = transitionEffect > 0 ? transitionEffect * 0.3 : 0;
  const pts =
    ramp.type === RAMP_TYPE.V_SHAPE
      ? `${lx},${ry + ty} ${(lx + rx) / 2},${ry + (midY ?? 0)} ${rx},${ry + by} ${rx},${
          ry + height + 5
        } ${lx},${ry + height + 5}`
      : `${lx},${ry + ty} ${rx},${ry + by} ${rx},${ry + height + 5} ${lx},${ry + height + 5}`;
  const line =
    ramp.type === RAMP_TYPE.V_SHAPE
      ? `M${lx},${ry + ty} L${(lx + rx) / 2},${ry + (midY ?? 0)} L${rx},${ry + by}`
      : `M${lx},${ry + ty} L${rx},${ry + by}`;
  return (
    <g>
      <defs>
        {/* ランプ面のグラデーション（上から下へ暗くなる） */}
        <linearGradient id={gradId} x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor={ramp.isGoal ? '#22ff88' : colors.base[0]} />
          <stop offset="100%" stopColor={ramp.isGoal ? '#118844' : colors.base[1]} />
        </linearGradient>
        {/* エッジハイライト用グラデーション（上部に淡い光） */}
        <linearGradient id={edgeHighlightId} x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor="#fff" stopOpacity={RAMP_HIGHLIGHT_OPACITY} />
          <stop offset="40%" stopColor="#fff" stopOpacity="0" />
        </linearGradient>
      </defs>
      {/* ランプ本体（グラデーション塗り） */}
      <polygon points={pts} fill={`url(#${gradId})`} />
      {/* エッジハイライト（上端の明るいライン: 奥行き感） */}
      <polygon points={pts} fill={`url(#${edgeHighlightId})`} />
      {flash > 0 ? <polygon points={pts} fill="#fff" opacity={flash} /> : undefined}
      {/* 傾斜エッジ（既存ストローク） */}
      <path
        d={line}
        fill="none"
        stroke={ramp.isGoal ? '#88ffbb' : colors.stroke}
        strokeWidth="3"
      />
      {/* エッジハイライトライン（ストロークの内側に重ねる薄い白線） */}
      <path
        d={line}
        fill="none"
        stroke="rgba(255,255,255,0.4)"
        strokeWidth="1.5"
      />
      {ramp.obs.map((obstacle, obsIndex) => {
        const ox = geometryDomain.getObstacleX(obstacle, ramp, width);
        const oy = ry + geometryDomain.getSlopeY(ox, geo, ramp.type);
        return <ObstacleRenderer key={obsIndex} obs={obstacle} ox={ox} oy={oy} frame={frame} />;
      })}
      {ramp.isGoal ? (
        <g>
          <rect
            x={width / 2 - 50}
            y={ry + height / 2 - 15}
            width="100"
            height="30"
            fill="rgba(0,255,100,0.4)"
            rx="6"
            stroke="#fff"
            strokeWidth="2"
          />
          <text x={width / 2} y={ry + height / 2 + 6} textAnchor="middle" fill="#fff" fontSize="18" fontWeight="bold">
            GOAL
          </text>
        </g>
      ) : undefined}
    </g>
  );
}) as React.FC<{
  ramp: Ramp;
  index: number;
  camY: number;
  frame: number;
  width: number;
  height: number;
  transitionEffect: number;
}>;
RampRenderer.displayName = 'RampRenderer';

// ===== プレイヤーの描画コンポーネント =====
export const PlayerRenderer: React.FC<{
  player: Player;
  ramp: Ramp | undefined;
  camY: number;
  speed: number;
  death: DeathState | undefined;
  width: number;
  height: number;
  jetParticles: Particle[];
  dangerLevel: number;
  /** スクワッシュ＆ストレッチ変形スケール（省略時は {scaleX:1, scaleY:1}） */
  squash?: Squash;
}> = ({ player, ramp, camY, speed, death, width, height, jetParticles, dangerLevel, squash }) => {
  // squash が未指定の場合はデフォルト値（変形なし）を使用
  const { scaleX: sqX, scaleY: sqY } = squash ?? { scaleX: 1, scaleY: 1 };
  if (!ramp) return <></>;
  const { width: playerWidth, height: playerHeight } = CONFIG.player;
  const ry = player.ramp * CONFIG.ramp.height - camY;
  const geo = geometryDomain.getRampGeometry(ramp, width, height);
  const slopeY = geometryDomain.getSlopeY(player.x, geo, ramp.type);
  const py = ry + slopeY + player.y - playerHeight;
  const px = player.x;
  const color = speedDomain.getColor(speed);
  // プレイヤー本体グラデーション ID（速度に応じた色を維持しつつ立体感）
  const bodyGradId = 'playerBodyGrad';
  if (death) {
    const { frame: df, fast, type } = death;
    const dy = type === 'fall' ? df * 10 : -df * 4;
    const rot = df * (fast ? 35 : 12);
    const sc = Math.max(0.2, 1 - df * 0.025);
    return (
      <g
        transform={`translate(${px}, ${py + playerHeight / 2 + dy}) rotate(${rot}) scale(${sc})`}
        opacity={Math.max(0, 1 - df * 0.025)}
      >
        <rect x={-playerWidth / 2} y={-playerHeight / 2} width={playerWidth} height={playerHeight} fill="#ff4444" rx="4" />
      </g>
    );
  }
  const tilt = ramp.dir * 15 + player.vx * 3;
  const jet = speedDomain.getNormalized(speed);
  const scared = dangerLevel > 0.7;
  return (
    // プレイヤー中心基準でスクワッシュ＆ストレッチ変形を適用
    <g transform={`translate(${px}, ${py + playerHeight / 2}) rotate(${tilt}) scale(${sqX}, ${sqY})`}>
      {/* ボディグラデーション（速度色を基準にした立体感: 上が明るく、下が暗い） */}
      {/* playerGlow フィルタは PlayScreen の SVG 直下の EntityFilterDefs で一元定義 */}
      <defs>
        <linearGradient id={bodyGradId} x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor="#fff" stopOpacity="0.5" />
          <stop offset="40%" stopColor={color} stopOpacity="0" />
        </linearGradient>
      </defs>
      {speed > 4 ? (
        <>
          <ellipse cx={-ramp.dir * 18} cy={6} rx={8 + jet * 25} ry={3 + jet * 3} fill="url(#jetGrad)" />
          <ellipse cx={-ramp.dir * 14} cy={6} rx={4 + jet * 8} ry={2} fill="#fff" opacity={0.8} />
          {jetParticles.map((particle, index) => (
            <circle
              key={index}
              cx={particle.x - px}
              cy={particle.y - (py + playerHeight / 2)}
              r={2}
              fill={particle.color}
              opacity={particle.life / 25}
            />
          ))}
        </>
      ) : undefined}
      {speed > 8 ? (
        <g opacity={0.5}>
          {[0, 1, 2].map(index => (
            <line
              key={index}
              x1={-ramp.dir * (30 + index * 15)}
              y1={-5 + index * 5}
              x2={-ramp.dir * (50 + index * 15 + speed * 2)}
              y2={-5 + index * 5}
              stroke={color}
              strokeWidth={2 - index * 0.5}
            />
          ))}
        </g>
      ) : undefined}
      {/* プレイヤー本体: グロー付き、グラデーション立体塗り */}
      <g filter="url(#playerGlow)">
        <rect x={-playerWidth / 2} y={-playerHeight / 2} width={playerWidth} height={playerHeight * 0.65} fill={color} stroke="#fff" strokeWidth="1.5" rx="4" />
        {/* 立体感グラデーション（本体上に重ねる半透明白→透明） */}
        <rect x={-playerWidth / 2} y={-playerHeight / 2} width={playerWidth} height={playerHeight * 0.65} fill={`url(#${bodyGradId})`} rx="4" />
        {/* 既存のウィンドウハイライト */}
        <rect
          x={-playerWidth / 2 + 3}
          y={-playerHeight / 2 + 3}
          width={playerWidth - 6}
          height={playerHeight * 0.2}
          fill="rgba(255,255,255,0.35)"
          rx="2"
        />
        <g transform={`scale(${scared ? 1.3 : 1})`}>
          <circle cx={-4} cy={-playerHeight / 4 + 1} r="3.5" fill="#fff" />
          <circle cx={5} cy={-playerHeight / 4 + 1} r="3.5" fill="#fff" />
          <circle cx={scared ? -5 : -3.5} cy={-playerHeight / 4 + 2} r="1.5" fill="#222" />
          <circle cx={scared ? 3 : 5.5} cy={-playerHeight / 4 + 2} r="1.5" fill="#222" />
        </g>
        {scared ? <ellipse cx={0} cy={-playerHeight / 4 + 8} rx="3" ry="2" fill="#222" /> : undefined}
        <rect x={-playerWidth / 2 - 2} y={playerHeight * 0.15} width={playerWidth + 4} height="7" fill="#333" rx="2" />
        <circle cx={-7} cy={playerHeight * 0.25} r="5" fill="#222" stroke="#555" strokeWidth="1.5" />
        <circle cx={7} cy={playerHeight * 0.25} r="5" fill="#222" stroke="#555" strokeWidth="1.5" />
      </g>
    </g>
  );
};
