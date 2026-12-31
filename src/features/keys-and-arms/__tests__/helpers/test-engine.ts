/**
 * KEYS & ARMS — テスト用エンジン
 *
 * 副作用（Canvas描画・Audio・localStorage）を全てモック化し、
 * ゲームロジック（gameTick）のみを実行可能にするテストヘルパー。
 *
 * engine.ts と同じ組み立てを行うが、描画は実Canvas不要。
 */
import type { GameState, GameScreen } from '../../domain/types/game-state';
import { createGameTick } from '../../application/game-tick';
import { advanceTransition } from '../../domain/transition';
import { createRng } from '../../domain/math';
import type { EngineContext } from '../../presentation/engine-context';
import type { StageNavigator } from '../../application/ports/stage-navigator';
import { createRendering } from '../../presentation/canvas/rendering';
import { createParticles } from '../../presentation/canvas/particles';
import { createHUD } from '../../presentation/canvas/hud';
import { createInputHandler } from '../../application/input';
import type { InputHandler } from '../../application/input';
import type { GameRecords } from '../../domain/records';
import { createInitialGameState } from '../../domain/game-state';
import { createInMemoryStorageRepository } from './in-memory-storage-repository';
import type { GameStorageRepository } from '../../application/ports/storage';
import { createCaveStage } from '../../presentation/stages/cave/cave-stage';
import { createPrairieStage } from '../../presentation/stages/prairie/prairie-stage';
import { createBossStage } from '../../presentation/stages/boss/boss-stage';
import { createTitleScreen } from '../../presentation/screens/title';
import { createHelpScreen } from '../../presentation/screens/help';
import { createGameOverScreen } from '../../presentation/screens/game-over';
import { createEndingScreen } from '../../presentation/screens/ending';
import { createTrueEndScreen } from '../../presentation/screens/true-end';
import type { Stage } from '../../application/ports/stage';
import { createMockAudioModule, createMockCanvasContext } from './mock-factories';

/** テスト用エンジンの設定 */
export interface TestEngineOptions {
  initialHighScore?: number;
  initialRecords?: GameRecords;
}

/** 画面に書かれた文字1つ分 */
export interface DrawnText {
  text: string;
  style: unknown;
  left: number;
  top: number;
  width: number;
  size: number;
}

/**
 * テスト用エンジン
 *
 * 副作用を排除した状態でゲームロジックを実行する。
 * gameTick() を直接呼び出してゲーム進行をシミュレートできる。
 */
export class TestEngine {
  readonly input: InputHandler;
  readonly storage: GameStorageRepository;
  readonly game: GameState;
  /** ステージ遷移ナビゲータ（テストから遷移を直接トリガーするために公開） */
  readonly nav: StageNavigator;
  private readonly cave: Stage;
  private readonly prairie: Stage;
  private readonly boss: Stage;
  private readonly hud: EngineContext['hud'];
  private readonly canvas: CanvasRenderingContext2D;
  private readonly helpScreen: ReturnType<typeof createHelpScreen>;
  private readonly titleScreen: ReturnType<typeof createTitleScreen>;
  private readonly overScreen: ReturnType<typeof createGameOverScreen>;
  private readonly endingScreen: ReturnType<typeof createEndingScreen>;
  private readonly trueEndScreen: ReturnType<typeof createTrueEndScreen>;
  private readonly runTick: () => void;

  constructor(options: TestEngineOptions = {}) {
    const ctx = createMockCanvasContext();
    this.canvas = ctx;
    this.input = createInputHandler();
    this.storage = createInMemoryStorageRepository(options.initialHighScore, options.initialRecords);
    const audio = createMockAudioModule();

    this.game = createInitialGameState(
      this.input.kd,
      this.input.jp,
      this.storage.getHighScore(),
      this.storage.getRecords(),
    );

    const draw = createRendering(ctx);
    const rand = createRng(() => Math.random());
    const particles = createParticles(draw, rand);
    this.hud = createHUD(draw, this.game, audio, this.storage);

    this.nav = {
      cave: () => {},
      prairie: () => {},
      boss: () => {},
      startGame: () => {},
    };

    const engineCtx: EngineContext = {
      game: this.game,
      draw,
      audio,
      particles,
      hud: this.hud,
      storage: this.storage,
      rand,
      nav: this.nav,
    };

    this.cave = createCaveStage(engineCtx);
    this.prairie = createPrairieStage(engineCtx);
    this.boss = createBossStage(engineCtx);
    this.titleScreen = createTitleScreen(engineCtx);
    this.helpScreen = createHelpScreen(engineCtx);
    this.overScreen = createGameOverScreen(engineCtx);
    this.endingScreen = createEndingScreen(engineCtx);
    this.trueEndScreen = createTrueEndScreen(engineCtx);

    // 遅延バインド（nav に実体を差し込む）
    this.nav.cave = this.cave.init.bind(this.cave);
    this.nav.prairie = this.prairie.init.bind(this.prairie);
    this.nav.boss = this.boss.init.bind(this.boss);
    this.nav.startGame = this.titleScreen.startGame;

    this.runTick = createGameTick({
      game: this.game,
      justPressed: this.input.justPressed,
      clearJustPressed: this.input.clearJustPressed,
      jAct: this.input.isAction,
      hud: this.hud,
      audio,
      nav: this.nav,
      cave: this.cave,
      prairie: this.prairie,
      boss: this.boss,
      helpScreen: this.helpScreen,
      overScreen: this.overScreen,
      endingScreen: this.endingScreen,
      trueEndScreen: this.trueEndScreen,
      storage: this.storage,
    });
  }

  /** 1 ティック実行（描画スキップ）。本番 engine と同じ更新ロジックを共有する。 */
  gameTick(): void {
    this.runTick();
    // 本番では render(drawTrans) がトランジションを前進させるため、ここで同等処理を行う
    if (this.game.transition.t > 0) advanceTransition(this.game);
  }

  /** 指定ティック数だけゲームを進行 */
  advanceTicks(count: number): void {
    for (let i = 0; i < count; i++) {
      this.gameTick();
    }
  }

  /** 今の画面を1回描き、書かれた文字を順に返す */
  drawTexts(): string[] {
    return this.drawTextStyles().map(({ text }) => text);
  }

  /** 今の画面を1回描き、書かれた文字と、そのときの色・位置・大きさを順に返す */
  drawTextStyles(): DrawnText[] {
    const drawn: DrawnText[] = [];
    jest.mocked(this.canvas.fillText).mockImplementation((text, x, y) => {
      const { fillStyle, textAlign, font } = this.canvas;
      const size = parseFloat(font);
      // Press Start 2P は、どの文字も幅が文字の大きさと同じ
      const width = text.length * size;
      drawn.push({ text, style: fillStyle, left: textAlign === 'center' ? x - width / 2 : x, top: y, width, size });
    });
    const drawStage = (stage: Stage) => { stage.draw(); this.hud.drawHUD(); };
    if (this.game.transition.t > 0) this.hud.drawTrans();
    else switch (this.game.state) {
      case 'title': this.titleScreen.draw(); break;
      case 'help': this.helpScreen.draw(); break;
      case 'cave': drawStage(this.cave); break;
      case 'grass': drawStage(this.prairie); break;
      case 'boss': drawStage(this.boss); break;
      case 'over': this.overScreen.draw(); break;
      case 'ending1': this.endingScreen.draw(); break;
      case 'trueEnd': this.trueEndScreen.draw(); break;
    }
    return drawn;
  }

  /** キーを押して1ティック進行 */
  pressKeyAndTick(key: string): void {
    this.input.handleKeyDown(key);
    this.gameTick();
    this.input.handleKeyUp(key);
  }

  /** 特定の画面状態まで進行（最大 maxTicks） */
  advanceUntilScreen(screen: GameScreen, maxTicks = 500): void {
    for (let i = 0; i < maxTicks; i++) {
      if (this.game.state === screen) return;
      this.gameTick();
    }
    throw new Error(`${maxTicks} ティック以内に画面 '${screen}' に到達しなかった`);
  }

  /** ダメージを1回受ける */
  hurt(): void {
    this.hud.doHurt();
  }

  /** ゲームを開始（タイトル → ステージ1） */
  startGame(): void {
    this.game.state = 'title';
    this.pressKeyAndTick('z');
    this.game.transition.hold = 0; // 要点を読む間は待たない
    // トランジションをスキップ
    while (this.game.transition.t > 0) {
      this.gameTick();
    }
  }
}

/** TestEngine のショートカット */
export function createTestEngine(options?: TestEngineOptions): TestEngine {
  return new TestEngine(options);
}
