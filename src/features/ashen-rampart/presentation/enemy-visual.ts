/**
 * 灰燼の城壁 - 敵の視覚表現マッピング（純粋）
 *
 * 敵種の名前・主な色・サイズを引く。見分けは敵ごとの絵（art/enemy-art.tsx）が担い、
 * 色のみには依存しない（S1 の教訓）。color は絵の主な色と同じ値で、
 * 凡例・能力表示との対応を保つために残す。
 */
import { getEnemySpec } from '../domain/combat/enemies';
import { COLORS } from './theme';

export interface EnemyVisual {
  name: string;
  color: string;
  /** 盤面幅に対するマーカー幅の割合（%） */
  sizePct: number;
}

const VISUALS: Readonly<Record<string, Omit<EnemyVisual, 'name'>>> = {
  // 雑兵: 基準となる中サイズ。全52体中29体・全4ウェーブに登場する最頻出の敵のため、
  // 危険色 #8b2635 と色相の近い赤系は使わない（青灰にして「赤=本当の危険」を守る、指摘7）
  grunt: { color: '#8a95a5', sizePct: 5.5 },
  // 俊足: 小さめ。速さは前傾の走りの絵で示す
  runner: { color: '#f0a830', sizePct: 4.5 },
  // 群れ: 最小。数で押すことをサイズで示す
  swarm: { color: '#7f8c8d', sizePct: 3.5 },
  // 重装: 最大。硬さを面積と鎧の絵で示す
  brute: { color: '#9b59b6', sizePct: 7.5 },
  // 鴉: 飛行は浮かせた絵と足もとの影で示す（EnemyMarker）
  raven: { color: '#5dade2', sizePct: 5 },
  // 盾衛: 中サイズ。装甲を大盾の絵で示す
  warden: { color: '#4f7f8f', sizePct: 6.5 },
  // 癒し手: 象牙色。回復は杖の絵で示す
  mender: { color: '#f5f0e1', sizePct: 5.5 },
};

export const getEnemyVisual = (enemyId: string): EnemyVisual => {
  const visual = VISUALS[enemyId];
  if (!visual) {
    throw new Error(`視覚表現が未定義の敵IDです: ${enemyId}`);
  }
  return { ...visual, name: getEnemySpec(enemyId).name };
};

/**
 * HP バーの色は単色にする
 *
 * 残量で色を変える（緑→黄→赤）と、観察者がその色を敵の種別と誤読した。
 */
export const HP_BAR_COLOR = COLORS.heal;

/** 盤面に登場する敵の最大 HP。バーを絶対スケールで描くための基準 */
export const MAX_ENEMY_HP = 60;

const BAR_MIN_PCT = 2.5;
const BAR_MAX_PCT = 8;

/**
 * 最大 HP から HP バーの幅を得る
 *
 * 残量比だけを描くと満タンの雑兵(20)と満タンの重装(60)が同じ見え方になり、
 * 個体間の強さの差が原理的に読めない。バー全長を絶対スケールにする。
 */
export const getHpBarWidthPct = (maxHp: number): number => {
  const ratio = Math.max(0, Math.min(1, maxHp / MAX_ENEMY_HP));
  return BAR_MIN_PCT + (BAR_MAX_PCT - BAR_MIN_PCT) * ratio;
};
