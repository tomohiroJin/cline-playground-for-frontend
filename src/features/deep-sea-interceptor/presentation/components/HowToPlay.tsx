// ============================================================================
// Deep Sea Interceptor - 遊び方（操作・得点・アイテム）
// ============================================================================

import React from 'react';
import { ITEM_CONFIG, STAGE_CONFIG } from '../../domain/constants';
import type { ItemType } from '../../domain/types';
import { HelpHeading, HelpTable, ItemMark } from '../DeepSeaInterceptorGame.styles';
import { CHARGE_TIP, CONTROLS, ITEM_EFFECTS, SCORING_TIPS } from '../how-to-play-info';

/** 操作の一覧 */
export function ControlsTable() {
  return (
    <HelpTable>
      <thead>
        <tr>
          <th scope="col">操作</th>
          <th scope="col">キーボード</th>
          <th scope="col">タッチ</th>
        </tr>
      </thead>
      <tbody>
        {CONTROLS.map(({ action, keyboard, touch }) => (
          <tr key={action}>
            <th scope="row">{action}</th>
            <td>{keyboard}</td>
            <td>{touch}</td>
          </tr>
        ))}
      </tbody>
    </HelpTable>
  );
}

/** 遊び方の全体 */
export default function HowToPlay() {
  return (
    <>
      <HelpHeading>操作</HelpHeading>
      <ControlsTable />
      <HelpHeading>チャージ</HelpHeading>
      <p style={{ margin: 0, fontSize: 14, lineHeight: 1.5, color: '#cde' }}>{CHARGE_TIP}</p>
      <HelpHeading>スコア</HelpHeading>
      <HelpTable>
        <tbody>
          {SCORING_TIPS.map(({ name, text }) => (
            <tr key={name}>
              <th scope="row">{name}</th>
              <td>{text}</td>
            </tr>
          ))}
        </tbody>
      </HelpTable>
      <HelpHeading>アイテム（近づくと引き寄せられる）</HelpHeading>
      <HelpTable>
        <tbody>
          {(Object.keys(ITEM_CONFIG) as ItemType[]).map(type => (
            <tr key={type}>
              <th scope="row">
                <ItemMark $color={ITEM_CONFIG[type].color}>{ITEM_CONFIG[type].label}</ItemMark>
              </th>
              <td>{ITEM_EFFECTS[type]}</td>
            </tr>
          ))}
        </tbody>
      </HelpTable>
      <HelpHeading>ステージ</HelpHeading>
      <HelpTable>
        <tbody>
          {Object.values(STAGE_CONFIG).map(({ name, hint }, index) => (
            <tr key={name}>
              <th scope="row">{index + 1}. {name}</th>
              <td>{hint}</td>
            </tr>
          ))}
        </tbody>
      </HelpTable>
    </>
  );
}
