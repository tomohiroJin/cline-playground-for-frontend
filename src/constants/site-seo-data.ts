import { GAMES } from '../games';

/** サイトのベースURL */
export const SITE_BASE_URL = 'https://play.niku9.click';

/** サイト名 */
export const SITE_NAME = 'Game Platform';

/** FAQ アイテムの型定義 */
export interface FaqItem {
  /** 質問 */
  readonly question: string;
  /** 回答 */
  readonly answer: string;
}

/** About ページ用 FAQ データ */
export const ABOUT_FAQ_ITEMS: ReadonlyArray<FaqItem> = [
  {
    question: 'Game Platform は無料ですか？',
    answer:
      'はい、すべてのゲームは完全無料でプレイできます。課金要素はありません。',
  },
  {
    question: 'ユーザー登録は必要ですか？',
    answer:
      'いいえ、ユーザー登録は不要です。サイトにアクセスするだけですぐにゲームをプレイできます。',
  },
  {
    question: 'どのブラウザで遊べますか？',
    answer:
      'Google Chrome および Microsoft Edge の最新版を推奨しています。その他のモダンブラウザでも基本的に動作します。',
  },
  {
    question: 'スマートフォンでも遊べますか？',
    answer:
      'はい、多くのゲームはスマートフォンでもプレイ可能です。ただし、一部のゲームはPC操作を推奨しています。各ゲームの注意事項をご確認ください。',
  },
  {
    question: 'ゲームのデータはどこに保存されますか？',
    answer:
      'ゲームの進行データやスコアはブラウザの localStorage に保存されます。サーバーには送信されません。ブラウザのキャッシュクリアでデータが消える場合がありますのでご注意ください。',
  },
  {
    question: '何種類のゲームがありますか？',
    answer:
      `現在 ${GAMES.length} 種類のゲームを提供しています。パズル、シューティング、RPG、レース、ホラー、ストラテジーなど多彩なジャンルを取り揃えています。`,
  },
];

/** ページごとのmeta description マッピング（ゲーム以外を含む） */
export const META_DESCRIPTIONS: Readonly<Record<string, string>> = {
  '/': `${GAMES.length}種類の無料ブラウザゲームが楽しめるゲームプラットフォーム。パズル、シューティング、RPG、レース、ホラーなど多彩なジャンルを収録。`,
  ...Object.fromEntries(GAMES.map((game) => [game.path, game.seoDescription])),
  '/about': `Game Platform（niku9.click）のサイト概要。${GAMES.length}種類の無料ブラウザゲームを提供するゲームプラットフォームです。`,
  '/privacy-policy': 'Game Platform（niku9.click）のプライバシーポリシー。個人情報の取り扱いについて説明します。',
  '/terms': 'Game Platform（niku9.click）の利用規約。サービスの利用条件について説明します。',
  '/contact': 'Game Platform（niku9.click）へのお問い合わせ。ご質問やご要望はこちらからお寄せください。',
};
