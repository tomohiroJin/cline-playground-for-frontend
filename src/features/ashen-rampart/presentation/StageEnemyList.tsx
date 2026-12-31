/**
 * 灰燼の城壁 - このステージの敵（反復7 画面の寸法・設計書 §3.3）
 *
 * 凡例（全7種・押すと能力表示が開くボタン）を置き換える。2回の試遊で能力表示は
 * 一度も開かれず、凡例は 1280×800 で開始時点に画面の外（861px 以降）にあった。
 * このステージに出る種類だけを、押さずに読める形で情報の列の上位に出す。
 * 装甲・回復・射程の注記は、その能力を持つ敵がこのステージにいるときだけ出す。
 */
import React from 'react';
import styled from 'styled-components';
import type { WaveDefinition } from '../domain/combat/waves';
import { ENEMY_IDS, getEnemySpec } from '../domain/combat/enemies';
import { BUILDABLE_CARD_IDS, getCardDefinition } from '../domain/cards/card-pool';
import { getEnemyVisual } from './enemy-visual';
import { ArtIcon } from './art/ArtIcon';
import { enemyArtOf } from './art/enemy-art';
import { abilityTextsOf } from './enemy-text';
import { COLORS } from './theme';

export const RANGE_NOTE =
  '射程を持つ敵は、経路の脇に置いた守り手も削ります。守り手の札を選んでマスにマウスを乗せると、射程の届くマスでは知らせが出ます。';
export const ARMOR_NOTE = '装甲: 1撃ごとにその値だけダメージを減らす（0 まで）。';
/** 飛行に当たる札は札の定義から集める（名前を直書きすると、札を足したときに事実とずれる） */
export const ANTI_AIR_NOTE = `対空: ${BUILDABLE_CARD_IDS.map(getCardDefinition)
  .filter((card) => card.tower?.hitsFlying)
  .map((card) => card.name)
  .join('・')}。${getCardDefinition('snare-net').name}で落とせば、ほかの札も当たる。`;
export const HEAL_NOTE = '回復: 一定の間隔で、周りの敵の HP を戻す。';

const List = styled.ul`
  display: flex;
  flex-direction: column;
  gap: 4px;
  list-style: none;
  margin: 0;
  padding: 0;
  color: ${COLORS.secondary};
`;

const Row = styled.li`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
  min-height: 28px;
  font-size: 12px;
`;

/**
 * 盤面の敵マーカーと同じ絵の見本
 *
 * 見た目の作り直しで凡例の見本を絵にした。大きさは凡例と同じ 12px・色は持たない。
 */
const Swatch = styled.span`
  display: inline-flex;
  flex: 0 0 auto;
  width: 12px;
  height: 12px;
`;

const Stat = styled.span`
  opacity: 0.85;
`;

const Note = styled.p`
  margin: 4px 0 0;
  font-size: 11px;
  color: ${COLORS.secondary};
  opacity: 0.8;
`;

/** 台本に出る敵の種類（ENEMY_IDS の順・重複なし） */
export const stageEnemyIdsOf = (waves: readonly WaveDefinition[]): string[] => {
  const present = new Set(waves.flatMap((wave) => wave.entries.map((entry) => entry.enemyId)));
  return ENEMY_IDS.filter((id) => present.has(id));
};

interface Props {
  /** このステージの台本（CombatState.waves）。種類だけを使う */
  waves: readonly WaveDefinition[];
}

export const StageEnemyList: React.FC<Props> = ({ waves }) => {
  const specs = stageEnemyIdsOf(waves).map((id) => ({ id, spec: getEnemySpec(id), visual: getEnemyVisual(id) }));
  return (
    <>
      <List aria-label="このステージの敵">
        {specs.map(({ id, spec, visual }) => (
          <Row key={id}>
            <Swatch>
              <ArtIcon art={enemyArtOf(id)} artId={id} />
            </Swatch>
            <span>
              {visual.name}
              {spec.flying ? '（飛行・対空の札だけ有効）' : ''}
            </span>
            {spec.attackRange > 0 && <Stat>射程 {spec.attackRange}</Stat>}
            {abilityTextsOf(spec).map((text) => (
              <Stat key={text}>{text}</Stat>
            ))}
          </Row>
        ))}
      </List>
      {specs.some(({ spec }) => spec.flying) && <Note>{ANTI_AIR_NOTE}</Note>}
      {specs.some(({ spec }) => spec.attackRange > 0) && <Note>{RANGE_NOTE}</Note>}
      {specs.some(({ spec }) => Boolean(spec.armor)) && <Note>{ARMOR_NOTE}</Note>}
      {specs.some(({ spec }) => Boolean(spec.heal)) && <Note>{HEAL_NOTE}</Note>}
    </>
  );
};
