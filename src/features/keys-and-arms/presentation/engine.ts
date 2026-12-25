/** KEYS & ARMS — ゲームエンジン（オーケストレータ） */

import type { EngineContext } from './engine-context';
import type { StageNavigator } from '../application/ports/stage-navigator';
import { W, H, TICK_MS } from '../domain/constants';
import { createRng } from '../domain/math';
import { BG } from './canvas/palette';
import { createRendering } from './canvas/rendering';
import { createAudio } from '../infrastructure/audio';
import { createParticles } from './canvas/particles';
import { createHUD } from './canvas/hud';
import { createInputHandler } from '../application/input';
import { createGameTick } from '../application/game-tick';
import { createInitialGameState } from '../domain/game-state';
import { createLocalStorageRepository } from '../infrastructure/storage-repository';
import { createRenderEffects } from './canvas/render-effects';
import { createCaveStage } from './stages/cave/cave-stage';
import { createPrairieStage } from './stages/prairie/prairie-stage';
import { createBossStage } from './stages/boss/boss-stage';
import { createTitleScreen } from './screens/title';
import { createHelpScreen } from './screens/help';
import { createGameOverScreen } from './screens/game-over';
import { createEndingScreen } from './screens/ending';
import { createTrueEndScreen } from './screens/true-end';

export interface Engine {
  start(): void;
  stop(): void;
  resize(): void;
  handleKeyDown(key: string): void;
  handleKeyUp(key: string): void;
  releaseAllKeys(): void;
}

export function createEngine(canvas: HTMLCanvasElement): Engine {
  const cv = canvas;
  const $ = cv.getContext('2d')!;
  cv.width = W; cv.height = H;
  function resize() {
    const s = Math.min(window.innerWidth * 0.94 / W, (window.innerHeight * 0.62) / H, 2.5);
    cv.style.width = (W * s) + 'px'; cv.style.height = (H * s) + 'px';
  }
  resize();

  const input = createInputHandler();
  const { justPressed, clearJustPressed: clearJ, isAction: jAct } = input;
  const storage = createLocalStorageRepository();
  const game = createInitialGameState(input.kd, input.jp, storage.getHighScore(), storage.getRecords());
  const draw = createRendering($);
  const audio = createAudio(game);
  const rand = createRng(() => Math.random());
  const particles = createParticles(draw, rand);
  const hud = createHUD(draw, game, audio, storage);
  const effects = createRenderEffects($, draw.onFill, draw.txtC);
  const nav: StageNavigator = {
    cave: () => {},
    prairie: () => {},
    boss: () => {},
    startGame: () => {},
  };
  const ctx: EngineContext = { game, draw, audio, particles, hud, storage, rand, nav };

  const cave = createCaveStage(ctx);
  const prairie = createPrairieStage(ctx);
  const boss = createBossStage(ctx);
  const titleScreen = createTitleScreen(ctx);
  const helpScreen = createHelpScreen(ctx);
  const gameOverScreen = createGameOverScreen(ctx);
  const endingScreen = createEndingScreen(ctx);
  const trueEndScreen = createTrueEndScreen(ctx);

  /* 遅延バインド（nav に実体を差し込む） */
  nav.cave = cave.init; nav.prairie = prairie.init;
  nav.boss = boss.init; nav.startGame = titleScreen.startGame;

  /* GAME TICK — 状態マシン（application/game-tick.ts） */
  const gameTick = createGameTick({
    game, justPressed, clearJustPressed: clearJ, jAct,
    hud, audio, nav, cave, prairie, boss, helpScreen,
    overScreen: gameOverScreen, endingScreen, trueEndScreen, storage,
  });

  /* RENDER — 描画 */
  function render() {
    $.save();
    const qk = game.state === 'boss' && game.bos ? game.bos.quake || 0 : 0;
    effects.applyScreenShake(game.shakeT, qk);
    $.fillStyle = BG; $.fillRect(0, 0, W, H);
    effects.drawScanlines();

    if (game.beatPulse > 0 && game.state !== 'title' && game.state !== 'over') {
      effects.drawBeatPulse(game.beatPulse);
    }
    effects.drawDamageFlash(game.hurtFlash);
    effects.drawHitStopFlash(game.hitStop);

    if (game.transition.t > 0) {
      switch (game.state) {
        case 'cave': cave.draw(); hud.drawHUD(); break;
        case 'grass': prairie.draw(); hud.drawHUD(); break;
        case 'boss': boss.draw(); hud.drawHUD(); break;
      }
      hud.drawTrans();
    } else {
      switch (game.state) {
        case 'title': titleScreen.draw(); break;
        case 'help': helpScreen.draw(); break;
        case 'cave': cave.draw(); hud.drawHUD(); break;
        case 'grass': prairie.draw(); hud.drawHUD(); break;
        case 'boss': boss.draw(); hud.drawHUD(); break;
        case 'over': gameOverScreen.draw(); break;
        case 'trueEnd': trueEndScreen.draw(); break;
        case 'ending1': endingScreen.draw(); break;
      }
    }

    effects.drawLCDBevel();
    if (game.paused) effects.drawPauseOverlay(game.tick);
    if (game.resetConfirm > 0) effects.drawResetConfirmOverlay(game.tick);
    $.restore();
  }

  /* FRAME — rAF ループ */
  let lastTime = 0, accumulator = 0;
  function frame(now: number): void {
    if (!lastTime) lastTime = now;
    const dt = Math.min(now - lastTime, 100);
    lastTime = now;
    accumulator += dt;
    while (accumulator >= TICK_MS) { gameTick(); accumulator -= TICK_MS; }
    render();
    if (running) animFrameId = requestAnimationFrame(frame);
  }

  /* エンジン制御 */
  let animFrameId: number = 0;
  let running = false;

  return {
    start() {
      if (running) return;
      running = true;
      lastTime = 0;
      accumulator = 0;
      animFrameId = requestAnimationFrame(frame);
    },
    stop() {
      running = false;
      if (animFrameId) { cancelAnimationFrame(animFrameId); animFrameId = 0; }
    },
    resize,
    handleKeyDown: input.handleKeyDown,
    handleKeyUp: input.handleKeyUp,
    releaseAllKeys: input.releaseAll,
  };
}
