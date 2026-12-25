/**
 * ゲームの登録表
 * 並び順は一覧ページのカードの順番。
 */
import type { GameManifest } from './shared/game-manifest';
import { manifest as picturePuzzle } from './features/picture-puzzle/manifest';
import { manifest as airHockey } from './features/air-hockey/manifest';
import { manifest as racingGame } from './features/racing-game/manifest';
import { manifest as falldownShooter } from './features/falldown-shooter/manifest';
import { manifest as labyrinthOfShadows } from './features/labyrinth-of-shadows/manifest';
import { manifest as deepSeaInterceptor } from './features/deep-sea-interceptor/manifest';
import { manifest as nonBrakeDescent } from './features/non-brake-descent/manifest';
import { manifest as ipne } from './features/ipne/manifest';
import { manifest as agileQuizSugoroku } from './features/agile-quiz-sugoroku/manifest';
import { manifest as labyrinthEcho } from './features/labyrinth-echo/manifest';
import { manifest as riskLcd } from './features/risk-lcd/manifest';
import { manifest as keysAndArms } from './features/keys-and-arms/manifest';
import { manifest as primalPath } from './features/primal-path/manifest';
import { manifest as ashenRampart } from './features/ashen-rampart/manifest';
import { manifest as hyakkiYoi } from './features/hyakki-yoi/manifest';
import { manifest as hyakkiAkatsuki } from './features/hyakki-akatsuki/manifest';

export const GAMES: readonly GameManifest[] = [
  picturePuzzle,
  airHockey,
  racingGame,
  falldownShooter,
  labyrinthOfShadows,
  deepSeaInterceptor,
  nonBrakeDescent,
  ipne,
  agileQuizSugoroku,
  labyrinthEcho,
  riskLcd,
  keysAndArms,
  primalPath,
  ashenRampart,
  hyakkiYoi,
  hyakkiAkatsuki,
];
