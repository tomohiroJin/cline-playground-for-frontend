/**
 * ドメイン定数
 * ゲームバランスに関わるマジックナンバーを集約
 */

/** ゲームバランス定数 */
export const GAME_BALANCE = {
  player: {
    MOVE_SPEED: 0.0024,
    /** ストレイフ（横移動）の前進速度に対する倍率 */
    STRAFE_SPEED_MULTIPLIER: 0.8,
  },
  collision: {
    /** アイテム取得距離 */
    ITEM_PICKUP_DISTANCE: 0.5,
    /**
     * 罠の発動距離。壁寄り時の中心オフセット上限
     * (通路半幅0.5 − プレイヤー半径0.2 = 0.3) より小さくし、横移動での回避を可能にする
     */
    TRAP_PICKUP_DISTANCE: 0.28,
    /** 手記の取得距離。壁に貼ってあるので、通りすがりに取れるよう広めにする */
    NOTE_PICKUP_DISTANCE: 0.8,
    /** 出口到達判定距離 */
    EXIT_DISTANCE: 0.55,
    /** 敵との衝突判定距離 */
    ENEMY_COLLISION_DISTANCE: 0.45,
    /** 敵ノックバック距離 */
    ENEMY_KNOCKBACK_DISTANCE: 2.5,
  },
  hiding: {
    /** 隠れ場所の半径（セル）。中心からこの距離までなら隠れられる */
    SPOT_RADIUS: 0.6,
    /** 鍵のそばに置く隠れ場所の、鍵から歩く距離（セル） */
    MIN_KEY_DISTANCE: 4,
    MAX_KEY_DISTANCE: 7,
    /** 鍵は、隠れ場所にできる隅がこの距離（セル）以内に2つある所へ置く */
    REACH_LIMIT: 12,
  },
  enemy: {
    /** BFS パス再計算間隔（ms） */
    PATH_RECALC_INTERVAL: 500,
    /** テレポート型が次に跳ぶまでの時間（ms）。プレイヤーが走り続けているときの長さ */
    TELEPORT_COOLDOWN: 9000,
    /** 走っていない間に、上の時間が進む速さの倍率。隠れている間は進まない */
    TELEPORT_QUIET_RATE: 0.35,
    /** 跳ぶ先の床が歪んでから、現れるまでの時間（ms） */
    WARP_WARNING: 2000,
    /** 現れるときに、プレイヤーから離す最低の距離（セル） */
    WARP_CLEARANCE: 2.5,
    /** テレポート型が見失ってから薄れて消えるまでと、消えている時間（ms） */
    FADE_GRACE: 1200,
    FADE_DURATION: 6000,
    /** テレポート型の追跡開始距離 */
    TELEPORT_CHASE_RANGE: 4,
    /** 徘徊型の速度倍率（eSpeed 全体が下がったため、徘徊型の存在感を維持する補正） */
    WANDERER_SPEED_MULTIPLIER: 1.0,
    /** テレポート型の追跡速度倍率 */
    TELEPORTER_CHASE_SPEED_MULTIPLIER: 0.8,
    /** テレポート型の巡回速度倍率 */
    TELEPORTER_PATROL_SPEED_MULTIPLIER: 0.4,
    /** テレポート先の最小距離 */
    TELEPORT_MIN_DISTANCE: 4.5,
    /** テレポート先の最大距離 */
    TELEPORT_MAX_DISTANCE: 8,
    /** BFS パス到達判定距離 */
    PATH_NODE_REACH_DISTANCE: 0.3,
    /** 初期最遠敵距離（updateEnemies で使用） */
    INITIAL_CLOSEST_DISTANCE: 99,
    /** 視野角の全体角（ラジアン、±60°） */
    FOV_ANGLE: (Math.PI * 2) / 3,
    /** 追跡中に視線を失ってから捜索へ移るまでの猶予（ms） */
    LOSE_SIGHT_GRACE: 2000,
    /** 最終目撃地点への到達判定距離（セル） */
    LAST_SEEN_REACH_DISTANCE: 0.6,
    /** 敵速度の対プレイヤー移動速度比の上限（走り勝てないが視線を切れば撒ける） */
    MAX_SPEED_RATIO: 0.9,
    /** 出現・再出現のとき、プレイヤーから離す最低の距離（セル） */
    MIN_APPEAR_DISTANCE: 6,
    /** 捜索中に目撃地点へ引き戻される距離しきい値（セル） */
    SEARCH_PULL_DISTANCE: 2,
  },
  scoring: {
    /** 鍵取得の基本スコア */
    KEY_BASE_SCORE: 100,
    /** 脱出時、残りライフ1つあたりの加点 */
    LIFE_BONUS: 100,
    /** 一度もダメージを受けずに脱出したときの加点 */
    NO_DAMAGE_BONUS: 300,
    /** 一度も見つからずに脱出したときの加点 */
    STEALTH_BONUS: 500,
    /** 見つかるたびに STEALTH_BONUS から引く量（0 より下がらない） */
    STEALTH_LOSS_PER_SPOTTED: 100,
    /** 鍵の音で来た影を、すべてやり過ごしたときの加点 */
    EVADE_BONUS: 250,
    /** 札で影を1体封じたときの加点 */
    SEAL_BONUS: 150,
    /** 手記1枚の加点 */
    NOTE_BONUS: 200,
    /** 勝利ボーナス */
    VICTORY_BONUS: 500,
    /** ライフ満タン時の回復薬ボーナス */
    HEAL_FULL_BONUS: 50,
    /** コンボ時間窓（ms） */
    COMBO_TIME_WINDOW: 10000,
  },
  timing: {
    /** メッセージ表示時間（ms） */
    MESSAGE_DURATION: 2000,
    /** 加速ブースト持続時間（ms） */
    SPEED_BOOST_DURATION: 7000,
    /** ロック中メッセージ表示間隔（ms） */
    LOCKED_MESSAGE_DURATION: 1500,
    /** 始めに、今夜の気配と手持ちの道具を見せる時間（ms） */
    OMEN_MESSAGE_DURATION: 8000,
    /** 最後の鍵を取ったときの案内の表示時間（ms） */
    ESCAPE_MESSAGE_DURATION: 4500,
    /** ダメージメッセージ表示時間（ms） */
    DAMAGE_MESSAGE_DURATION: 1500,
  },
  items: {
    /** 地図取得後に敵位置をミニマップへ表示する時間（ms） */
    ENEMY_REVEAL_DURATION: 5000,
  },
  stone: {
    /** 初期所持数 */
    INITIAL_COUNT: 3,
    /** 最大所持数 */
    MAX_COUNT: 5,
    /** 石の飛行速度（セル/ms） */
    SPEED: 0.012,
    /** 最大飛距離（セル） */
    THROW_RANGE: 6,
    /** 着地音に敵が反応する半径（セル） */
    NOISE_RADIUS: 5,
  },
  trap: {
    /** 罠作動音に敵が反応する半径（セル）。小石(5)より大きい＝罠の音の方が大きい */
    NOISE_RADIUS: 8,
  },
  keyCall: {
    /** 鍵の音で敵が来るとき、隠れ場所へ歩いて入り終えてから敵が着くまでに残す余裕（ms） */
    HIDE_MARGIN: 3000,
    /** 鍵が鳴っている間の影の速さ。歩く速さに対する倍率（走れば離せるが、歩くと追いつかれる） */
    NOISE_SPEED_RATIO: 1.35,
    /** 同時に来る影どうしの、現れる場所の間隔（セル） */
    APPEAR_GAP: 4,
    /** 鍵のあった場所を捜す時間（ms） */
    SEARCH_DURATION: 3000,
    /** 鍵が鳴っている間に触れた影が、また追い始めるまでの時間（ms） */
    AFTER_HIT_WAIT: 3000,
    /** 見つけられずに闇へ消えてから、また現れるまでの時間（ms） */
    VANISH_DURATION: 15000,
    /** 隠れ場所を覗くときに立ち止まる距離（セル） */
    INSPECT_DISTANCE: 1.3,
    /** 覗き込む時間（ms）。中にいると、終わりに見つかる */
    STARE_DURATION: 1500,
  },
  escape: {
    /** 最後の鍵を取ってから、影が動き出すまでの時間（ms） */
    HEAD_START: 800,
    /** 影をやり過ごした1回につき、目覚めが遅れる時間（ms） */
    HEAD_START_PER_EVADE: 2500,
    /** 影が現れる、プレイヤーから歩く距離の目安（セル） */
    APPEAR_STEPS: 9,
    /** 一度触れた影や、小石に逸れた影が、また追い始めるまでの時間（ms） */
    REJOIN_DELAY: 2500,
  },
  tool: {
    /** 蝋燭のそばで隠れられる半径（セル）と、消えるまでの時間（ms） */
    CANDLE_RADIUS: 0.7,
    CANDLE_DURATION: 20000,
    /** 札を踏んだとみなす半径と、そのとき一緒に封じる半径（セル）、封じている時間（ms） */
    WARD_RADIUS: 0.95,
    SEAL_RADIUS: 3.5,
    SEAL_DURATION: 20000,
    /** 鈴を置いてから鳴るまで・鳴る間隔（ms）・鳴る回数・届く半径（セル） */
    BELL_DELAY: 4000,
    BELL_INTERVAL: 3000,
    BELL_RINGS: 4,
    BELL_RADIUS: 12,
  },
  box: {
    /** ？箱から出る小石の数 */
    STONES: 2,
  },
} as const;
