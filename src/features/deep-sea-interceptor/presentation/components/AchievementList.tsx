// ============================================================================
// Deep Sea Interceptor - 実績の一覧
// ============================================================================

import React from 'react';
import { ACHIEVEMENT_LIST } from '../../domain/achievements';
import { HelpTable } from '../DeepSeaInterceptorGame.styles';

/** 全ての実績を、解除したかと条件つきで並べる */
export default function AchievementList({ unlockedIds }: { unlockedIds: readonly string[] }) {
  const unlockedCount = ACHIEVEMENT_LIST.filter(({ id }) => unlockedIds.includes(id)).length;
  return (
    <>
      <p style={{ textAlign: 'center' }}>
        解除 {unlockedCount} / {ACHIEVEMENT_LIST.length}
      </p>
      <HelpTable>
        <thead>
          <tr>
            <th scope="col">状況</th>
            <th scope="col">実績と条件</th>
          </tr>
        </thead>
        <tbody>
          {ACHIEVEMENT_LIST.map(({ id, name, description }) => {
            const isUnlocked = unlockedIds.includes(id);
            return (
              <tr key={id}>
                <td style={{ whiteSpace: 'nowrap', color: isUnlocked ? '#fd6' : '#9ab' }}>
                  {isUnlocked ? '★ 解除' : '☆ 未解除'}
                </td>
                <td>
                  <strong style={{ color: isUnlocked ? '#fd6' : '#cde' }}>{name}</strong>
                  <br />
                  {description}
                </td>
              </tr>
            );
          })}
        </tbody>
      </HelpTable>
    </>
  );
}
