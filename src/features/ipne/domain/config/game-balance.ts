/**
 * ゲームバランス定数
 *
 * 全バランス関連のマジックナンバーを一箇所に集約し、
 * バランス調整を容易にする。
 */

export const GAME_BALANCE = {
  /** 戦闘関連 */
  combat: {
    /** 基本攻撃クールダウン（ms） */
    baseCooldownMs: 500,
    /** ノックバック距離（マス） */
    knockbackDistance: 1,
    /** ノックバック持続時間（ms） */
    knockbackDurationMs: 200,
    /** 無敵持続時間（ms） */
    invincibleDurationMs: 1000,
    /** プレイヤー基本攻撃ダメージ */
    playerAttackDamage: 1,
  },

  /** 回避（移動先へ一気に抜ける動き） */
  dash: {
    /** 進む距離（マス） */
    distance: { warrior: 2, thief: 3 },
    /** 再使用までの時間（ms） */
    cooldownMs: { warrior: 1200, thief: 900 },
    /** 回避の長さ（ms）。この間は攻撃を受けない */
    durationMs: 250,
  },

  /** 見切り（当たる直前の回避） */
  focus: {
    /** 攻撃が当たるまでの残りがこれ以内なら見切りになる（ms） */
    windowMs: 450,
    /** 相手がひるみ、こちらの攻撃が強くなる時間（ms）。軽い盗賊ほど長い */
    durationMs: { warrior: 1500, thief: 1900 },
    /** その間のダメージの倍率 */
    damageMultiplier: { warrior: 2, thief: 3 },
  },

  /** 職業技と気力 */
  skill: {
    maxGauge: 100,
    /** 攻撃を1体に当てたとき・倒したとき・見切ったときにたまる気力 */
    gaugePerHit: 4,
    gaugePerKill: 8,
    gaugePerFocus: 25,
    /** 技を出している間、攻撃を受けない時間（ms） */
    invincibleMs: 300,
    /** 旋風斬り（戦士） */
    whirlwind: { range: 2, damageMultiplier: 2, knockbackDistance: 2 },
    /** 影走り（盗賊） */
    shadowRun: { range: 5, damageMultiplier: 3 },
  },

  /** 調査地点 */
  survey: {
    /** 1か所の調査にかかる時間（ms） */
    durationMs: 2500,
    /** 調査が進む距離（縦横の合計マス数） */
    reach: 1,
    /** 警報で現れる敵の、プレイヤーからの距離（マス） */
    reinforcementMinDistance: 3,
    reinforcementMaxDistance: 6,
    /** 警報で現れた敵が動き出すまでの時間（ms） */
    reinforcementDelayMs: 900,
    /** 最終評価で、調査1件につき経過時間から引く時間（ms） */
    ratingBonusMs: 20000,
  },

  /** 調査の成果（調査を終えるたびに1つ選ぶ、レベルとは別の強化） */
  insights: {
    /** 一度に出す候補の数 */
    offerSize: 3,
    /** 見切りの刃: 見切った後のダメージ倍率の上乗せ */
    focusMultiplier: 0.5,
    /** 先読み: 見切りになる間の延長（ms） */
    focusWindowMs: 75,
    /** 生還の意志: 最大 HP の上乗せ */
    maxHp: 3,
    /** 長い踏み込み: 回避で進む距離の上乗せ（マス） */
    dashDistance: 1,
    /** 奥義: 技の威力の上乗せ（元の威力に対する割合） */
    skillPower: 0.5,
    /** 速記: 調査の速さの上乗せ（元の速さに対する割合） */
    surveySpeed: 0.4,
    /** 静かな手: 警報で現れる敵の減る数 */
    quietAlarm: 1,
  },

  /** 層ごとの仕掛け */
  layer: {
    /** 道が塞がる場所の、調査地点からの距離（マス） */
    sealDistance: 4,
    /** 調べ終えなくても道が開くまでの時間（ms） */
    sealDurationMs: 9000,
    /** 脈の1周（ms）と、そのうち光っている時間（ms） */
    pulsePeriodMs: 7000,
    pulseBeatMs: 2500,
    /** 光りだす前に、前ぶれを見せる時間（ms） */
    pulseWarningMs: 800,
    /** 光っている間の、敵の動きと調査の速さの倍率 */
    pulseEnemySpeed: 1.6,
    pulseSurveySpeed: 2,
  },

  /** 回復関連 */
  regen: {
    /** 基本回復間隔（ms） */
    baseIntervalMs: 12000,
    /** healBonus 1ポイントあたりの短縮量（ms） */
    reductionPerBonus: 1000,
    /** 最短回復間隔（ms） */
    minIntervalMs: 5000,
    /** 基本回復量 */
    baseHealAmount: 1,
  },

  /** 移動関連 */
  movement: {
    /** 基本移動間隔（ms） */
    baseMoveIntervalMs: 140,
    /** 初回移動遅延（ms） */
    initialMoveDelayMs: 180,
    /** 速度低下時の倍率（0.5 = 50%低下） */
    slowedSpeedMultiplier: 0.5,
  },

  /** 敵AI関連 */
  enemyAi: {
    /** AI更新間隔（ms） */
    updateIntervalMs: 200,
    /** 追跡タイムアウト（ms） */
    chaseTimeoutMs: 3000,
    /** 敵の攻撃クールダウン（ms） */
    attackCooldownMs: 1000,
    /** ボスの攻撃クールダウン（ms） */
    bossAttackCooldownMs: 700,
    /**
     * 攻撃の前の構え（ms）。攻撃の間隔（クールダウン）は構えに入った時から数える
     *
     * 敵は200msごとに動くので、実際に当たるのは次の更新（通常400ms・ボス800ms）になる。
     */
    attackWindupMs: 300,
    /**
     * ボス（ミニボス・メガボスを含む）の構え（ms）。層の番人だけは、層ごとの間合いを使う（stage-config.ts）
     *
     * 500ms では、隣から射程の外まで3マス下がる間に当たり、足の遅い戦士は避けるほど損をした。
     */
    bossAttackWindupMs: 700,
    /** ボスが突進しうる最大の距離（マス） */
    lungeMaxDistance: 4,
    /** ボスが突進する確率（2マス以内） */
    lungeNearChance: 0.55,
    /** ボスが突進する確率（それより遠いとき） */
    lungeFarChance: 0.4,
    /** 遠距離敵が維持したい距離（マス） */
    rangedPreferredDistance: 3,
    /** 敵攻撃アニメーション持続時間（ms） */
    attackAnimDurationMs: 300,
    /** 構えの後の攻撃アニメーション時間（ms）。溜めの絵（前40%）は構えの間に見せ終えている */
    strikeAnimDurationMs: 180,
  },

  /** コンボ関連 */
  combo: {
    /** コンボ有効時間窓（ms） */
    windowMs: 3000,
    /** コンボ表示の最小値 */
    minDisplay: 2,
    /** 最大エフェクト倍率 */
    maxEffectMultiplier: 1.8,
    /** 最大エフェクト倍率に達するコンボ数 */
    maxEffectCombo: 10,
    /** 撃破した敵が回復薬を落としうるコンボ数 */
    healDropMinCombo: 3,
    /** そのときに落とす確率 */
    healDropRate: 0.15,
  },

  /** 特性（能力値の +1 ではない強化） */
  perks: {
    /** 戦利の活力: 撃破ごとの回復量 */
    killHealAmount: 1,
    /** 剛撃: ノックバック距離（マス） */
    heavyBlowDistance: 2,
    /** 背水: 効果が出る HP の割合 */
    lastStandHpRatio: 0.3,
    /** 背水: 攻撃力の上乗せ */
    lastStandAttackBonus: 2,
    /** 不意打ち: ダメージの倍率 */
    ambushMultiplier: 2,
    /** 残影: 無敵時間の倍率 */
    afterimageInvincibleMultiplier: 1.5,
    /** 残心: 見切りの後に攻められる時間の延長（ms） */
    lingeringFocusMs: 800,
    /** 軽業: 次に回避できるまでの時間の倍率 */
    lightStepCooldownRatio: 0.7,
    /** 練気: 気力のたまり方の倍率 */
    innerFireGaugeMultiplier: 1.5,
  },

  /** プレイヤー関連 */
  player: {
    /** 戦士の初期値 */
    warrior: {
      initialHp: 20,
      attackPower: 2,
      attackRange: 1,
      moveSpeed: 4,
      attackSpeed: 0.7,
      healBonus: 1,
    },
    /** 盗賊の初期値 */
    thief: {
      initialHp: 14,
      attackPower: 1,
      attackRange: 1,
      moveSpeed: 6,
      attackSpeed: 1.0,
      healBonus: 0,
    },
    /** 能力値の上限 */
    statLimits: {
      attackPower: 10,
      attackRange: 3,
      moveSpeed: 8,
      attackSpeed: 0.5,
      healBonus: 5,
    },
    /** レベルアップで一度に出す強化の数 */
    upgradeOfferSize: 3,
    /** 最大レベル */
    maxLevel: 22,
  },

  /** 敵タイプ別ステータス */
  enemy: {
    patrol: {
      hp: 4,
      damage: 1,
      speed: 2,
      detectionRange: 5,
      chaseRange: 8,
      attackRange: 3,
    },
    charge: {
      hp: 3,
      damage: 2,
      speed: 5,
      detectionRange: 6,
      chaseRange: 10,
      attackRange: 1,
    },
    ranged: {
      hp: 3,
      damage: 1,
      speed: 1.5,
      detectionRange: 7,
      chaseRange: 10,
      attackRange: 4,
    },
    specimen: {
      hp: 1,
      damage: 0,
      speed: 4,
      detectionRange: 4,
      chaseRange: undefined,
      attackRange: 0,
    },
    boss: {
      hp: 35,
      damage: 4,
      speed: 1.5,
      detectionRange: 8,
      chaseRange: 15,
      attackRange: 3,
    },
    miniBoss: {
      hp: 15,
      damage: 3,
      speed: 2,
      detectionRange: 7,
      chaseRange: 12,
      attackRange: 2,
    },
    megaBoss: {
      hp: 80,
      damage: 4,
      speed: 1.8,
      detectionRange: 12,
      chaseRange: 20,
      attackRange: 4,
    },
  },
} as const;
