/**
 * ゲームイベント型定義
 * ドメイン層とインフラ層（AudioService等）を分離するためのイベント
 */
import type { SoundName } from './types';

/** ゲームイベント（副作用のトリガー） */
export type GameEvent =
  | { readonly type: 'SOUND_PLAY'; readonly sound: SoundName; readonly volume: number }
  | {
      readonly type: 'ENEMY_ALERT';
      readonly alert: 'spotted' | 'searching';
      readonly x: number;
      readonly y: number;
    }
  /** 鍵の音で来た影が、見つけられずに闇へ消えた */
  | { readonly type: 'ENEMY_VANISHED' }
  /** 影が、鍵に近い隠れ場所を覗きに向かった */
  | { readonly type: 'ENEMY_INSPECTS' }
  /** テレポート型が見失って、薄れて消えた */
  | { readonly type: 'ENEMY_FADED' }
  /** テレポート型の跳ぶ先が歪み始めた。byNoise は、小石や鈴の音に引かれたとき */
  | { readonly type: 'ENEMY_WARPING'; readonly byNoise: boolean };

/** イベントを生成するヘルパー関数 */
export const createSoundEvent = (sound: SoundName, volume: number): GameEvent => ({
  type: 'SOUND_PLAY',
  sound,
  volume,
});

/** 敵の状態変化アラート（索敵UIのマーカー表示に使う） */
export const createEnemyAlertEvent = (
  alert: 'spotted' | 'searching',
  x: number,
  y: number
): GameEvent => ({ type: 'ENEMY_ALERT', alert, x, y });
