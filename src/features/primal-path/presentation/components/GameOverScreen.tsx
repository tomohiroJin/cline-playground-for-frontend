import React, { useEffect, useRef, useState } from 'react';
import type { RunState } from '../../domain/types/game-state';
import type { SaveData } from '../../domain/types/save';
import type { SfxType } from '../../domain/types/common';
import type { GameAction } from '../hooks/actions';
import { calcBoneReward } from '../../domain/progression/run-service';
import { lastFoe, nextStep, runEnding, unlockedAt, type NextStep, type RunEnding } from '../../domain/progression/run-outcome';
import { countBuyableNodes } from '../../domain/progression/tree-service';
import { DIFFS } from '../../domain/constants/difficulty';
import { TRAITS } from '../../domain/constants/battle';
import { aliveAllies } from '../../domain/battle/combat-calculator';
import { ACHIEVEMENTS } from '../../domain/constants/achievement';
import { LOG_COLORS } from '../ui-constants';
import { CivLevelsDisplay } from './shared/CivLevelsDisplay';
import {
  Screen,
  SubTitle,
  Divider,
  GameButton,
  GamePanel,
  RunStatRow,
  Gc,
  Tc,
  Xc,
  BiomeBg,
  LogReviewContainer,
  LogLine,
} from '../styles';

interface Props {
  run: RunState;
  won: boolean;
  save: SaveData;
  dispatch: React.Dispatch<GameAction>;
  playSfx: (t: SfxType) => void;
  newAchievements?: string[];
}

/** 終わり方ごとの見出し */
const HEADINGS: Readonly<Record<RunEnding, string>> = {
  victory: '🏆 神話を刻んだ！',
  surrender: '🏳️ 部族は撤退を選んだ…',
  retire: '♾️ 探索を終えた',
  defeat: '💀 部族は滅びた…',
  timeup: '💀 部族は滅びた…',
};

/** 次の一手の文 */
const describeStep = (step: NextStep): string => {
  switch (step.kind) {
    case 'omen': return `ランの始めに告げられる予兆のタグを、${step.need}枚そろえてから最終ボスに挑む`;
    case 'trait': return `「${TRAITS[step.trait].nm}」の敵に備える。${TRAITS[step.trait].desc}`;
    case 'boss': return 'ボスは装甲を割るまで倒せない。守りか回復の進化も取り、長く戦えるようにする';
    case 'hp': return 'HP は次の戦いに持ち越す。次の敵を見て、守りや回復の進化も混ぜる';
    case 'speed': return '戦闘の速度を上げて、進化を選ぶ時間を残す';
    case 'difficulty': return `難易度「${DIFFS[step.di].n}」に挑む`;
    case 'totem': return '別の始祖を選び、違う型を試す';
  }
};

/** 終わった理由（倒された相手と、足りなかったもの） */
const EndReason: React.FC<{ run: RunState; ending: RunEnding }> = ({ run, ending }) => {
  if (ending === 'victory') return <div style={{ color: '#f0c040' }}>最終ボス撃破！</div>;
  if (ending === 'retire') return <div style={{ color: '#f0c040' }}>ウェーブ {run.endlessWave} まで到達！</div>;
  const foe = lastFoe(run, ending);
  return (
    <>
      {ending === 'timeup' && <div style={{ color: '#f05050' }}>制限時間が切れた</div>}
      {foe && (
        <>
          <div style={{ color: '#f05050' }}>
            {foe.enemy.boss ? '👑 ' : ''}{foe.enemy.elite ? '⭐精鋭 ' : ''}{foe.enemy.n} {ending === 'defeat' ? 'との戦いで倒れた' : 'と戦っていた'}
          </div>
          <div style={{ fontSize: 12, color: '#b0a888', marginTop: 2 }}>
            残り HP {foe.enemy.hp}/{foe.enemy.mhp}
            {!!foe.enemy.armor && ` ＋ 装甲 ${foe.enemy.armor}/${foe.armorMax}`}
          </div>
          {foe.omenShort > 0 && (
            <div style={{ fontSize: 12, color: '#f0a060', marginTop: 2 }}>🌑 予兆の備えが{foe.omenShort}枚足りず、最終ボスが怒っていた</div>
          )}
        </>
      )}
    </>
  );
};

/** このクリアで新しく開いたもの */
const Unlocked: React.FC<{ clears: number }> = ({ clears }) => {
  const { difficulties, totems, tiers } = unlockedAt(clears);
  const items = [
    ...difficulties.map(d => `${d.ic} 難易度「${d.n}」`),
    ...totems.map(t => `${t.ic} 始祖「${t.nm}」`),
    ...(tiers.length > 0 ? [`🌳 文明ツリー Tier${tiers.join('・')}`] : []),
  ];
  if (items.length === 0) return null;
  return (
    <div style={{ marginTop: 8, fontSize: 13, color: '#50e090' }}>
      🔓 新しく開いた
      {items.map(x => <div key={x}>{x}</div>)}
    </div>
  );
};

/** 同じ設定で始めるアクション。始祖が分からないランは、始祖選びから始める */
const retryAction = ({ di, loopCount, totemId, challengeId }: RunState): GameAction => {
  if (!totemId) return { type: 'GO_TOTEM', di, loopOverride: loopCount, challengeId };
  return challengeId
    ? { type: 'START_CHALLENGE', challengeId, di, totemId }
    : { type: 'START_RUN', di, loopOverride: loopCount, totemId };
};

export const GameOverScreen: React.FC<Props> = ({ run, won, save, dispatch, playSfx, newAchievements = [] }) => {
  // ログパネル展開状態
  const [isLogOpen, setIsLogOpen] = useState(false);
  const [isStatsOpen, setIsStatsOpen] = useState(false);

  // 勝利時にSFXを再生
  const winPlayed = useRef(false);
  useEffect(() => {
    if (won && !winPlayed.current) {
      winPlayed.current = true;
      playSfx('win');
    }
  }, [won, playSfx]);

  // 実績解除時にSFXを再生
  const achvPlayed = useRef(false);
  useEffect(() => {
    if (newAchievements.length > 0 && !achvPlayed.current) {
      achvPlayed.current = true;
      playSfx('achv');
    }
  }, [newAchievements, playSfx]);

  const boneReward = calcBoneReward(run, won);
  const avgDps = run.turn > 0 ? Math.floor(run.dmgDealt / run.turn) : 0;
  const awkS = run.awoken.map(a => (
    <span key={a.id} style={{ color: a.cl }}>{a.nm} </span>
  ));
  const alive = aliveAllies(run.al).length;
  const allyS = run.al.length ? `${alive}/${run.al.length}体生存` : '';
  const d = run.dd;
  const ending = runEnding(run, won);
  const step = nextStep(run, ending, save);
  const buyable = countBuyableNodes(save);

  const go = (action: GameAction) => {
    playSfx('click');
    dispatch(action);
  };

  return (
    <Screen>
      <BiomeBg $biome={run.cBT as string} />
      <SubTitle style={{ fontSize: 18, color: won ? '#f0c040' : '#f05050' }}>
        {HEADINGS[ending]}
      </SubTitle>
      <Divider />
      <GamePanel style={{ textAlign: 'center', padding: 12, fontSize: 14 }}>
        <EndReason run={run} ending={ending} />
        {won && <Unlocked clears={save.clears} />}
        {step && (
          <div style={{ marginTop: 10, paddingTop: 8, borderTop: '1px solid #262636', fontSize: 13, color: '#e0d8c8', lineHeight: 1.6 }}>
            <Gc>▶ 次の一手</Gc>: {describeStep(step)}
          </div>
        )}
        <div style={{ marginTop: 10, fontSize: 13, color: '#908870' }}>
          🦴 <Gc style={{ fontSize: 16 }}>+{boneReward}</Gc>　所持骨：<Gc>{save.bones}</Gc>
        </div>
      </GamePanel>

      <GameButton style={{ minWidth: 260 }} onClick={() => go(retryAction(run))}>
        <Gc>↻ 同じ設定でもう一度</Gc>
      </GameButton>
      <GameButton style={{ minWidth: 260, fontSize: 13 }} onClick={() => go({ type: 'GO_TREE' })}>
        🌳 文明ツリー{buyable > 0 && `（いま買える強化 ${buyable}種）`}
      </GameButton>
      <GameButton style={{ minWidth: 260, fontSize: 13 }} onClick={() => go({ type: 'RETURN_TO_TITLE' })}>
        タイトルへ
      </GameButton>

      <GamePanel style={{ padding: '8px 10px' }}>
        <GameButton
          style={{ width: '100%', fontSize: 13, padding: '4px 8px' }}
          aria-expanded={isStatsOpen}
          onClick={() => { playSfx('click'); setIsStatsOpen(prev => !prev); }}
        >
          {isStatsOpen ? '▲ ラン統計を閉じる' : '▼ ラン統計を見る'}
        </GameButton>
        {isStatsOpen && (
          <>
            <RunStatRow><span>難易度</span><span>{d.ic} {d.n}</span></RunStatRow>
            <RunStatRow><span>ターン数</span><span>{run.turn}</span></RunStatRow>
            <RunStatRow><span>撃破数</span><span>{run.kills}</span></RunStatRow>
            <RunStatRow><span>平均DPS</span><span><Gc>{avgDps}</Gc></span></RunStatRow>
            <RunStatRow><span>与ダメージ</span><span><Tc>{run.dmgDealt}</Tc></span></RunStatRow>
            <RunStatRow><span>最大一撃</span><span><Tc>{run.maxHit}</Tc></span></RunStatRow>
            <RunStatRow><span>被ダメージ</span><span><Xc>{run.dmgTaken}</Xc></span></RunStatRow>
            <RunStatRow><span>会心率</span><span><Gc>{(run.cr * 100).toFixed(0)}%</Gc></span></RunStatRow>
            <RunStatRow><span>文明</span><span><CivLevelsDisplay run={run} /></span></RunStatRow>
            {awkS.length > 0 && <RunStatRow><span>覚醒</span><span>{awkS}</span></RunStatRow>}
            {allyS && <RunStatRow><span>仲間</span><span>👥 {allyS}</span></RunStatRow>}
            <RunStatRow><span>踏破</span><span>{run.bc}/3</span></RunStatRow>
          </>
        )}
      </GamePanel>

      {/* エンドレスモード結果表示 */}
      {run.isEndless && (
        <GamePanel style={{ padding: '8px 10px' }}>
          <div style={{ fontSize: 13, color: '#f0c040', marginBottom: 4, textAlign: 'center' }}>── エンドレス結果 ──</div>
          <RunStatRow><span>到達ウェーブ</span><span><Gc>{run.endlessWave}</Gc></span></RunStatRow>
          <RunStatRow><span>総撃破数</span><span><Gc>{run.kills}</Gc></span></RunStatRow>
        </GamePanel>
      )}

      {newAchievements.length > 0 && (
        <GamePanel style={{ padding: '8px 10px' }}>
          <div style={{ fontSize: 13, color: '#f0c040', marginBottom: 4, textAlign: 'center' }}>── 実績解除！ ──</div>
          {newAchievements.map(id => {
            const ach = ACHIEVEMENTS.find(a => a.id === id);
            if (!ach) return null;
            return (
              <div key={id} style={{ display: 'flex', alignItems: 'center', gap: 6, padding: '3px 0', fontSize: 13, color: '#f0c040' }}>
                <span style={{ fontSize: 16 }}>{ach.icon}</span>
                <span>{ach.name}</span>
              </div>
            );
          })}
        </GamePanel>
      )}

      {/* 戦闘ログ見返し */}
      <GamePanel style={{ padding: '8px 10px' }}>
        <GameButton
          style={{ width: '100%', fontSize: 13, padding: '4px 8px' }}
          onClick={() => { playSfx('click'); setIsLogOpen(prev => !prev); }}
        >
          {isLogOpen ? '▲ 戦闘ログを閉じる' : '▼ 戦闘ログを見る'}
        </GameButton>
        {isLogOpen && (
          <LogReviewContainer>
            {run.log.map((l, i) => (
              <LogLine key={i} $color={LOG_COLORS[l.c]}>{l.x}</LogLine>
            ))}
          </LogReviewContainer>
        )}
      </GamePanel>
    </Screen>
  );
};
