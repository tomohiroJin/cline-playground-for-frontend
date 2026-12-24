// 移行前の値との一致を確かめる一時テスト（Task 4 で削除する）
import baseline from './games.baseline.json';
import { GAMES } from './games';

it('登録表の値が移行前と一致する', () => {
  expect(
    GAMES.map((g) => ({
      path: g.path,
      title: g.title,
      documentTitle: `${g.title} | Game Platform`,
      ariaLabel: `${g.title} ゲームをプレイする`,
      imageAlt: `${g.title}のゲーム画面プレビュー`,
      cardDescription: g.cardDescription,
      seoDescription: g.seoDescription,
      notice: g.notice,
      lastModified: g.lastModified,
    }))
  ).toEqual(baseline);
});

it('専用フォントは2本だけが持つ', () => {
  expect(GAMES.filter((g) => g.font).map((g) => [g.id, g.font])).toEqual([
    ['risk-lcd', 'Silkscreen:wght@400;700'],
    ['keys-and-arms', 'Press+Start+2P'],
  ]);
});
