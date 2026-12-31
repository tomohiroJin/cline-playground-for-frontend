import { findYokai, ROSTER } from './roster';
import { SOLVE_ORDER } from './solve-order';

/** 仕様の期待値（design.md 2章の名簿）。「札:名前」を並び順のとおりに並べたもの */
const EXPECTED_ROSTER =
  '鬼:青鬼,火:鬼火,傘:唐傘,琵:琵琶,輪:片輪車,目:一つ目小僧,首:ろくろ首,狐:狐,猫:猫又,狼:送り狼,天:天狗,鵺:鵺';

/** 仕様の期待値（design.md 2章の「宵の謎かけ」）。並び順のとおり */
const EXPECTED_RIDDLES = [
  '先に立つ青',
  '誰も持たない灯',
  '開けば人、閉じれば棒',
  '弾き手のいない四つの糸',
  '片方だけの轍',
  '帳面をつける子',
  '夜だけ遠出する顔',
  '装束を改める者',
  '尾の裂けた噂',
  '後ろの足音',
  '晴れた空の石',
  '名の無い鳴き声',
];

/** 仕様の期待値（story-brushup.md 2.1「写す前に読める控え」）。並び順のとおり */
const EXPECTED_HINTS = [
  '先を行くもの',
  '火をまとうもの',
  '足の足りぬもの',
  '人の手を離れた道具',
  '夜道に長く引くもの',
  '夜に出くわす顔',
  '高みからのぞく顔',
  '化けて歩く獣',
  '尾で人を驚かすもの',
  'ひとりの夜に会うもの',
  '空から来るもの',
  '姿より先に知れるもの',
];

describe('ROSTER（名簿）', () => {
  it('12体の札と名前と並び順が、仕様の期待値と一致する（品質ゲート9）', () => {
    expect(ROSTER.map((yokai) => `${yokai.card}:${yokai.name}`).join(',')).toBe(EXPECTED_ROSTER);
  });

  it('謎かけと並び順が、仕様の期待値と一致する（品質ゲート9）', () => {
    expect(ROSTER.map((yokai) => yokai.riddle)).toEqual(EXPECTED_RIDDLES);
  });

  it('写す前に読める控えが、仕様の期待値と一致する', () => {
    expect(ROSTER.map((yokai) => yokai.hint)).toEqual(EXPECTED_HINTS);
  });

  it('写す前に読める控えは、名簿のどの名前も含まない（品質ゲート7）', () => {
    expect(ROSTER.filter(({ hint }) => ROSTER.some(({ name }) => hint.includes(name)))).toEqual([]);
  });

  it('id は重複しない', () => {
    expect(new Set(ROSTER.map((yokai) => yokai.id)).size).toBe(ROSTER.length);
  });

  it.each(ROSTER.map((yokai) => [yokai.name, yokai] as const))(
    '%s の謎かけは、その名前を含まない（品質ゲート7）',
    (_, yokai) => {
      expect(yokai.riddle).not.toContain(yokai.name);
    },
  );

  it('どの謎かけも、名簿のどの名前も含まない（品質ゲート7）', () => {
    const leaks = ROSTER.flatMap((yokai) =>
      ROSTER.filter((other) => yokai.riddle.includes(other.name)).map((other) => `${yokai.riddle}←${other.name}`),
    );

    expect(leaks).toEqual([]);
  });
});

/** 仕様の期待値（story-brushup.md 2.1「見立ての札」）。控え: 候補の3体 */
const EXPECTED_CANDIDATES: Readonly<Record<string, ReadonlyArray<string>>> = {
  oni: ['oni', 'hitotsume', 'onibi'],
  onibi: ['onibi', 'katawaguruma', 'kitsune'],
  karakasa: ['karakasa', 'katawaguruma', 'onibi'],
  biwa: ['biwa', 'karakasa', 'katawaguruma'],
  katawaguruma: ['katawaguruma', 'okuriokami', 'rokurokubi'],
  hitotsume: ['hitotsume', 'karakasa', 'rokurokubi'],
  rokurokubi: ['rokurokubi', 'tengu', 'hitotsume'],
  kitsune: ['kitsune', 'nekomata', 'okuriokami'],
  nekomata: ['nekomata', 'kitsune', 'nue'],
  okuriokami: ['okuriokami', 'onibi', 'kitsune'],
  tengu: ['tengu', 'nue', 'onibi'],
  nue: ['nue', 'okuriokami', 'tengu'],
};

describe('見立ての札', () => {
  it.each(ROSTER.map((yokai) => [yokai.name, yokai] as const))('%s の札は、仕様の3体である', (_, { id, candidates }) => {
    expect([...candidates].sort()).toEqual([...(EXPECTED_CANDIDATES[id] ?? [])].sort());
  });

  it('正解の位置は、左・中・右に4体ずつで、解く順番で同じ位置が3つ続かない', () => {
    const positions = SOLVE_ORDER.map((id) => findYokai(id)?.candidates.indexOf(id) ?? -1);
    const repeated = positions.some((position, index) => position === positions[index + 1] && position === positions[index + 2]);

    expect([[0, 1, 2].map((place) => positions.filter((position) => position === place).length), repeated]).toEqual([[4, 4, 4], false]);
  });
});

describe('findYokai', () => {
  it('id から名簿の1体を引く', () => {
    expect(findYokai('karakasa')?.name).toBe('唐傘');
  });

  it('名簿に無い id には undefined を返す', () => {
    expect(findYokai('kappa')).toBeUndefined();
  });
});
