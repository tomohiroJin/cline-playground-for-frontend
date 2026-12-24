import type { GameManifest } from '../../shared/game-manifest';
import cardImage from '../../assets/images/ashen_rampart_card_bg.webp';

export const manifest: GameManifest = {
  id: 'ashen-rampart',
  path: '/ashen-rampart',
  title: '灰燼の城壁 - ASHEN RAMPART',
  cardDescription:
    'カードで砦を築くデッキ構築×タワーディフェンス。手札からタワーと罠を配置し、魔物のウェーブを凌ぎ切れ。報酬でデッキを育てるローグライト。',
  seoDescription:
    'デッキ構築×タワーディフェンスのローグライト。手札のカードでタワーや罠を配置し、押し寄せる魔物から砦を守れ。無料でブラウザからすぐにプレイ可能。',
  cardImage,
  notice: { hasAudio: false, hasFlashing: false, recommendedDevice: 'both' },
  lastModified: '2026-07-17',
  loadPage: () => import(/* webpackChunkName: "AshenRampartPage" */ '../../pages/AshenRampartPage'),
};
