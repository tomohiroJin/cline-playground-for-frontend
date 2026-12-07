/**
 * 灰燼の城壁 - 敵定義（7種）
 *
 * 設計書 §6。カウンター要求を敵の性質で担う: 鴉(飛行)は対空手段（弩砲・徹甲弩・
 * 落網）を、俊足はテンポの速さを、重装は単体高火力を要求する。
 * 反復7 段階2 で盾衛（装甲）と癒し手（回復）を加えた（設計書 §4.1）。
 *
 * 群れについて: 「範囲攻撃を要求する」は反復2 までの想定だが、反復3 の較正で
 * 明示的に否定されている（範囲攻撃を抜いても 10/20 勝つ。詳細は balance.test.ts の
 * hasMassAnswer と「範囲攻撃と貫通のそれぞれの寄与」参照）。
 * 実際の拘束は「群れをまとめて削る手段（範囲攻撃 **または** 貫通）」であり、
 * どちらか一方を持てば足りる。
 *
 * 位置について: 全ての敵は所属レーンの入口（progress:0）から出現する
 * （フィードバック#4への対応。「経路中盤から出現」という反復2 以前の仕様には
 * 戻していない。spawnAt 参照）。
 */
/** 癒し手の回復（反復7 段階2・設計書 §4.1） */
export interface EnemyHealSpec {
  /** 1回に戻す HP（maxHp を超えない） */
  amount: number;
  /** 回復の間隔（tick）。`tick % intervalTicks === 0` の tick に回復する */
  intervalTicks: number;
  /** 回復が届く距離（セル）。自分自身は含めない */
  radius: number;
}

export interface EnemySpec {
  id: string;
  name: string;
  hp: number;
  /** 移動速度（経路セル/tick） */
  speed: number;
  /** 飛行するか。true の敵には hitsFlying の塔と罠が当たらない */
  flying: boolean;
  /** 止められたときに守り手へ与えるダメージ */
  attack: number;
  /** 攻撃間隔（tick） */
  attackIntervalTicks: number;
  /**
   * 経路外の守り手にも届く攻撃の射程（セル）
   *
   * 0 なら、自分をブロックしている守り手しか殴らない（反復4 までの挙動）。
   * 0 より大きいと、進みながら射程内の守り手を削る（反復5・設計書 §4）。
   * **持たせるのは3種（雑兵・重装・盾衛）だけ。** 俊足・群れ・鴉に持たせると、
   * 群れ22体が同時に削るため上限3 でも盤面が溶ける（設計書 §4.3）。
   * 凍結台本（PLAINS_WAVES）ではこの3種を北レーンにだけ出す（enemies.test.ts）。
   * 反復7 段階3 の本番6ステージは、レーンの性格をマップごとに決めるので中・南にも出す。
   *
   * **この値で難度は較正できない（反復5 の実測）。** 較正の測定器である
   * greedyStrategy は攻撃札を shootingCellFor で置くため経路セルを優先し、
   * ほとんど経路外に置かない。1.5/1.2 → 2.5/2.0 → 3.5/3.0 と上げても20シードの
   * 勝率は1本も動かなかった。摩耗が効いていないのではなく、測定器が拾わない
   * （経路外にしか置かない対照条件では20シード中8シードで弓兵が壊れる）。
   * 難度を動かしたいときは waves.ts の数・タイミングを使うこと。
   */
  attackRange: number;
  /**
   * 装甲（反復7 段階2・設計書 §4.1）。1ヒットごとにこの値を引く（最低0）
   *
   * 省略は0。軽減は domain/combat/damage.ts の applyDamage だけが行う。
   */
  armor?: number;
  /** 回復（反復7 段階2）。持つのは癒し手だけ。処理は domain/combat/enemy-heal.ts */
  heal?: EnemyHealSpec;
}

const ENEMIES: readonly EnemySpec[] = [
  { id: 'grunt', name: '雑兵', hp: 20, speed: 0.1, flying: false, attack: 3, attackIntervalTicks: 20, attackRange: 1.2 },
  { id: 'runner', name: '俊足', hp: 12, speed: 0.18, flying: false, attack: 2, attackIntervalTicks: 12, attackRange: 0 },
  { id: 'swarm', name: '群れ', hp: 8, speed: 0.12, flying: false, attack: 1, attackIntervalTicks: 15, attackRange: 0 },
  { id: 'brute', name: '重装', hp: 60, speed: 0.06, flying: false, attack: 10, attackIntervalTicks: 30, attackRange: 1.5 },
  // **以下は attack（ブロック時の与ダメージ）についての注意であり、attackRange の話ではない。**
  // 鴉の attack は地上化中のみ使う。attack を 0 にすると落網で落とした鴉が壁の前で
  // 何もできず 120tick 膠着し、落網が「足止め」になってしまう（設計書 §8.2）。
  // 一方 attackRange: 0 は意図した設定である——南レーン（俊足・群れ・鴉）に射程を
  // 持たせると群れ22体が上限3 でも盤面を溶かすため（設計書 §4.3）。ここを 0 以外にしないこと。
  { id: 'raven', name: '鴉', hp: 16, speed: 0.14, flying: true, attack: 2, attackIntervalTicks: 20, attackRange: 0 },
  // 反復7 段階2（設計書 §4.1。数値はすべて較正対象）。
  // 盾衛: 装甲4 は弓兵4 を素では通さず、篝火の隣なら1通す（オーラが「通る／通らない」を分ける）。
  // 射程1.5 を持つ。段階2 の暫定ステージでは北レーンにだけ出したが、段階3 の本番ステージでは中・南にも出す。
  // attackIntervalTicks は設計書に無く、重装と同じ 30 とした
  { id: 'warden', name: '盾衛', hp: 45, speed: 0.06, flying: false, attack: 8, attackIntervalTicks: 30, attackRange: 1.5, armor: 4 },
  // 癒し手: attack は設計書に無い。0 にすると壁の前で何もできず膠着するため（鴉と同じ理由）1 とした
  { id: 'mender', name: '癒し手', hp: 18, speed: 0.1, flying: false, attack: 1, attackIntervalTicks: 20, attackRange: 0, heal: { amount: 3, intervalTicks: 40, radius: 1.5 } },
];

const ENEMY_MAP: ReadonlyMap<string, EnemySpec> = new Map(ENEMIES.map((e) => [e.id, e]));

export const ENEMY_IDS: readonly string[] = ENEMIES.map((e) => e.id);

export const getEnemySpec = (id: string): EnemySpec => {
  const spec = ENEMY_MAP.get(id);
  if (!spec) {
    throw new Error(`未知の敵IDです: ${id}`);
  }
  return spec;
};

/**
 * 敵の能力（装甲・回復）。較正の反実仮想で差し替えられるのはこの2つだけ
 *
 * 反復7 段階4（設計書 2026-12-06 §3 `C3`・§5.1 の2）。`C3` は「盾衛から装甲を、
 * 癒し手から回復を取り除いた敵」と比べる。HP・速さ・攻撃・射程・飛行は比べる相手でも
 * 元と同じなので、差し替えの型にそもそも載せない（載せると、`getEnemySpec` を直接読む
 * 移動・出現・ブロックの経路が差し替えを無視し、静かに半分だけ効く口になる）。
 */
export interface EnemyAbilities {
  armor?: number;
  heal?: EnemyHealSpec;
}

/**
 * 敵の id → 差し替える能力
 *
 * 載っている敵は能力をこの値で**置き換える**（省略した能力は「持たない」）。
 * 載っていない敵は製品の定義のまま。製品の表（`ENEMIES`）は書き換えない。
 * 敵の id は変えないので、名前・見た目・`ENEMY_IDS` は製品のまま。
 */
export type EnemyAbilityOverrides = ReadonlyMap<string, EnemyAbilities>;

/** その敵の能力（差し替えがあればそれを、なければ製品の定義を返す） */
export const abilitiesOf = (
  enemyId: string,
  overrides: EnemyAbilityOverrides | undefined
): EnemyAbilities => {
  const override = overrides?.get(enemyId);
  if (override) return { armor: override.armor, heal: override.heal };
  const spec = getEnemySpec(enemyId);
  return { armor: spec.armor, heal: spec.heal };
};
