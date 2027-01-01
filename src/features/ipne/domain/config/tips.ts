/**
 * 初めて出会ったときに、1度だけ1行で出す手がかり
 *
 * 最初の説明は移動と攻撃だけにし、残りはここで、要るときに伝える。詳しい説明はヘルプにある。
 */
import { manhattanDistance } from '../services/geometry-service';
import { canReach } from '../policies/enemy-ai/attack-reach';
import { isWindingUp } from '../policies/enemy-ai/attack-state';
import { canUseSkill } from '../services/skill-service';
import { Enemy, EnemyType, EnemyTypeValue } from '../types/enemy';
import { Wall } from '../types/gimmicks';
import { Player } from '../types/player';
import { StageConfig } from '../types/stage';
import { SurveyPoint, SurveyState } from '../types/survey';
import { GameMap } from '../types/world';

export interface TipSituation {
  player: Player;
  enemies: readonly Enemy[];
  surveyPoints: readonly SurveyPoint[];
  map: GameMap;
  walls: Wall[];
  pendingLevelPoints: number;
  stageConfig: StageConfig;
}

export interface Tip {
  id: string;
  text: string;
  isDue: (situation: TipSituation) => boolean;
}

/** 手がかりを出す、番人・調査地点までの距離（マス） */
const NEAR_BOSS = 7;
const NEAR_SURVEY = 5;
const BOSS_TYPES: readonly EnemyTypeValue[] = [EnemyType.BOSS, EnemyType.MINI_BOSS, EnemyType.MEGA_BOSS];

/** 先にあるものほど急ぐ */
export const TIPS: readonly Tip[] = [
  {
    id: 'windup',
    text: '床が赤く光ったら攻撃が来ます。赤いマスから出るか、回避（Shift か「回避」ボタン）ですり抜けましょう。',
    isDue: ({ player, enemies, map, walls }) =>
      enemies.some(enemy => isWindingUp(enemy) && canReach(enemy, player, map, walls)),
  },
  {
    id: 'guardian',
    text: '番人は硬い相手です。赤が濃くなった瞬間に回避すると「見切り」。ひるんだ隙に攻めましょう。',
    isDue: ({ player, enemies }) =>
      enemies.some(enemy => BOSS_TYPES.includes(enemy.type) && enemy.hp > 0 && manhattanDistance(enemy, player) <= NEAR_BOSS),
  },
  {
    id: 'skill',
    text: '気力が満タンです。E か「技」ボタンで、職業の技を1回出せます。',
    isDue: ({ player }) => canUseSkill(player),
  },
  {
    id: 'levelUp',
    text: 'レベルが上がりました。右上の「★ 強化」で3つから1つ選べます。選ぶ間、時間は止まります。',
    isDue: ({ pendingLevelPoints }) => pendingLevelPoints > 0,
  },
  {
    id: 'survey',
    text: '光る石碑の隣に立つと調査が進み、警報で敵が現れます。終えると、調査でしか得られない成果を選べます。',
    isDue: ({ player, surveyPoints }) => surveyPoints.some(point =>
      point.state === SurveyState.UNTOUCHED && manhattanDistance(point, player) <= NEAR_SURVEY),
  },
  {
    id: 'decoy',
    text: 'この層には、迷宮のまねた光が1つ混じっています。灯りが途切れる石碑には、近づかないほうがよさそうです。',
    isDue: ({ stageConfig }) => stageConfig.feature === 'decoy',
  },
  {
    id: 'seal',
    text: 'この層では、調べ始めると周りの道が塞がります。調べ終えるか、しばらくたつと開きます。',
    isDue: ({ stageConfig }) => stageConfig.feature === 'seal',
  },
  {
    id: 'pulse',
    text: 'この層では、壁の脈が光る間だけ敵が速くなります。その間は、調査も2倍の速さで進みます。',
    isDue: ({ stageConfig }) => stageConfig.feature === 'pulse',
  },
  {
    id: 'lastGuardian',
    text: '最深部の鍵は落ちていません。中枢の番人を倒して、根の核への扉を開きましょう。',
    isDue: ({ stageConfig }) => stageConfig.isKeyHeldByGuardian === true,
  },
];

/** いま出す手がかり（見たものは出さない） */
export const findDueTip = (situation: TipSituation, seen: readonly string[]): Tip | undefined =>
  TIPS.find(tip => !seen.includes(tip.id) && tip.isDue(situation));
