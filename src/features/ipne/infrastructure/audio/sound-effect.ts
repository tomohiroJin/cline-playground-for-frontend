/**
 * IPNE 効果音モジュール
 *
 * Web Audio APIを使用して8bit風レトロサウンドを生成
 */

import {
  SoundEffectType,
  SoundEffectTypeValue,
  SoundConfig,
  AudioSettings,
  DEFAULT_AUDIO_SETTINGS,
} from '../../domain/types/audio';
import { getAudioContext, isAudioInitialized } from './audio-context';

/** 効果音設定マップ */
const SOUND_CONFIGS: Record<SoundEffectTypeValue, SoundConfig> = {
  // ★★★ 高優先度
  [SoundEffectType.PLAYER_DAMAGE]: {
    frequency: 200,
    type: 'sawtooth',
    duration: 0.2,
    gain: 0.5,
    sweep: 80,
  },
  [SoundEffectType.ENEMY_KILL]: {
    frequency: 400,
    type: 'square',
    duration: 0.15,
    gain: 0.45,
    sweep: 800,
  },
  [SoundEffectType.BOSS_KILL]: {
    frequency: 523,
    type: 'square',
    duration: 0.5,
    gain: 0.5,
  },
  [SoundEffectType.GAME_CLEAR]: {
    frequency: 523,
    type: 'sine',
    duration: 0.5,
    gain: 0.5,
  },
  [SoundEffectType.GAME_OVER]: {
    frequency: 300,
    type: 'sawtooth',
    duration: 0.4,
    gain: 0.45,
    sweep: 100,
  },
  [SoundEffectType.LEVEL_UP]: {
    frequency: 440,
    type: 'sine',
    duration: 0.3,
    gain: 0.5,
  },
  // ★★ 中優先度
  [SoundEffectType.ATTACK_HIT]: {
    frequency: 600,
    type: 'square',
    duration: 0.08,
    gain: 0.4,
  },
  [SoundEffectType.ITEM_PICKUP]: {
    frequency: 800,
    type: 'sine',
    duration: 0.1,
    gain: 0.35,
    sweep: 1200,
  },
  [SoundEffectType.HEAL]: {
    frequency: 600,
    type: 'sine',
    duration: 0.15,
    gain: 0.35,
    sweep: 900,
  },
  // 罠発動音: 警告感のある不快な音
  [SoundEffectType.TRAP_TRIGGERED]: {
    frequency: 150,
    type: 'sawtooth',
    duration: 0.15,
    gain: 0.45,
    sweep: 300,
  },
  // === 新規 12 種 ===
  // 移動音: 軽い足音（ピッ）
  [SoundEffectType.MOVE_STEP]: {
    frequency: 1200,
    type: 'sine',
    duration: 0.04,
    gain: 0.15,
  },
  // 壁衝突: 低い衝突音
  [SoundEffectType.WALL_BUMP]: {
    frequency: 80,
    type: 'sawtooth',
    duration: 0.1,
    gain: 0.3,
    sweep: 40,
  },
  // 攻撃振り: 振り下ろし音
  [SoundEffectType.ATTACK_SWING]: {
    frequency: 800,
    type: 'square',
    duration: 0.06,
    gain: 0.3,
    sweep: 400,
  },
  // 空振り: 空気を切る音
  [SoundEffectType.ATTACK_MISS]: {
    frequency: 300,
    type: 'sawtooth',
    duration: 0.08,
    gain: 0.2,
    sweep: 100,
  },
  // 敵ダメージ: 敵被弾音
  [SoundEffectType.ENEMY_DAMAGE]: {
    frequency: 500,
    type: 'square',
    duration: 0.1,
    gain: 0.35,
    sweep: 200,
  },
  // 回避: 上昇スウィープ
  [SoundEffectType.DODGE]: {
    frequency: 900,
    type: 'sine',
    duration: 0.08,
    gain: 0.25,
    sweep: 1400,
  },
  // 鍵取得: メロディで再生するためプレースホルダー
  [SoundEffectType.KEY_PICKUP]: {
    frequency: 659,
    type: 'sine',
    duration: 0.1,
    gain: 0.35,
  },
  // 扉開放: 上昇トーン
  [SoundEffectType.DOOR_OPEN]: {
    frequency: 300,
    type: 'sine',
    duration: 0.2,
    gain: 0.35,
    sweep: 600,
  },
  // 速度上昇: 長い上昇スウィープ
  [SoundEffectType.SPEED_BOOST]: {
    frequency: 400,
    type: 'sine',
    duration: 0.3,
    gain: 0.3,
    sweep: 1200,
  },
  // 壁破壊: 崩壊音
  [SoundEffectType.WALL_BREAK]: {
    frequency: 100,
    type: 'sawtooth',
    duration: 0.15,
    gain: 0.4,
    sweep: 50,
  },
  // テレポート: ワープ音（往復スウィープ）
  [SoundEffectType.TELEPORT]: {
    frequency: 600,
    type: 'sine',
    duration: 0.25,
    gain: 0.3,
    sweep: 1800,
  },
  // 死亡: メロディで再生するためプレースホルダー
  [SoundEffectType.DYING]: {
    frequency: 440,
    type: 'sawtooth',
    duration: 0.15,
    gain: 0.45,
  },
  // 身をかわす: 風を切る短い下降音
  [SoundEffectType.DASH]: {
    frequency: 700,
    type: 'triangle',
    duration: 0.12,
    gain: 0.35,
    sweep: 180,
  },
  // 見切り: 高く澄んだ上昇音
  [SoundEffectType.FOCUS]: {
    frequency: 1100,
    type: 'sine',
    duration: 0.3,
    gain: 0.4,
    sweep: 2200,
  },
  // 職業技: 太い上昇音
  [SoundEffectType.SKILL]: {
    frequency: 160,
    type: 'sawtooth',
    duration: 0.35,
    gain: 0.45,
    sweep: 900,
  },
  // 警報・調査完了: メロディで再生するためプレースホルダー
  [SoundEffectType.ALARM]: {
    frequency: 880,
    type: 'square',
    duration: 0.12,
    gain: 0.35,
  },
  [SoundEffectType.SURVEY_COMPLETE]: {
    frequency: 587,
    type: 'sine',
    duration: 0.12,
    gain: 0.35,
  },
};

/** ゲームクリア時のメロディ */
const CLEAR_MELODY: readonly [number, number][] = [
  [523, 0.12], // C5
  [587, 0.12], // D5
  [659, 0.12], // E5
  [698, 0.12], // F5
  [784, 0.2],  // G5
  [0, 0.08],   // 休符
  [784, 0.12], // G5
  [880, 0.12], // A5
  [988, 0.12], // B5
  [1047, 0.35], // C6
];

/** ゲームオーバー時のメロディ */
const GAME_OVER_MELODY: readonly [number, number][] = [
  [392, 0.25], // G4
  [349, 0.25], // F4
  [330, 0.25], // E4
  [294, 0.35], // D4
  [0, 0.15],   // 休符
  [262, 0.2],  // C4
  [247, 0.2],  // B3
  [220, 0.3],  // A3
  [0, 0.1],    // 休符
  [196, 0.5],  // G3
];

/** レベルアップ時のメロディ */
const LEVEL_UP_MELODY: readonly [number, number][] = [
  [523, 0.1],  // C5
  [659, 0.1],  // E5
  [784, 0.1],  // G5
  [1047, 0.15], // C6
  [0, 0.05],   // 休符
  [1047, 0.1], // C6
  [1175, 0.2], // D6
];

/** ボス撃破時のメロディ（勝利のファンファーレ風） */
const BOSS_KILL_MELODY: readonly [number, number][] = [
  [523, 0.12],  // C5
  [659, 0.12],  // E5
  [784, 0.12],  // G5
  [1047, 0.25], // C6
  [0, 0.05],    // 休符
  [784, 0.1],   // G5
  [1047, 0.3],  // C6
];

/** 鍵取得時のメロディ（3音上昇） */
const KEY_PICKUP_MELODY: readonly [number, number][] = [
  [659, 0.1],  // E5
  [784, 0.1],  // G5
  [1047, 0.2], // C6
];

/** 死亡時のメロディ（下降、不穏） */
const DYING_MELODY: readonly [number, number][] = [
  [440, 0.15],  // A4
  [370, 0.15],  // F#4
  [330, 0.15],  // E4
  [262, 0.2],   // C4
  [0, 0.1],     // 休符
  [220, 0.15],  // A3
  [196, 0.3],   // G3
  [165, 0.4],   // E3
];

/** 調査の警報（2音の繰り返し） */
const ALARM_MELODY: readonly [number, number][] = [
  [880, 0.12], // A5
  [622, 0.12], // D#5
  [880, 0.12], // A5
  [622, 0.18], // D#5
];

/** 調査を終えたとき（静かに落ち着く） */
const SURVEY_COMPLETE_MELODY: readonly [number, number][] = [
  [587, 0.1],  // D5
  [784, 0.1],  // G5
  [880, 0.1],  // A5
  [1175, 0.3], // D6
];

/** 現在の音声設定 */
let currentSettings: AudioSettings = { ...DEFAULT_AUDIO_SETTINGS };

/**
 * 単音を再生する
 * @param config 音設定
 * @param startTime 再生開始時間
 * @param volumeMultiplier 音量倍率
 */
function playTone(
  config: SoundConfig,
  startTime: number,
  volumeMultiplier: number
): void {
  const ctx = getAudioContext();
  if (!ctx || !isAudioInitialized()) return;

  try {
    const osc = ctx.createOscillator();
    const gainNode = ctx.createGain();

    osc.connect(gainNode);
    gainNode.connect(ctx.destination);

    osc.type = config.type;
    osc.frequency.setValueAtTime(config.frequency, startTime);

    // スウィープがある場合は周波数を変化させる
    if (config.sweep !== undefined) {
      osc.frequency.exponentialRampToValueAtTime(
        config.sweep,
        startTime + config.duration
      );
    }

    const volume = config.gain * volumeMultiplier;
    gainNode.gain.setValueAtTime(volume, startTime);
    gainNode.gain.exponentialRampToValueAtTime(
      0.001,
      startTime + config.duration * 0.9
    );

    osc.start(startTime);
    osc.stop(startTime + config.duration);
  } catch {
    // 音声再生エラーは無視
  }
}

/**
 * メロディを再生する
 * @param melody メロディノート配列
 * @param volumeMultiplier 音量倍率
 * @param oscillatorType 波形タイプ
 */
function playMelody(
  melody: readonly [number, number][],
  volumeMultiplier: number,
  oscillatorType: OscillatorType = 'sine'
): void {
  const ctx = getAudioContext();
  if (!ctx || !isAudioInitialized()) return;

  try {
    let time = ctx.currentTime;

    melody.forEach(([freq, dur]) => {
      if (freq > 0) {
        const osc = ctx.createOscillator();
        const gainNode = ctx.createGain();

        osc.connect(gainNode);
        gainNode.connect(ctx.destination);

        osc.type = oscillatorType;
        osc.frequency.setValueAtTime(freq, time);

        gainNode.gain.setValueAtTime(volumeMultiplier * 0.25, time);
        gainNode.gain.exponentialRampToValueAtTime(0.001, time + dur * 0.9);

        osc.start(time);
        osc.stop(time + dur);
      }
      time += dur;
    });
  } catch {
    // 音声再生エラーは無視
  }
}

/**
 * 実効音量を計算する
 * @returns SE用の実効音量
 */
function getEffectiveVolume(): number {
  if (currentSettings.isMuted) return 0;
  return currentSettings.masterVolume * currentSettings.seVolume;
}

/**
 * 効果音を再生する
 * @param type 効果音の種類
 */
export function playSoundEffect(type: SoundEffectTypeValue): void {
  const volume = getEffectiveVolume();
  if (volume <= 0) return;

  const ctx = getAudioContext();
  if (!ctx || !isAudioInitialized()) return;

  // 特殊なメロディを持つ効果音はメロディで再生
  if (type === SoundEffectType.GAME_CLEAR) {
    playMelody(CLEAR_MELODY, volume, 'square');
    return;
  }

  if (type === SoundEffectType.GAME_OVER) {
    playMelody(GAME_OVER_MELODY, volume, 'sawtooth');
    return;
  }

  if (type === SoundEffectType.LEVEL_UP) {
    playMelody(LEVEL_UP_MELODY, volume, 'sine');
    return;
  }

  if (type === SoundEffectType.BOSS_KILL) {
    playMelody(BOSS_KILL_MELODY, volume, 'square');
    return;
  }

  if (type === SoundEffectType.KEY_PICKUP) {
    playMelody(KEY_PICKUP_MELODY, volume, 'sine');
    return;
  }

  if (type === SoundEffectType.DYING) {
    playMelody(DYING_MELODY, volume, 'sawtooth');
    return;
  }

  if (type === SoundEffectType.ALARM) {
    playMelody(ALARM_MELODY, volume, 'square');
    return;
  }

  if (type === SoundEffectType.SURVEY_COMPLETE) {
    playMelody(SURVEY_COMPLETE_MELODY, volume, 'sine');
    return;
  }

  // 単音効果音
  const config = SOUND_CONFIGS[type];
  playTone(config, ctx.currentTime, volume);
}

/**
 * 音声設定を更新する
 * @param settings 新しい設定
 */
export function updateSoundSettings(settings: Partial<AudioSettings>): void {
  currentSettings = { ...currentSettings, ...settings };
}

/**
 * 現在の音声設定を取得する
 * @returns 現在の音声設定
 */
export function getSoundSettings(): AudioSettings {
  return { ...currentSettings };
}

/**
 * コンボ数に応じたSEピッチ変化率を返す
 * @param comboCount コンボ数
 * @returns ピッチ率（1.0〜1.4）
 */
export function getComboSePitchRate(comboCount: number): number {
  if (comboCount >= 10) return 1.4;
  if (comboCount >= 7) return 1.3;
  if (comboCount >= 4) return 1.2;
  if (comboCount >= 2) return 1.1;
  return 1.0;
}

/**
 * ピッチを変化させて敵撃破SEを再生する
 * @param comboCount コンボ数
 */
export function playEnemyKillSoundWithPitch(comboCount: number): void {
  const volume = getEffectiveVolume();
  if (volume <= 0) return;

  const ctx = getAudioContext();
  if (!ctx || !isAudioInitialized()) return;

  const pitchRate = getComboSePitchRate(comboCount);
  const config = SOUND_CONFIGS[SoundEffectType.ENEMY_KILL];

  try {
    const osc = ctx.createOscillator();
    const gainNode = ctx.createGain();

    osc.connect(gainNode);
    gainNode.connect(ctx.destination);

    osc.type = config.type;
    const baseFreq = config.frequency * pitchRate;
    osc.frequency.setValueAtTime(baseFreq, ctx.currentTime);

    if (config.sweep !== undefined) {
      osc.frequency.exponentialRampToValueAtTime(
        config.sweep * pitchRate,
        ctx.currentTime + config.duration
      );
    }

    const vol = config.gain * volume;
    gainNode.gain.setValueAtTime(vol, ctx.currentTime);
    gainNode.gain.exponentialRampToValueAtTime(
      0.001,
      ctx.currentTime + config.duration * 0.9
    );

    osc.start(ctx.currentTime);
    osc.stop(ctx.currentTime + config.duration);
  } catch {
    // 音声再生エラーは無視
  }
}

/**
 * 音声設定をリセットする（主にテスト用）
 */
export function resetSoundSettings(): void {
  currentSettings = { ...DEFAULT_AUDIO_SETTINGS };
}

// 便利関数: 各効果音を直接呼び出すヘルパー
export const playPlayerDamageSound = () => playSoundEffect(SoundEffectType.PLAYER_DAMAGE);
export const playEnemyKillSound = () => playSoundEffect(SoundEffectType.ENEMY_KILL);
export const playBossKillSound = () => playSoundEffect(SoundEffectType.BOSS_KILL);
export const playGameClearSound = () => playSoundEffect(SoundEffectType.GAME_CLEAR);
export const playGameOverSound = () => playSoundEffect(SoundEffectType.GAME_OVER);
export const playLevelUpSound = () => playSoundEffect(SoundEffectType.LEVEL_UP);
export const playAttackHitSound = () => playSoundEffect(SoundEffectType.ATTACK_HIT);
export const playItemPickupSound = () => playSoundEffect(SoundEffectType.ITEM_PICKUP);
export const playHealSound = () => playSoundEffect(SoundEffectType.HEAL);
export const playTrapTriggeredSound = () => playSoundEffect(SoundEffectType.TRAP_TRIGGERED);
// 新規 12 種
export const playMoveStepSound = () => playSoundEffect(SoundEffectType.MOVE_STEP);
export const playWallBumpSound = () => playSoundEffect(SoundEffectType.WALL_BUMP);
export const playAttackSwingSound = () => playSoundEffect(SoundEffectType.ATTACK_SWING);
export const playAttackMissSound = () => playSoundEffect(SoundEffectType.ATTACK_MISS);
export const playEnemyDamageSound = () => playSoundEffect(SoundEffectType.ENEMY_DAMAGE);
export const playDodgeSound = () => playSoundEffect(SoundEffectType.DODGE);
export const playKeyPickupSound = () => playSoundEffect(SoundEffectType.KEY_PICKUP);
export const playDoorOpenSound = () => playSoundEffect(SoundEffectType.DOOR_OPEN);
export const playWallBreakSound = () => playSoundEffect(SoundEffectType.WALL_BREAK);
export const playTeleportSound = () => playSoundEffect(SoundEffectType.TELEPORT);
export const playDyingSound = () => playSoundEffect(SoundEffectType.DYING);
export const playDashSound = () => playSoundEffect(SoundEffectType.DASH);
export const playFocusSound = () => playSoundEffect(SoundEffectType.FOCUS);
export const playSkillSound = () => playSoundEffect(SoundEffectType.SKILL);
export const playAlarmSound = () => playSoundEffect(SoundEffectType.ALARM);
export const playSurveyCompleteSound = () => playSoundEffect(SoundEffectType.SURVEY_COMPLETE);
