// ============================================================================
// Deep Sea Interceptor - アイテムの描画
// ============================================================================

import React from 'react';
import { ITEM_CONFIG } from '../../domain/constants';
import type { Item } from '../../domain/types';

interface ItemSpriteProps {
  item: Item;
}

/** アイテム */
export default function ItemSprite({ item }: ItemSpriteProps) {
  const ic = ITEM_CONFIG[item.itemType];
  return (
    <div
      style={{
        position: 'absolute',
        left: item.x - item.size / 2,
        top: item.y - item.size / 2,
        width: item.size,
        height: item.size,
        borderRadius: '50%',
        background: `radial-gradient(circle, ${ic.color}, ${ic.color}88)`,
        boxShadow: `0 0 15px ${ic.color}`,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        color: '#fff',
        fontSize: 20,
        fontWeight: 'bold',
      }}
    >
      {ic.label}
    </div>
  );
}
