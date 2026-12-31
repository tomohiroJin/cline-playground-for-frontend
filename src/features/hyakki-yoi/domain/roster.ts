/**
 * 名簿（12体）。並び順は固定（design.md 2章、decisions.md）。
 * もう1本の「暁」とはコードを共有せず、同じ内容を別々に持つ。
 */
export type Yokai = {
  readonly id: string;
  /** 札。漢字一文字 */
  readonly card: string;
  readonly name: string;
  /** 控えの前半。写す前に読める。見立ての札の3体すべてに当てはまる言い方で、名前を含まない */
  readonly hint: string;
  /** 控えの続き（謎かけ）。虫に喰われていて、写し終えると読める。名前を含まない */
  readonly riddle: string;
  /** 見立ての札に出す3体の id。左から出す順で、正解の位置は12体で左・中・右に4回ずつ */
  readonly candidates: ReadonlyArray<string>;
};

export const ROSTER: ReadonlyArray<Yokai> = [
  {
    id: 'oni', card: '鬼', name: '青鬼',
    hint: '先を行くもの', riddle: '先に立つ青',
    candidates: ['onibi', 'oni', 'hitotsume'],
  },
  {
    id: 'onibi', card: '火', name: '鬼火',
    hint: '火をまとうもの', riddle: '誰も持たない灯',
    candidates: ['onibi', 'katawaguruma', 'kitsune'],
  },
  {
    id: 'karakasa', card: '傘', name: '唐傘',
    hint: '足の足りぬもの', riddle: '開けば人、閉じれば棒',
    candidates: ['katawaguruma', 'onibi', 'karakasa'],
  },
  {
    id: 'biwa', card: '琵', name: '琵琶',
    hint: '人の手を離れた道具', riddle: '弾き手のいない四つの糸',
    candidates: ['karakasa', 'biwa', 'katawaguruma'],
  },
  {
    id: 'katawaguruma', card: '輪', name: '片輪車',
    hint: '夜道に長く引くもの', riddle: '片方だけの轍',
    candidates: ['rokurokubi', 'okuriokami', 'katawaguruma'],
  },
  {
    id: 'hitotsume', card: '目', name: '一つ目小僧',
    hint: '夜に出くわす顔', riddle: '帳面をつける子',
    candidates: ['hitotsume', 'rokurokubi', 'karakasa'],
  },
  {
    id: 'rokurokubi', card: '首', name: 'ろくろ首',
    hint: '高みからのぞく顔', riddle: '夜だけ遠出する顔',
    candidates: ['rokurokubi', 'tengu', 'hitotsume'],
  },
  {
    id: 'kitsune', card: '狐', name: '狐',
    hint: '化けて歩く獣', riddle: '装束を改める者',
    candidates: ['nekomata', 'okuriokami', 'kitsune'],
  },
  {
    id: 'nekomata', card: '猫', name: '猫又',
    hint: '尾で人を驚かすもの', riddle: '尾の裂けた噂',
    candidates: ['nue', 'nekomata', 'kitsune'],
  },
  {
    id: 'okuriokami', card: '狼', name: '送り狼',
    hint: 'ひとりの夜に会うもの', riddle: '後ろの足音',
    candidates: ['onibi', 'kitsune', 'okuriokami'],
  },
  {
    id: 'tengu', card: '天', name: '天狗',
    hint: '空から来るもの', riddle: '晴れた空の石',
    candidates: ['nue', 'tengu', 'onibi'],
  },
  {
    id: 'nue', card: '鵺', name: '鵺',
    hint: '姿より先に知れるもの', riddle: '名の無い鳴き声',
    candidates: ['nue', 'okuriokami', 'tengu'],
  },
];

export const findYokai = (id: string): Yokai | undefined => ROSTER.find((yokai) => yokai.id === id);
