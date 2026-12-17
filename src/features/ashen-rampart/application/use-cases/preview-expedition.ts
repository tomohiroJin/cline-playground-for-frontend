/**
 * 灰燼の城壁 - シードから遠征の3ステージを先に引く（反復8・設計書 §6 K5）
 *
 * 遠征の型の組み合わせ（速い／重いステージが何本あるか）を、遠征を回す前に知るための関数。
 * `simulateExpedition` は負けた時点で止まり、抽選された3ステージを返さないため必要になる。
 *
 * ステージ抽選はデッキに依存しない（派生シード `stage-draw` だけで決まる）。
 */
import type { SeededRandomFactory } from '../ports/random-port';
import { derivedSeed } from '../../domain/shared/derived-seed';
import { drawStages } from '../../domain/expedition/stage-draw';
import type { StageDefinition } from '../../domain/expedition/stage-definition';

/** シードから遠征の3ステージ（層1→2→3）を引く。`startExpedition` と同じ導出 */
export const previewExpeditionStages = (
  seed: number,
  randomFactory: SeededRandomFactory
): readonly StageDefinition[] => {
  const drawRandom = randomFactory(derivedSeed(seed, 'stage-draw'));
  return drawStages(() => drawRandom.random());
};
