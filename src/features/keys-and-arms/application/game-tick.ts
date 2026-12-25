/**
 * KEYS & ARMS — ゲーム更新ティック（状態マシン）
 *
 * engine.ts と test-engine.ts の両方から共有利用する。
 * 描画は含まない（render は engine 側に残る）。
 */
import type { GameState } from '../domain/types/game-state';
import type { GameFlow } from './game-flow';
import type { AudioModule } from './ports/audio';
import type { StageNavigator } from './ports/stage-navigator';
import type { Stage } from './ports/stage';
import type { GameStorageRepository } from './ports/storage';
import { isActionKey } from './input';
import { isHolding } from '../domain/transition';

/** gameTick が必要とする依存の束 */
export interface GameTickDeps {
  game: GameState;
  justPressed: (key: string) => boolean;
  clearJustPressed: () => void;
  jAct: () => boolean;
  hud: GameFlow;
  audio: AudioModule;
  nav: StageNavigator;
  cave: Stage;
  prairie: Stage;
  boss: Stage;
  helpScreen: { update(): void };
  overScreen: { update(): void };
  endingScreen: { update(): void };
  trueEndScreen: { update(): void };
  storage: GameStorageRepository;
}

/** ゲーム更新ティック（状態マシン）を生成する */
export function createGameTick(deps: GameTickDeps): () => void {
  const { game, justPressed, clearJustPressed: clearJ, jAct, hud, audio, nav, cave, prairie, boss, helpScreen, overScreen, endingScreen, trueEndScreen, storage } = deps;
  const isGameplay = () =>
    game.state !== 'title' && game.state !== 'over' && game.state !== 'trueEnd' && game.state !== 'ending1';

  return function gameTick(): void {
    game.tick++;
    if (game.beatPulse > 0) game.beatPulse--;

    // リセット確認
    if (game.resetConfirm > 0) {
      game.resetConfirm--;
      if (jAct()) {
        game.resetConfirm = 0; game.state = 'title'; game.blink = 0;
        game.transition.t = 0; // 切替の途中で戻ったら、次のステージを始めない
        if (game.score > game.hi) { game.hi = game.score; storage.setHighScore(game.hi); }
        clearJ(); return;
      }
      if (justPressed('escape')) game.resetConfirm = 0;
      clearJ(); return;
    }

    // ポーズトグル（ゲームプレイ中のみ）
    if (justPressed('p') && isGameplay() && game.state !== 'help') {
      game.paused = !game.paused;
      clearJ(); return;
    }

    // ポーズ中はティックスキップ
    if (game.paused) {
      if (justPressed('escape')) { game.paused = false; game.resetConfirm = 90; }
      clearJ(); return;
    }

    // ESC でリセット確認（操作ガイドの ESC は「BACK」なので、画面側に任せる）
    if (justPressed('escape') && isGameplay() && game.state !== 'help') {
      game.resetConfirm = 90; clearJ(); return;
    }

    // ヒットストップ
    if (game.hitStop > 0) { game.hitStop--; clearJ(); return; }
    if (game.hurtFlash > 0) game.hurtFlash--;
    if (game.shakeT > 0) game.shakeT--;

    if (game.transition.t > 0) {
      if (isHolding(game)) game.transition.hold = jAct() ? 0 : game.transition.hold - 1;
      if (isGameplay()) hud.doBeat();
    } else {
      let nb = false;
      if (isGameplay()) nb = hud.doBeat();
      switch (game.state) {
        case 'cave': cave.update(nb); break;
        case 'grass': prairie.update(nb); break;
        case 'boss': boss.update(nb); break;
        case 'title':
          for (const k of 'abcdefghijklmnopqrstuvwxyz'.split('')) {
            if (isActionKey(k)) continue; // 開始キー(z)はチート文字として扱わない
            if (justPressed(k)) { game.cheatBuf += k; if (game.cheatBuf.length > 10) game.cheatBuf = game.cheatBuf.slice(-10); }
          }
          if (justPressed('arrowup')) { game.state = 'help'; game.helpPage = 0; clearJ(); break; }
          if (jAct() || justPressed('enter')) { audio.sfx.start(); nav.startGame(); }
          break;
        case 'help': helpScreen.update(); break;
        case 'over': overScreen.update(); break;
        case 'ending1': endingScreen.update(); break;
        case 'trueEnd': trueEndScreen.update(); break;
      }
    }
    clearJ();
  };
}
