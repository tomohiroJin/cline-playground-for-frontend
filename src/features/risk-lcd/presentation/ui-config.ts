import { MAX_VOLUME } from '../domain/save-data/volume-ops';

// ── 演出タイミング（ms） ──

/** 被弾時のシェイク演出時間 */
export const HIT_SHAKE_MS = 300;
/** 被弾時のフラッシュ演出時間 */
export const HIT_FLASH_MS = 550;
/** シールド消費後の復帰遅延上限 */
export const SHIELD_RESUME_MS = 400;
/** リバイブ後の復帰遅延上限 */
export const REVIVE_RESUME_MS = 500;
/** 死亡演出時間 */
export const DEATH_EFFECT_MS = 700;
/** シェルター吸収時のアート表示時間 */
export const SHELTER_ART_MS = 400;
/** 通常回避時のアート表示時間 */
export const DODGE_ART_MS = 300;
/** ステージクリア表示時間 */
export const STAGE_CLEAR_MS = 1600;
/** アナウンスのモディファイア音声遅延 */
export const ANNOUNCE_MOD_DELAY_MS = 300;
/** アナウンス表示時間（モディファイアあり） */
export const ANNOUNCE_WITH_MOD_MS = 2200;
/** アナウンス表示時間（モディファイアなし） */
export const ANNOUNCE_BASE_MS = 1500;

/** 中断から戻って、動き出すまでの時間 */
export const RESUME_READY_MS = 800;

// ── サイクルの演出 ──

/** 解決タイミングの一時停止比率（step に対する倍率） */
export const RESOLVE_PAUSE_RATIO = 0.9;
/** 解決遅延のオフセット（ROWS に加算するステップ数） */
export const RESOLVE_DELAY_OFFSET = 0.8;

// ヘルプアイテム
export interface HelpItem {
  readonly nm: string;
  readonly ds: string;
}

// ヘルプセクションの型
export interface HelpSection {
  readonly cat: string;
  readonly items: readonly HelpItem[];
}

// ヘルプセクション
export const HELP_SECTIONS: readonly HelpSection[] = [
  {
    cat: '基本ルール',
    items: [
      {
        nm: 'ゲーム概要',
        ds: '3レーンを左右移動し、上から降る障害を避ける。各ステージ規定サイクルをクリアすると次へ進む。',
      },
      {
        nm: 'レーン倍率',
        ds: '各レーンに×1~×8の倍率が設定。高倍率レーンで避けるほど高得点。倍率はヘッダーに表示。',
      },
      {
        nm: '予告(警告段)',
        ds: 'レーンの上の「予告8」は、判定の8段前から光るという意味。数が大きいほど早く気づける。列の短い線が、光り始める所。段数はステージごとに入れ替わる。',
      },
      { nm: 'タイミングバー', ds: 'レーンの下のバーが右端まで伸びた瞬間に判定。それまでに避けるレーンへ移る。' },
      { nm: 'コンボ', ds: '連続回避でコンボ。3連続で×1.5、5連続で×2倍。被弾やシールド発動でリセット。' },
      { nm: 'ニアミス', ds: '障害の隣レーンで回避成功すると「NEAR!」発生。3回以上でクリアボーナス+50。' },
      {
        nm: 'ステージ修飾',
        ds: 'ST2以降60%の確率でランダム修飾が付く。DOUBLE THREAT(障害増),RUSH HOUR(加速),BONUS ROUND(得点×2)等。',
      },
    ],
  },
  {
    cat: '後半の仕掛け',
    items: [
      { nm: '同時障害', ds: 'ST3以降は、2つのレーンに同時に落ちることがある。空くレーンは必ず1つ残る。' },
      {
        nm: 'フェイク「SAFE?」',
        ds: 'ST4以降に出る。?の列は、落ちてくる場合と消える場合がある。途中で ╳ に変われば危険、SAFE に変われば安全。予告が短いレーンほど変わるのが遅い。',
      },
      { nm: '凍結 (FROZEN)', ds: '一発逆転型のシールドが発動すると5サイクル凍結。避けても0点になる。コンボは伸び、障害には当たる。' },
      { nm: 'HIGH RISK', ds: '最も高い倍率のレーンか、×4以上のレーンで避けた回数。結果画面に出る。' },
    ],
  },
  {
    cat: 'クリア後',
    items: [
      { nm: 'EXTRA', ds: '全ステージをクリアすると、終わりのない EXTRA へ続けられる。段が進むほど速く、同時障害も増える。避難所は使えない。倒れてもクリアの記録は残る。' },
      { nm: 'ランク', ds: 'クリアすればB以上。5000点でA、7000点でS、15000点でS+。EXTRA で稼いだ点も入る。' },
      { nm: 'ベスト', ds: '全体・その日のデイリー・装備の組み合わせごとに残る。更新すると結果画面に NEW BEST と出る。' },
    ],
  },
  {
    cat: '練習・中断・音量',
    items: [
      { nm: 'PRACTICE', ds: '本番で到達したステージと、付ける修飾を選んで練習できる。スコアと PT は残らない。' },
      { nm: '中断', ds: 'プレイ中に Esc キーか、右上の Ⅱ。再開・音量・タイトルへ戻る、を選べる。戻るとそのランの記録と PT は残らない。' },
      { nm: 'SOUND', ds: 'タイトルか中断中に、音量を3段階と消音から選べる。' },
    ],
  },
  {
    cat: 'パーク一覧 (BUFF)',
    items: [
      { nm: '◉ 鷹の目', ds: '全レーンの予告段数+1。重複可能。' },
      { nm: '$ 欲深き者', ds: '全スコア×1.3倍。重複可能。' },
      { nm: '⚡ 連鎖増幅', ds: 'コンボ倍率+0.5。3コンボ以上で効果発揮。' },
      { nm: '◆ 緊急防壁', ds: 'シールド+1。被弾を1回無効化。' },
      { nm: '◷ 時の砂', ds: 'ゲーム速度-15%。判断時間が増える。' },
      { nm: '♥ 不屈の魂', ds: '死亡時に1回復活。' },
      { nm: '▶ 高倍強化', ds: '最大倍率レーン×2。ハイリスク信者と相性◎。' },
      { nm: '◀ 安全投資', ds: '最低倍率レーン×2。慎重派と好相性。' },
    ],
  },
  {
    cat: 'パーク一覧 (RISK)',
    items: [
      { nm: '! ギャンブラー', ds: 'スコア×1.8だが予告-1段。' },
      { nm: '» 加速報酬', ds: '速度+20%だがスコア×1.5。' },
      { nm: '✕ 盲目の道', ds: 'ランダム1レーンの予告が-3段。×1.4倍。' },
      { nm: '▌ 狭路', ds: '1レーンが避難所になる。1ステージに2回まで障害を防ぐが、その間は0点。使い切ると、次のステージまで普通のレーンに戻る。×1.6倍。' },
    ],
  },
  {
    cat: 'PLAYスタイル',
    items: [
      { nm: 'STANDARD', ds: 'バランス型。倍率×1/×2/×4。' },
      { nm: 'ハイリスク信者', ds: '最大×8。1レーンが避難所になる(1ステージ2回まで防ぐ/0点)。死亡PT+50%。' },
      { nm: '慎重派', ds: '安全レーン×3。クリアBONUS+100%。' },
      { nm: '瞬間判断型', ds: '移動CD-40%/予告+2/加速+25%。' },
      { nm: '一発逆転型', ds: '各ST1回シールド。発動後5CY凍結。' },
      { nm: '複数装備', ds: 'UNLOCKで「スタイル複合」「三重」購入で複数装備可能。' },
    ],
  },
  {
    cat: 'デイリー',
    items: [
      { nm: '全員同じ条件', ds: '同じ日なら障害・修飾・パーク候補の並びが全員同じ。装備は STANDARD、UNLOCK の効果はなし。全5ステージ。' },
      { nm: '◇ ゴースト', ds: '2回目からは、その日の自己ベストの動きを ◇ で表示。直前のサイクルで居た場所を示す。共有 URL から始めると、共有した人の動きになる。' },
    ],
  },
  {
    cat: 'ポイント&UNLOCK',
    items: [
      { nm: 'ポイント獲得', ds: '終了時スコア10%をPT加算。死亡PTボーナスや黄金のオーラで増加。' },
      { nm: 'セーブ', ds: 'PT・購入済み・装備はブラウザのローカルストレージに自動保存。' },
      { nm: 'おすすめ順', ds: '危険強調(50)→タイミングバー(80)→スタイル→複合(350)→拡張(400)→裏ST(800)' },
      { nm: '表示の補助', ds: '危険強調(50):障害の予告が出たレーンを列ごと濃くする。「SAFE?」は正体が分かるまで濃くならない。タイミングバー+(80):判定までのバーを太く、目盛り付きにする。' },
      { nm: '高額アイテム', ds: '神託の目(1500):全予告+2段。黄金のオーラ(3000):獲得PT永久×2。' },
    ],
  },
];

// メニュー項目
export const MENUS: readonly string[] = ['GAME START', 'DAILY', 'PRACTICE', 'PLAY STYLE', 'UNLOCK', 'HELP', 'SOUND'];
export const MENU_SOUND = 6;

// 中断メニューの項目
export const PAUSE_RESUME = 0;
export const PAUSE_SOUND = 1;
export const PAUSE_QUIT = 2;

// 全クリア後の選択肢
export const CLEAR_CONTINUE = 0;
export const CLEAR_FINISH = 1;

// 練習の設定画面の項目
export const PRACTICE_STAGE = 0;
export const PRACTICE_MOD = 1;
export const PRACTICE_START = 2;
export const PRACTICE_BACK = 3;

/** チュートリアルで、実際に動いて避けるステップ */
export const TUTORIAL_TRY_STEP = 1;
/** そのステップで障害が落ちてくるレーン */
export const TUTORIAL_DANGER_LANE = 1;

/** チュートリアルで、待つレーンを選ぶステップ */
export const TUTORIAL_BET_STEP = 2;

/** 待つレーンの選択肢。並び順は、選ぶときに押す ◀ ▶ の向きに合わせる */
export const TUTORIAL_BETS = [
  { mult: 1, forecast: 8, note: '早く気づけて、逃げる時間がある。\nでも点は少ない。' },
  { mult: 4, forecast: 2, note: '点は4倍。でも光ってから\n判定まで2段しかない。' },
] as const;

/** 音量の段階の表示 */
export const volumeLabel = (volume: number): string =>
  volume === 0 ? 'OFF' : '■'.repeat(volume) + '□'.repeat(MAX_VOLUME - volume);
