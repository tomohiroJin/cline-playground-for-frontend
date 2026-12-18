/**
 * 灰燼の城壁 - 構築画面と獲得の画面に出すステージの予告（純粋関数。段階3・設計書 §7.1）
 *
 * 予告は台本（`waves`）から導出する。別に書いた宣言を出さないので、予告が台本と
 * 食い違うことが構造的に起きない（親 §5.3）。敵の種類は `ENEMY_IDS` の順・重複なし。
 *
 * - 構築画面: 構築画面のシード（自動、または URL の ?seed=）から3ステージが決まるので RoutePreview が出す（旧 `tierPreviewOf` は廃止）
 * - 獲得の画面: 次に進むステージは決まっているので、その1本を予告する
 */
import { ENEMY_IDS, getEnemySpec } from '../domain/combat/enemies';
import type { WaveDefinition } from '../domain/combat/waves';
import type { StageDefinition } from '../domain/expedition/stage-definition';

/** 台本に出る敵の種類の名前（`ENEMY_IDS` の順・重複なし） */
const enemyNamesOf = (waves: readonly WaveDefinition[]): string[] => {
  const appearing = new Set(waves.flatMap((wave) => wave.entries.map((entry) => entry.enemyId)));
  return ENEMY_IDS.filter((id) => appearing.has(id)).map((id) => getEnemySpec(id).name);
};

/** 「次: 石切場（雑兵・俊足・群れ・盾衛）」 */
export const stagePreviewOf = (stage: StageDefinition): string =>
  `次: ${stage.name}（${enemyNamesOf(stage.waves).join('・')}）`;
