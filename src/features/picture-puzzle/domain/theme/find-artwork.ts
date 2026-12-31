import { PuzzleImage } from '../types';
import { themes } from './themes';

/** 記録に残る作品の ID から、作品の情報を引く */
export const findArtwork = (imageId: string): PuzzleImage | undefined =>
  themes.flatMap(theme => theme.images).find(image => image.id === imageId);

/** 画面に出す作品名。今の一覧に無い作品は、記録にある名前のまま返す */
export const getArtworkTitle = (imageId: string): string => findArtwork(imageId)?.alt ?? imageId;
