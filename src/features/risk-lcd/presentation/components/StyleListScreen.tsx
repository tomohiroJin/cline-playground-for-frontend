import React from 'react';
import { STY, STY_KEYS } from '../../domain/game-config';
import ListPanel from './ListPanel';
import { ListItem, LiName, LiDesc, LiDesc2, LiTag } from './styles';

interface Props {
  active: boolean;
  /** 現在選択中のインデックス */
  selectedIndex: number;
  /** 所持済みスタイルID一覧 */
  ownedStyles: string[];
  /** 装備中スタイルID一覧 */
  equippedStyles: string[];
  /** 組み合わせごとのベスト（キーは loadoutKey） */
  styleBest?: Record<string, number>;
  /** 最大装備スロット数 */
  maxSlots: number;
  /** リスト項目クリック時のコールバック */
  onItemClick?: (index: number) => void;
}

// プレイスタイル選択/装備画面
const StyleListScreen: React.FC<Props> = ({
  active,
  selectedIndex,
  ownedStyles,
  equippedStyles,
  styleBest,
  maxSlots,
  onItemClick,
}) => {
  const footerText =
    maxSlots > 1
      ? `◀ BACK ── SLOT ${equippedStyles.length}/${maxSlots} ── TOGGLE ●`
      : '◀ BACK ── 1枠 (UNLOCKで拡張) ── EQUIP ●';

  return (
    <ListPanel
      active={active}
      title="PLAY STYLE"
      footer={footerText}
      selectedIndex={selectedIndex}
    >
      {STY_KEYS.map((id, i) => {
        const s = STY[id];
        const owned = ownedStyles.includes(id);
        const equipped = equippedStyles.includes(id);

        return (
          <ListItem key={id} $selected={i === selectedIndex} $locked={!owned} onClick={() => onItemClick?.(i)}>
            <LiName>
              <span>{s.nm}</span>
              {equipped && <LiTag>EQUIP</LiTag>}
              {styleBest?.[id] !== undefined && <LiTag>BEST {styleBest[id]}</LiTag>}
              {!owned && <LiTag $warn>LOCKED</LiTag>}
            </LiName>
            <LiDesc>{s.bf.map((b: string) => '+' + b).join(' ')}</LiDesc>
            {s.df.length > 0 && (
              <LiDesc2>{s.df.map((b: string) => '-' + b).join(' ')}</LiDesc2>
            )}
          </ListItem>
        );
      })}
    </ListPanel>
  );
};

export default StyleListScreen;
