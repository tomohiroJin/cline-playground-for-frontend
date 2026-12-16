/**
 * 灰燼の城壁 - 行動ログの localStorage 実装
 *
 * ラン横断でイベントを追記保存する。読み込み失敗時は空ログに
 * フォールバックし、書き込み失敗はゲーム進行を止めない（記録より進行優先）。
 */
import type {
  PlayLogEventBody,
  PlayLogExport,
  PlayLogPort,
} from '../../application/ports/play-log-port';

// スキーマ v10（反復8）。遠征の開始に stageTempos（ステージの型 rush/late）を足した版。
//   v9 のログは型を持たず、反復8 の判定に混ぜられないためキーを変更している。
// スキーマ v9（反復7 段階3。段階3 で暫定ステージを本番6ステージに置き換えた）。
// 暫定ステージ（prov-t*。すべて平原）を遊んだ v8 のログと混ざらないようキーを変更している
// （判定項目3 の再演ペアはステージの id で組むため。段階3 の設計書 §7.1）。
// v8 は `card_acquired` → `card_upgraded`（獲得を強化に作り直した）版。
// v7 は段階2 で expedition_abandoned・enemy_inspected と inspect_opened.duringCardSelection を
// 足した版。キーが別なので古いデータを読みに行かず、判定前に旧ログを消す作業も要らない。
// v6・v7・v8・v9 のログは各自のキーに残り、読まれない。
export const PLAY_LOG_STORAGE_KEY = 'ashen-rampart:play-log-v10';

const SCHEMA_VERSION = 10;

const emptyExport = (): PlayLogExport => ({ version: SCHEMA_VERSION, events: [] });

const isPlayLogExport = (value: unknown): value is PlayLogExport =>
  typeof value === 'object' &&
  value !== null &&
  'version' in value &&
  typeof (value as { version: unknown }).version === 'number' &&
  'events' in value &&
  Array.isArray((value as { events: unknown }).events);

export class LocalStoragePlayLog implements PlayLogPort {
  record(event: PlayLogEventBody): void {
    const current = this.exportAll();
    current.events.push({ ...event, at: Date.now() });
    try {
      localStorage.setItem(PLAY_LOG_STORAGE_KEY, JSON.stringify(current));
    } catch (e) {
      console.error('行動ログの保存に失敗しました', e);
    }
  }

  exportAll(): PlayLogExport {
    try {
      const raw = localStorage.getItem(PLAY_LOG_STORAGE_KEY);
      if (raw === null) return emptyExport();
      const parsed: unknown = JSON.parse(raw);
      return isPlayLogExport(parsed) ? parsed : emptyExport();
    } catch (e) {
      console.error('行動ログの読み込みに失敗しました', e);
      return emptyExport();
    }
  }
}
