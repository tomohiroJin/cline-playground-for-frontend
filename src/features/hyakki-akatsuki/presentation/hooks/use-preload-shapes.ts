/**
 * 見覚えた手で、すぐに墨絵を出せるよう、盤面が出たら妖怪の絵を先に読んでおく。
 * 盤面の描画と操作は待たせない（読み終わる前に見覚えたら、読めしだい出る。札の漢字は初めから出る）。
 */
import { useEffect } from 'react';
import { YOKAI_IDS } from '../../domain/yokai';
import { SHAPE_ART } from '../story-art';

export const usePreloadShapes = (): void =>
  useEffect(() => {
    YOKAI_IDS.forEach((yokai) => {
      new Image().src = SHAPE_ART[yokai].src;
    });
  }, []);
