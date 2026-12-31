/**
 * 名簿（12体）。並び順は固定（design.md 2章、decisions.md）。
 * もう1本の「暁」とはコードを共有せず、同じ内容を別々に持つ。
 */
export type Yokai = {
  readonly id: string;
  /** 札。漢字一文字 */
  readonly card: string;
  readonly name: string;
  /** 控えの前半。写す前に読める。2〜3体に当てはまる言い方で、名前を含まない */
  readonly hint: string;
  /** 控えの続き（謎かけ）。虫に喰われていて、写し終えると読める。名前を含まない */
  readonly riddle: string;
};

export const ROSTER: ReadonlyArray<Yokai> = [
  { id: 'oni', card: '鬼', name: '青鬼', hint: '先を行くもの', riddle: '先に立つ青' },
  { id: 'onibi', card: '火', name: '鬼火', hint: '灰を残さぬもの', riddle: '誰も持たない灯' },
  { id: 'karakasa', card: '傘', name: '唐傘', hint: '足の足りぬもの', riddle: '開けば人、閉じれば棒' },
  { id: 'biwa', card: '琵', name: '琵琶', hint: 'ひとりでに鳴るもの', riddle: '弾き手のいない四つの糸' },
  { id: 'katawaguruma', card: '輪', name: '片輪車', hint: '夜道に長く引くもの', riddle: '片方だけの轍' },
  { id: 'hitotsume', card: '目', name: '一つ目小僧', hint: 'こちらを見るもの', riddle: '帳面をつける子' },
  { id: 'rokurokubi', card: '首', name: 'ろくろ首', hint: '高みからのぞく顔', riddle: '夜だけ遠出する顔' },
  { id: 'kitsune', card: '狐', name: '狐', hint: '化けて歩く獣', riddle: '装束を改める者' },
  { id: 'nekomata', card: '猫', name: '猫又', hint: '尾で人を驚かすもの', riddle: '尾の裂けた噂' },
  { id: 'okuriokami', card: '狼', name: '送り狼', hint: 'つかず離れぬもの', riddle: '後ろの足音' },
  { id: 'tengu', card: '天', name: '天狗', hint: '空から来るもの', riddle: '晴れた空の石' },
  { id: 'nue', card: '鵺', name: '鵺', hint: '闇の中の声', riddle: '名の無い鳴き声' },
];

export const findYokai = (id: string): Yokai | undefined => ROSTER.find((yokai) => yokai.id === id);
