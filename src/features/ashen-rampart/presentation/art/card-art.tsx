/**
 * 灰燼の城壁 - 札14種の絵（SVG・viewBox 0 0 100 100）
 *
 * 盤面の台座（360px で約20px）でも形が分かるよう、太い輪郭（5 以上）と
 * 少ない部品で描く。札どうしは色ではなく形で見分けられるようにする。
 * 細部（小さな点・光）は線を使わず塗りだけで描く。
 * SVG の id 属性は使わない（同じ絵を何度描いても衝突しないように）。
 */
import React from 'react';
import { CARD_IDS } from '../../domain/cards/card-pool';
import { upgradeBaseIdOf } from '../../domain/cards/card-upgrade';

/** viewBox 0 0 100 100 の中に置く <g> を返す。<svg> は含まない */
export type ArtRenderer = () => React.ReactElement;

/** 輪郭の太さ。100 の viewBox で 5＝約20px の台座で約1px */
const LINE = 5;
/** 太い部材（弓の腕・柄など）の太さ */
const BOLD = 8;

/** 木の部材の輪郭 */
const WOOD_EDGE = '#2e1d0e';
/** 石・鉄の輪郭 */
const STONE_EDGE = '#24221f';

/** 弩砲: 車輪つきの台に大きな弩と、上を向いた矢 */
const Ballista: ArtRenderer = () => (
  <g strokeLinejoin="round" strokeLinecap="round">
    <rect x="16" y="60" width="68" height="14" rx="3" fill="#8a5c32" stroke={WOOD_EDGE} strokeWidth={LINE} />
    <circle cx="28" cy="80" r="9" fill="#5a3a1f" stroke={WOOD_EDGE} strokeWidth={LINE} />
    <circle cx="72" cy="80" r="9" fill="#5a3a1f" stroke={WOOD_EDGE} strokeWidth={LINE} />
    <path d="M14 50 Q50 18 86 50" fill="none" stroke={WOOD_EDGE} strokeWidth={BOLD + 4} />
    <path d="M14 50 Q50 18 86 50" fill="none" stroke="#d2a86a" strokeWidth={BOLD - 2} />
    <line x1="14" y1="50" x2="86" y2="50" stroke="#efe6d6" strokeWidth={LINE} />
    <line x1="50" y1="62" x2="50" y2="22" stroke="#6b4423" strokeWidth={BOLD} />
    <polygon points="50,6 39,26 61,26" fill="#d8d8d8" stroke={STONE_EDGE} strokeWidth={LINE} />
  </g>
);

/** 弓兵: 赤い屋根の木の見張り塔 */
const ArrowTower: ArtRenderer = () => (
  <g strokeLinejoin="round">
    <rect x="30" y="42" width="40" height="48" fill="#8b6a43" stroke={WOOD_EDGE} strokeWidth={LINE} />
    <rect x="43" y="56" width="14" height="14" fill="#2e1d0e" />
    <polygon points="20,46 50,12 80,46" fill="#a8452f" stroke={WOOD_EDGE} strokeWidth={LINE} />
    <polygon points="52,4 70,9 52,15" fill="#e8c34a" />
    <rect x="48" y="2" width="5" height="14" fill={WOOD_EDGE} />
  </g>
);

/** 火砲台: 車輪つきの大砲（斜め上を向いた黒い砲身） */
const CannonTower: ArtRenderer = () => (
  <g strokeLinejoin="round">
    <rect
      x="22"
      y="36"
      width="64"
      height="24"
      rx="11"
      transform="rotate(-25 50 50)"
      fill="#4a4f57"
      stroke={STONE_EDGE}
      strokeWidth={LINE}
    />
    <circle cx="75" cy="31" r="7" fill="#141414" />
    <circle cx="38" cy="70" r="17" fill="#7a5530" stroke={WOOD_EDGE} strokeWidth={LINE} />
    <circle cx="38" cy="70" r="5" fill={WOOD_EDGE} />
    <rect x="10" y="84" width="80" height="8" rx="3" fill="#5a3a1f" stroke={WOOD_EDGE} strokeWidth={LINE} />
  </g>
);

/** 徹甲弩: 弩砲より細長い横向きの弩と、盤面を貫く長い鋼の矢（青い鋼色） */
const Piercer: ArtRenderer = () => (
  <g strokeLinejoin="round" strokeLinecap="round">
    <path d="M30 16 Q44 50 30 84" fill="none" stroke={STONE_EDGE} strokeWidth={BOLD + 4} />
    <path d="M30 16 Q44 50 30 84" fill="none" stroke="#7fa6c2" strokeWidth={BOLD - 2} />
    <line x1="30" y1="16" x2="30" y2="84" stroke="#efe6d6" strokeWidth={LINE} />
    <line x1="8" y1="50" x2="78" y2="50" stroke={STONE_EDGE} strokeWidth={BOLD + 3} />
    <line x1="8" y1="50" x2="78" y2="50" stroke="#a9c4d8" strokeWidth={LINE} />
    <polygon points="96,50 74,38 74,62" fill="#a9c4d8" stroke={STONE_EDGE} strokeWidth={LINE} />
  </g>
);

/** 投石機: 台と支柱、腕の先の受け皿に載せた石 */
const Catapult: ArtRenderer = () => (
  <g strokeLinejoin="round" strokeLinecap="round">
    <rect x="10" y="76" width="80" height="12" rx="3" fill="#8a5c32" stroke={WOOD_EDGE} strokeWidth={LINE} />
    <polygon points="34,78 50,46 66,78" fill="none" stroke={WOOD_EDGE} strokeWidth={BOLD} />
    <line x1="74" y1="66" x2="24" y2="28" stroke={WOOD_EDGE} strokeWidth={BOLD + 4} />
    <line x1="74" y1="66" x2="24" y2="28" stroke="#b07a44" strokeWidth={LINE} />
    <circle cx="20" cy="20" r="13" fill="#9a9a92" stroke={STONE_EDGE} strokeWidth={LINE} />
  </g>
);

/** 鍛冶場: 金床と、振り上げた槌 */
const Forge: ArtRenderer = () => (
  <g strokeLinejoin="round" strokeLinecap="round">
    <path
      d="M12 52 H80 Q80 64 66 66 L60 66 L64 80 H76 V90 H24 V80 H36 L40 66 H30 Q16 62 12 52 Z"
      fill="#5b6068"
      stroke={STONE_EDGE}
      strokeWidth={LINE}
    />
    <line x1="58" y1="44" x2="84" y2="10" stroke={WOOD_EDGE} strokeWidth={BOLD + 3} />
    <line x1="58" y1="44" x2="84" y2="10" stroke="#a0703c" strokeWidth={LINE} />
    <rect x="34" y="8" width="32" height="18" rx="3" transform="rotate(37 50 17)" fill="#8d939b" stroke={STONE_EDGE} strokeWidth={LINE} />
    <circle cx="28" cy="40" r="4" fill="#f5b041" />
    <circle cx="20" cy="32" r="3" fill="#f5b041" />
  </g>
);

/** 篝火: 台に載った炎 */
const Beacon: ArtRenderer = () => (
  <g strokeLinejoin="round">
    <path d="M26 60 H74 L64 90 H36 Z" fill="#5a4636" stroke={WOOD_EDGE} strokeWidth={LINE} />
    <path d="M50 8 C68 26 74 42 64 60 H36 C26 42 34 26 50 8 Z" fill="#f39c3c" stroke="#8a3a12" strokeWidth={LINE} />
    <path d="M50 30 C59 40 59 50 55 58 H45 C41 50 42 40 50 30 Z" fill="#ffe08a" />
  </g>
);

/** 石壁: 石積みと胸壁（横長） */
const StoneWall: ArtRenderer = () => (
  <g strokeLinejoin="round">
    <path
      d="M6 88 V34 H20 V22 H36 V34 H42 V22 H58 V34 H64 V22 H80 V34 H94 V88 Z"
      fill="#8d8d86"
      stroke={STONE_EDGE}
      strokeWidth={LINE}
    />
    <path d="M6 52 H94 M6 70 H94 M34 52 V70 M66 52 V70 M50 70 V88 M50 34 V52" stroke={STONE_EDGE} strokeWidth={LINE} fill="none" />
  </g>
);

/** 攻城弩: 弩砲の絵に、金の太い帯を足した重い版 */
const SiegeBow: ArtRenderer = () => (
  <g>
    <Ballista />
    <rect x="10" y="88" width="80" height="10" rx="3" fill="#e8c34a" stroke={WOOD_EDGE} strokeWidth={LINE} />
  </g>
);

/** 大筒: 火砲台の絵に、赤い太い帯を足した重い版 */
const GreatCannon: ArtRenderer = () => (
  <g>
    <CannonTower />
    <rect x="10" y="88" width="80" height="10" rx="3" fill="#c0392b" stroke={STONE_EDGE} strokeWidth={LINE} />
  </g>
);

/** 城塞: 石壁の絵に、金の旗を立てた重い版 */
const Citadel: ArtRenderer = () => (
  <g>
    <StoneWall />
    <rect x="47" y="2" width="5" height="22" fill={STONE_EDGE} />
    <polygon points="52,4 72,10 52,17" fill="#e8c34a" />
  </g>
);

/** 魔力炉: 青い結晶 */
const Reactor: ArtRenderer = () => (
  <g strokeLinejoin="round">
    <circle cx="50" cy="52" r="40" fill="#4fc3f7" opacity="0.25" />
    <polygon points="50,8 74,44 50,92 26,44" fill="#5ec8f2" stroke="#0d3a54" strokeWidth={LINE} />
    <polygon points="50,14 58,44 50,84 42,44" fill="#c8f0ff" />
  </g>
);

/** 棘罠: 板に並んだ3本の棘 */
const SpikeTrap: ArtRenderer = () => (
  <g strokeLinejoin="round">
    <polygon points="12,74 24,22 36,74" fill="#c9ccd1" stroke={STONE_EDGE} strokeWidth={LINE} />
    <polygon points="38,74 50,16 62,74" fill="#c9ccd1" stroke={STONE_EDGE} strokeWidth={LINE} />
    <polygon points="64,74 76,22 88,74" fill="#c9ccd1" stroke={STONE_EDGE} strokeWidth={LINE} />
    <rect x="6" y="70" width="88" height="16" rx="3" fill="#6b5640" stroke={WOOD_EDGE} strokeWidth={LINE} />
  </g>
);

/** 落網: 結び目のある網（丸い枠に斜めの目） */
const SnareNet: ArtRenderer = () => (
  <g strokeLinecap="round">
    <circle cx="50" cy="50" r="40" fill="#3b3226" stroke="#d9c79c" strokeWidth={LINE + 1} />
    <path
      d="M22 22 L78 78 M50 10 L90 50 M10 50 L50 90 M78 22 L22 78 M50 10 L10 50 M90 50 L50 90"
      stroke="#d9c79c"
      strokeWidth={LINE}
      fill="none"
    />
    <circle cx="50" cy="50" r="6" fill="#f2e3b8" />
    <circle cx="30" cy="30" r="5" fill="#f2e3b8" />
    <circle cx="70" cy="70" r="5" fill="#f2e3b8" />
    <circle cx="70" cy="30" r="5" fill="#f2e3b8" />
    <circle cx="30" cy="70" r="5" fill="#f2e3b8" />
  </g>
);

/** 業火: 地面から上がる炎の爆ぜ（ぎざぎざの火柱） */
const EmberBlast: ArtRenderer = () => (
  <g strokeLinejoin="round">
    <polygon
      points="50,4 58,30 80,12 70,40 96,40 72,58 88,80 12,80 28,58 4,40 30,40 20,12 42,30"
      fill="#f07a2a"
      stroke="#6a2a0a"
      strokeWidth={LINE}
    />
    <polygon points="50,30 58,50 70,48 62,72 38,72 30,48 42,50" fill="#ffd166" />
    <rect x="4" y="80" width="92" height="12" rx="3" fill="#4a3a2c" stroke={WOOD_EDGE} strokeWidth={LINE} />
  </g>
);

/** 時泥: 泥の渦の上に立つ砂時計 */
const MudTime: ArtRenderer = () => (
  <g strokeLinejoin="round" strokeLinecap="round">
    <ellipse cx="50" cy="80" rx="44" ry="15" fill="#6e5236" stroke="#2e2014" strokeWidth={LINE} />
    <path d="M28 80 Q50 70 66 80 Q50 88 40 82" fill="none" stroke="#a5835a" strokeWidth={LINE} />
    <polygon points="32,10 68,10 50,40 68,70 32,70 50,40" fill="#e9dcb8" stroke={WOOD_EDGE} strokeWidth={LINE} />
    <polygon points="40,62 60,62 50,50" fill="#a5835a" />
    <line x1="26" y1="10" x2="74" y2="10" stroke={WOOD_EDGE} strokeWidth={BOLD} />
    <line x1="26" y1="70" x2="74" y2="70" stroke={WOOD_EDGE} strokeWidth={BOLD} />
  </g>
);

/** 徴発: 巻物と封蝋 */
const Levy: ArtRenderer = () => (
  <g strokeLinejoin="round">
    <rect x="18" y="18" width="64" height="64" fill="#efe2c0" stroke={WOOD_EDGE} strokeWidth={LINE} />
    <rect x="10" y="10" width="80" height="14" rx="7" fill="#c9ae7c" stroke={WOOD_EDGE} strokeWidth={LINE} />
    <rect x="10" y="76" width="80" height="14" rx="7" fill="#c9ae7c" stroke={WOOD_EDGE} strokeWidth={LINE} />
    <rect x="28" y="34" width="44" height="5" fill="#7a6648" />
    <rect x="28" y="46" width="30" height="5" fill="#7a6648" />
    <circle cx="64" cy="62" r="11" fill="#c8862a" stroke={WOOD_EDGE} strokeWidth={LINE} />
  </g>
);

export const CARD_ART: Readonly<Record<string, ArtRenderer>> = {
  ballista: Ballista,
  'arrow-tower': ArrowTower,
  'cannon-tower': CannonTower,
  piercer: Piercer,
  catapult: Catapult,
  forge: Forge,
  beacon: Beacon,
  'stone-wall': StoneWall,
  reactor: Reactor,
  'spike-trap': SpikeTrap,
  'snare-net': SnareNet,
  'ember-blast': EmberBlast,
  'mud-time': MudTime,
  'siege-bow': SiegeBow,
  'great-cannon': GreatCannon,
  citadel: Citadel,
  levy: Levy,
};

/** 絵が全札を網羅していることを起動時に保証する（card-text.ts と同じ取り漏れ検出） */
export const MISSING_CARD_ART_IDS: readonly string[] = CARD_IDS.filter(
  (id) => CARD_ART[id] === undefined
);

/**
 * 札の絵を引く。未定義の id は例外（getUnitVisual と同じ方針）
 *
 * 強化した札（`<基の id>+`）は基の札の絵を返す。強化済みの印（金の縁と星）は
 * 呼び出し側（CardArt・UnitPlate）が UpgradeMark を重ねて示す。
 */
export const cardArtOf = (cardId: string): ArtRenderer => {
  const art = CARD_ART[upgradeBaseIdOf(cardId)];
  if (art === undefined) throw new Error(`絵が未定義のカードIDです: ${cardId}`);
  return art;
};
