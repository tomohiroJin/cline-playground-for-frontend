/**
 * 名簿（12体）。並び順は固定（design.md 2章、decisions.md）。
 * もう1本の「暁」とはコードを共有せず、同じ内容を別々に持つ。
 */
export type Yokai = {
  readonly id: string;
  /** 札。漢字一文字 */
  readonly card: string;
  readonly name: string;
  /** 宵の謎かけ。名前を含まない */
  readonly riddle: string;
};

export const ROSTER: ReadonlyArray<Yokai> = [
  { id: 'oni', card: '鬼', name: '青鬼', riddle: '先に立つ青' },
  { id: 'onibi', card: '火', name: '鬼火', riddle: '誰も持たない灯' },
  { id: 'karakasa', card: '傘', name: '唐傘', riddle: '開けば人、閉じれば棒' },
  { id: 'biwa', card: '琵', name: '琵琶', riddle: '弾き手のいない四つの糸' },
  { id: 'katawaguruma', card: '輪', name: '片輪車', riddle: '片方だけの轍' },
  { id: 'hitotsume', card: '目', name: '一つ目小僧', riddle: '帳面をつける子' },
  { id: 'rokurokubi', card: '首', name: 'ろくろ首', riddle: '夜だけ遠出する顔' },
  { id: 'kitsune', card: '狐', name: '狐', riddle: '装束を改める者' },
  { id: 'nekomata', card: '猫', name: '猫又', riddle: '尾の裂けた噂' },
  { id: 'okuriokami', card: '狼', name: '送り狼', riddle: '後ろの足音' },
  { id: 'tengu', card: '天', name: '天狗', riddle: '晴れた空の石' },
  { id: 'nue', card: '鵺', name: '鵺', riddle: '名の無い鳴き声' },
];

export const findYokai = (id: string): Yokai | undefined => ROSTER.find((yokai) => yokai.id === id);
