/**
 * 灰燼の城壁 - 敵7種の絵（SVG・viewBox 0 0 100 100）
 *
 * 主な色は enemy-visual.ts の color と同じにする（凡例・能力表示との対応を保つ）。
 * 色だけに頼らず、形（兜と棍棒・前傾の走り・3匹の虫・大柄な鎧・広げた翼・
 * 十字の大盾・杖）で見分けられるようにする。輪郭は太さ 5 以上。
 * SVG の id 属性は使わない。
 */
import React from 'react';
import { ENEMY_IDS } from '../../domain/combat/enemies';
import { COLORS } from '../theme';
import type { ArtRenderer } from './card-art';

const LINE = 5;
const BOLD = 8;
/** 敵の輪郭。草原・土の道の上で浮くよう、画面の地と同じ暗色 */
const EDGE = COLORS.dominant;

// enemy-visual.ts の color と同じ値（凡例との対応）
const GRUNT = '#8a95a5';
const RUNNER = '#f0a830';
const SWARM = '#7f8c8d';
const BRUTE = '#9b59b6';
const RAVEN = '#5dade2';
const WARDEN = '#4f7f8f';
const MENDER = '#f5f0e1';

/** 雑兵: 兜をかぶり、棍棒を担いだ歩兵 */
const Grunt: ArtRenderer = () => (
  <g strokeLinejoin="round" strokeLinecap="round">
    <line x1="68" y1="58" x2="86" y2="18" stroke={EDGE} strokeWidth={BOLD + 6} />
    <line x1="68" y1="58" x2="86" y2="18" stroke="#8a5c32" strokeWidth={BOLD - 2} />
    <path d="M28 92 Q28 50 50 50 Q72 50 72 92 Z" fill={GRUNT} stroke={EDGE} strokeWidth={LINE} />
    <circle cx="50" cy="34" r="16" fill="#d9c3a5" stroke={EDGE} strokeWidth={LINE} />
    <path d="M32 34 A18 18 0 0 1 68 34 Z" fill="#5c6470" stroke={EDGE} strokeWidth={LINE} />
  </g>
);

/** 俊足: 前傾で走る細身の兵と、後ろに流れる速さの線 */
const Runner: ArtRenderer = () => (
  <g strokeLinejoin="round" strokeLinecap="round">
    <path d="M6 40 H26 M2 56 H24 M8 72 H28" stroke={RUNNER} strokeWidth={LINE} />
    <line x1="52" y1="34" x2="40" y2="66" stroke={EDGE} strokeWidth={BOLD + 6} />
    <line x1="52" y1="34" x2="40" y2="66" stroke={RUNNER} strokeWidth={BOLD} />
    <path d="M40 66 L60 92 M40 66 L28 90" stroke={EDGE} strokeWidth={BOLD} fill="none" />
    <path d="M50 42 L72 54 M50 42 L34 50" stroke={EDGE} strokeWidth={LINE + 1} fill="none" />
    <circle cx="62" cy="22" r="13" fill={RUNNER} stroke={EDGE} strokeWidth={LINE} />
  </g>
);

/** 群れ: 小さな虫3匹 */
const Swarm: ArtRenderer = () => (
  <g fill={SWARM} stroke={EDGE} strokeWidth={LINE}>
    <ellipse cx="28" cy="34" rx="18" ry="13" />
    <ellipse cx="72" cy="34" rx="18" ry="13" />
    <ellipse cx="50" cy="72" rx="18" ry="13" />
    <circle cx="38" cy="31" r="4" fill="#f0c040" stroke="none" />
    <circle cx="82" cy="31" r="4" fill="#f0c040" stroke="none" />
    <circle cx="60" cy="69" r="4" fill="#f0c040" stroke="none" />
  </g>
);

/** 重装: 大柄で肩幅の広い鎧の兵（兜に細い覗き穴） */
const Brute: ArtRenderer = () => (
  <g strokeLinejoin="round">
    <path d="M8 94 V56 Q8 40 26 40 H74 Q92 40 92 56 V94 Z" fill={BRUTE} stroke={EDGE} strokeWidth={LINE} />
    <rect x="32" y="8" width="36" height="36" rx="8" fill="#d7bde2" stroke={EDGE} strokeWidth={LINE} />
    <rect x="38" y="22" width="24" height="6" fill={EDGE} />
    <rect x="42" y="56" width="16" height="30" fill="#d7bde2" />
  </g>
);

/** 鴉: 翼を広げた黒い鳥。飛ぶ敵なので、地面の影を離して描く */
const Raven: ArtRenderer = () => (
  <g strokeLinejoin="round">
    <ellipse cx="50" cy="90" rx="22" ry="6" fill="#000000" opacity="0.35" />
    <path
      d="M4 34 Q28 18 50 44 Q72 18 96 34 Q76 38 60 60 L50 74 L40 60 Q24 38 4 34 Z"
      fill="#1f2d3a"
      stroke={RAVEN}
      strokeWidth={LINE + 1}
    />
    <polygon points="44,44 56,44 50,56" fill="#f1c40f" />
  </g>
);

/** 盾衛: 十字の入った大盾 */
const Warden: ArtRenderer = () => (
  <g strokeLinejoin="round">
    <path
      d="M50 6 L86 20 V48 C86 72 68 86 50 94 C32 86 14 72 14 48 V20 Z"
      fill={WARDEN}
      stroke={EDGE}
      strokeWidth={LINE}
    />
    <path d="M50 18 V82 M28 44 H72" stroke="#c8d6dc" strokeWidth={BOLD + 2} />
  </g>
);

/** 癒し手: ローブの人と、緑の玉の杖（緑＝回復） */
const Mender: ArtRenderer = () => (
  <g strokeLinejoin="round">
    <path d="M18 92 L32 40 H56 L70 92 Z" fill={MENDER} stroke={EDGE} strokeWidth={LINE} />
    <circle cx="44" cy="26" r="14" fill={MENDER} stroke={EDGE} strokeWidth={LINE} />
    <line x1="82" y1="28" x2="82" y2="94" stroke={EDGE} strokeWidth={BOLD + 2} />
    <circle cx="82" cy="20" r="13" fill={COLORS.heal} stroke={EDGE} strokeWidth={LINE} />
  </g>
);

export const ENEMY_ART: Readonly<Record<string, ArtRenderer>> = {
  grunt: Grunt,
  runner: Runner,
  swarm: Swarm,
  brute: Brute,
  raven: Raven,
  warden: Warden,
  mender: Mender,
};

/** 絵が全敵を網羅していることを起動時に保証する */
export const MISSING_ENEMY_ART_IDS: readonly string[] = ENEMY_IDS.filter(
  (id) => ENEMY_ART[id] === undefined
);

/** 敵の絵を引く。未定義の id は例外（getEnemyVisual と同じ方針） */
export const enemyArtOf = (enemyId: string): ArtRenderer => {
  const art = ENEMY_ART[enemyId];
  if (art === undefined) throw new Error(`絵が未定義の敵IDです: ${enemyId}`);
  return art;
};
