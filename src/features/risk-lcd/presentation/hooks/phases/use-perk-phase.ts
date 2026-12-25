import { useCallback, type MutableRefObject } from 'react';
import type { PerkDef } from '../../../domain/types';
import { PERKS, STACKABLE_PERKS } from '../../../domain/game-config';
import { rngFor } from '../../../domain/daily-rng';
import type { useStore } from '../use-store';
import type { useAudio } from '../use-audio';
import type { PhaseContext, PhaseCallbacks } from './types';

type StoreApi = ReturnType<typeof useStore>;
type AudioApi = ReturnType<typeof useAudio>;

// パークフェーズ：パーク選択画面の表示・選択実行
export function usePerkPhase(
  ctx: PhaseContext,
  store: StoreApi,
  audio: AudioApi,
  callbacksRef: MutableRefObject<PhaseCallbacks>,
) {
  const { gRef, rsRef, rng: rngRef, syncGame, patch } = ctx;

  // 全ステージクリア後、EXTRA へ続けるか選ぶ画面を表示
  const showClear = useCallback(() => {
    const g = gRef.current;
    if (!g) return;
    g.phase = 'cleared';
    syncGame();
    patch({ perkIndex: 0 });
  }, [gRef, syncGame, patch]);

  // パーク選択画面表示
  const showPerks = useCallback(() => {
    const g = gRef.current;
    if (!g) return;
    const rng = rngFor(g, rngRef.current, `perks:${g.stage}`);
    g.phase = 'perks';

    // 並べ替えてから取得済みを除く（先に除くと、デイリーの候補が選んだパークごとに変わる）
    const shuffled = rng.shuffle(PERKS).filter(
      (p) => !g.perks.find((x) => x.id === p.id) || STACKABLE_PERKS.has(p.id),
    ).filter((p) => p.id !== 'narrow' || g.stage < g.maxStg); // EXTRA に避難所は無い
    const numP = !g.dailyMode && store.hasUnlock('perk4') ? 4 : 3;
    const risks = shuffled.filter((p: PerkDef) => p.tp === 'risk');
    const buffs = shuffled.filter((p: PerkDef) => p.tp === 'buff');

    let picks: PerkDef[];
    if (risks.length > 0 && buffs.length >= numP - 1) {
      picks = [...buffs.slice(0, numP - 1), risks[0]];
    } else {
      picks = shuffled.slice(0, numP);
    }
    picks = rng.shuffle(picks);
    g.perkChoices = picks;
    syncGame();
    patch({ perkIndex: 0 });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // パーク選択実行
  const selectPerk = useCallback(() => {
    const g = gRef.current;
    if (!g?.perkChoices) return;
    const pk = g.perkChoices[rsRef.current.perkIndex];
    if (!pk) return;
    audio.pk();
    pk.fn(g, rngFor(g, rngRef.current, `perk:${pk.id}`));
    g.perks.push(pk);
    g.perkChoices = null;
    g.phase = 'idle';
    g.stage++;
    g.maxCombo = 0;
    g.nearMiss = 0;
    syncGame();
    callbacksRef.current.announce();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return { showClear, showPerks, selectPerk };
}
