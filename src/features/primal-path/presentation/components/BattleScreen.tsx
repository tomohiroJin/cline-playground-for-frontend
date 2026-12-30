/**
 * 原始進化録 - PRIMAL PATH - バトル画面
 * サブコンポーネントを統合するオーケストレータ
 */
import React, { useEffect, useMemo, useCallback } from 'react';
import type { RunState } from '../../domain/types/game-state';
import type { BiomeId, SfxType } from '../../domain/types/common';
import type { TickEvent } from '../../domain/types/tick';
import type { ASkillId } from '../../domain/types/skill';
import type { GameAction } from '../hooks/actions';
import { BIO } from '../../domain/constants/biome';
import { A_SKILLS } from '../../domain/constants/skill';
import { calcAvlSkills, applySkill } from '../../domain/skill/skill-service';
import { ProgressBar } from './shared/ProgressBar';
import { OmenNotice } from './shared/OmenNotice';
import { SpeedControl } from './shared/SpeedControl';
import { ChallengeTimer } from './shared/ChallengeTimer';
import { renderParticles } from './shared/render-particles';
import { BattleLog } from './battle/BattleLog';
import { SkillPanel } from './battle/SkillPanel';
import { EnemyPanel } from './battle/EnemyPanel';
import { PlayerPanel } from './battle/PlayerPanel';
import { useBattlePopups } from './battle/use-battle-popups';
import { useBattleKeys } from '../hooks/use-battle-keys';
import { useHitFlash } from './battle/use-hit-flash';
import {
  Screen,
  SpeedBar,
  SurrenderBtn,
  PausedOverlay,
  BattleFixedTop,
  BattleScrollArea,
  BiomeBg,
  WeatherParticles,
} from '../styles';

/** 装甲を割った表示を見せる長さ（ミリ秒） */
const ARMOR_BREAK_MS = 900;

/** バイオームラベルを生成 */
const buildBiomeLabel = (run: RunState, finalMode: boolean, boss: boolean): string => {
  const m = BIO[run.cBT as BiomeId];
  const finalPhaseLabel = (finalMode && run.dd.bb > 1)
    ? ` ${run._fPhase}/${run.dd.bb}`
    : '';
  if (finalMode) return `⚡ 最終決戦${finalPhaseLabel}`;
  return m ? `${m.ic} ${m.nm}${boss ? ' BOSS' : ` Wave ${run.cW}/${run.wpb}`}` : '⚡';
};

interface Props {
  run: RunState;
  finalMode: boolean;
  battleSpd: number;
  dispatch: React.Dispatch<GameAction>;
  playSfx: (t: SfxType) => void;
  tickEvents?: TickEvent[];
  /** 制限時間つきチャレンジの残り秒数 */
  remaining?: number;
}

export const BattleScreen: React.FC<Props> = ({ run, finalMode, battleSpd, dispatch, playSfx, tickEvents, remaining }) => {
  const { enPopups, plPopups, addPopup } = useBattlePopups();
  const { isHit, triggerHit } = useHitFlash();
  const { isHit: isArmorBroken, triggerHit: showArmorBreak } = useHitFlash(ARMOR_BREAK_MS);

  const e = run.en;
  const boss = run.cW > run.wpb || finalMode;
  const wDps = run.wTurn > 0 ? Math.floor((run.dmgDealt - (run._wDmgBase || 0)) / run.wTurn) : 0;
  const lbl = buildBiomeLabel(run, finalMode, boss);

  // tickEvents からポップアップ追加 & ヒットフラッシュ
  useEffect(() => {
    if (!tickEvents || tickEvents.length === 0) return;
    let hasShake = false;
    for (const ev of tickEvents) {
      if (ev.type === 'popup') addPopup(ev.v, ev.crit, ev.heal, ev.tgt);
      if (ev.type === 'shake_enemy') hasShake = true;
      if (ev.type === 'armor_break') {
        showArmorBreak();
        playSfx('boss');
      }
    }
    if (hasShake) triggerHit();
  }, [run.turn, tickEvents, addPopup, triggerHit, showArmorBreak, playSfx]);

  // 前の戦闘の知らせが残っていることがあるので、この戦闘のターンが進むまで出さない
  const capped = run.wTurn > 0 ? tickEvents?.find(ev => ev.type === 'hit_capped') : undefined;

  // バイオーム背景
  const biomeForBg = finalMode ? 'final' : (run.cBT as string);
  const particles = useMemo(() => renderParticles(biomeForBg), [biomeForBg]);

  // スキル関連
  const avlSkills = calcAvlSkills(run);
  const skillDefs = A_SKILLS.filter(s => avlSkills.includes(s.id));

  const handleSkill = useCallback((sid: ASkillId) => {
    const { nextRun, events } = applySkill(run, sid);
    for (const ev of events) {
      if (ev.type === 'sfx') playSfx(ev.sfx);
      if (ev.type === 'popup') addPopup(ev.v, ev.crit, ev.heal, ev.tgt);
    }
    dispatch({ type: 'BATTLE_TICK', nextRun });
  }, [run, playSfx, addPopup, dispatch]);

  useBattleKeys({ battleSpd, available: avlSkills, onUseSkill: handleSkill, dispatch });

  if (!e) return null;

  return (
    <Screen $noScroll>
      <BiomeBg $biome={biomeForBg} />
      <WeatherParticles $biome={biomeForBg}>{particles}</WeatherParticles>

      <BattleFixedTop>
        <ProgressBar current={Math.min(run.cW, run.wpb + 1)} max={run.wpb + 1} label={lbl} />

        {remaining !== undefined && <ChallengeTimer remaining={remaining} />}

        <SpeedBar>
          <SpeedControl battleSpd={battleSpd} dispatch={dispatch} />
          <span style={{ fontSize: 11, color: '#403828', marginLeft: 4 }}>T{run.turn} DPS:{wDps}</span>
          <SurrenderBtn onClick={() => {
            if (window.confirm('降伏しますか？骨は半分になります。')) dispatch({ type: 'SURRENDER' });
          }}>降伏</SurrenderBtn>
        </SpeedBar>
      </BattleFixedTop>

      <BattleScrollArea>
        {finalMode && <OmenNotice run={run} />}
        <EnemyPanel enemy={e} boss={boss} burn={run.burn} turn={run.turn} isHit={isHit} popups={enPopups}
          cappedDamage={capped?.v} isArmorBroken={isArmorBroken && run.wTurn > 0} />

        <div style={{ fontSize: 13, color: '#302818', margin: '3px 0', letterSpacing: 4, textAlign: 'center' }}>── ⚔ ──</div>

        <PlayerPanel run={run} popups={plPopups} />

        <BattleLog log={run.log} />
      </BattleScrollArea>

      <SkillPanel skills={skillDefs} sk={run.sk} onUseSkill={handleSkill} />

      {battleSpd === 0 && <PausedOverlay>PAUSED</PausedOverlay>}
    </Screen>
  );
};
