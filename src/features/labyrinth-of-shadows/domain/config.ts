/** 難易度・操作・描画の設定表 */
export const CONFIG = {
  render: { maxDepth: 26, width: 900, height: 560 },
  player: { rotSpeed: 0.003, moveSpeed: 0.0024, radius: 0.2, sprintMult: 1.5 },
  hiding: { drainRate: 0.008, rechargeRate: 0.016, minEnergy: 5 },
  stamina: { drainRate: 0.022, rechargeRate: 0.014 },
  enemy: { minSpawnDist: 10 },  // 迷路2倍拡大に合わせてセル基準の距離も2倍
  /** 開始地点から歩いて何セル以上離すか */
  placement: { minKeyDistance: 9, minExitDistance: 16, minTrapDistance: 5 },
  timing: { invinceDuration: 2500, msgDuration: 2000 },
  score: { damagePenalty: 50 },
  items: {
    speedBoostMult: 1.3,
    mapRevealRadius: 10,  // 迷路2倍拡大に合わせて2倍
  },
  /** 通路を2セル幅にするための拡大率。実際に遊ぶ迷路は1辺が size × mazeScale になる */
  mazeScale: 2,
  /**
   * keyCalls: 鍵を取った音で影が捜しに来る回数（最後の鍵は別。必ず全員が追ってくる）
   * keyCallMinArrival: 気づいてから着くまでの、最低の時間（ms）
   * keyNoiseDuration: 鍵が鳴り続け、隠れない限り居場所が伝わる時間（ms）。0 なら鍵のあった場所を捜すだけ
   * minKeyToExit: 鍵から扉まで歩く、最低の距離（セル）。最後の逃走を短く終わらせない
   * escapeSpeedRatio: 最後の鍵の後に追ってくる速さ。歩く速さに対する倍率（走ると1.5倍）
   */
  difficulties: {
    EASY: {
      size: 9,
      keys: 2,
      traps: 1,
      heals: 2,
      speeds: 1,
      maps: 1,
      time: 200,
      enemySpeed: 0.0014,
      wanderers: 1,
      // 遅く視界も短い追跡型。追跡→見失い→捜索の流れを初級でも体験できるようにする
      chasers: 1,
      teleporters: 0,
      lives: 5,
      label: '初級',
      gradient: 'easy',
      sightRange: 5,
      searchDuration: 2500,
      stonePickups: 2,
      hideSpots: 6,
      // 1つ目の鍵だけ、ゆっくり来る影で隠れる練習をする
      keyCalls: 1,
      keyCallMinArrival: 8000,
      keyNoiseDuration: 0,
      minKeyToExit: 18,
      escapeSpeedRatio: 0.85,
      scoreMultiplier: 1,
    },
    NORMAL: {
      size: 11,
      keys: 3,
      traps: 2,
      heals: 1,
      speeds: 1,
      maps: 1,
      time: 170,
      enemySpeed: 0.0018,
      wanderers: 1,
      chasers: 2,
      teleporters: 0,
      lives: 3,
      label: '中級',
      gradient: 'normal',
      sightRange: 7,
      searchDuration: 4000,
      stonePickups: 2,
      hideSpots: 8,
      keyCalls: 2,
      keyCallMinArrival: 0,
      keyNoiseDuration: 25000,
      minKeyToExit: 24,
      escapeSpeedRatio: 1.4,
      scoreMultiplier: 1.5,
    },
    HARD: {
      size: 14,
      keys: 4,
      traps: 3,
      heals: 1,
      speeds: 1,
      maps: 0,
      time: 140,
      enemySpeed: 0.00216,
      wanderers: 1,
      chasers: 2,
      teleporters: 1,
      lives: 3,
      label: '上級',
      gradient: 'hard',
      sightRange: 9,
      searchDuration: 6000,
      stonePickups: 3,
      hideSpots: 10,
      keyCalls: 3,
      keyCallMinArrival: 0,
      keyNoiseDuration: 12000,
      minKeyToExit: 28,
      escapeSpeedRatio: 1.3,
      scoreMultiplier: 2,
    },
  },
} as const;
