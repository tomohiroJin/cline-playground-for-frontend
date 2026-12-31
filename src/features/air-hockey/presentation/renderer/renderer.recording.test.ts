/**
 * 描画の記録
 *
 * Canvas への呼び出しと値の代入を、起きた順にすべて記録する。
 * 描く順番・色・位置・文字が1つでも変わると失敗する。見た目を意図して変えたときだけ更新する。
 */
import { renderer } from './renderer';
import { FIELDS } from '../../domain/config';
import { CONSTANTS } from '../../domain/constants';
import { entityFactory } from '../../domain/entities';
import type { GameEffects, GoalEffect, HitStopState, Item, ObstacleState, Puck } from '../../domain/types';

/** 記録用の値（関数は出てこない。グラデーションは作った順の番号で表す） */
const format = (value: unknown): string => {
  if (typeof value === 'number') return String(Number(value.toFixed(4)));
  return String(value);
};

const createRecorder = () => {
  const log: string[] = [];
  let gradients = 0;
  const createGradient = () => {
    const name = `グラデーション${++gradients}`;
    return {
      addColorStop: (...args: unknown[]) => { log.push(`${name}.addColorStop(${args.map(format).join(', ')})`); },
      toString: () => name,
    };
  };
  const ctx = new Proxy({}, {
    get: (_target, name) => (...args: unknown[]) => {
      log.push(`${String(name)}(${args.map(format).join(', ')})`);
      if (/^create.*Gradient$/.test(String(name))) return createGradient();
      if (name === 'measureText') return { width: String(args[0]).length * 40 };
      return undefined;
    },
    set: (_target, name, value) => {
      log.push(`${String(name)} = ${format(value)}`);
      return true;
    },
  }) as CanvasRenderingContext2D;
  return { ctx, log };
};

const record = (draw: (ctx: CanvasRenderingContext2D) => void): string[] => {
  const { ctx, log } = createRecorder();
  draw(ctx);
  return log;
};

const NOW = 12_345;
/** 大きさの違う Canvas（省略時の値に頼っていないかを見る） */
const SMALL = {
  ...CONSTANTS,
  CANVAS: { WIDTH: 450, HEIGHT: 900 },
  SIZES: { MALLET: 30, PUCK: 15, ITEM: 18 },
};
const fieldOf = (id: string) => FIELDS.find(f => f.id === id)!;
const createEffects = (): GameEffects => entityFactory.createGameState(() => 0.5, 0).effects;
const createPuck = (vx: number, overrides: Partial<Puck> = {}): Puck => ({
  ...entityFactory.createPuck(200, 300, vx, vx / 2),
  trail: Array.from({ length: 16 }, (_, i) => ({ x: 200 - i * 3, y: 300 - i })),
  ...overrides,
});

describe('描画の記録', () => {
  beforeEach(() => {
    let step = 0;
    jest.spyOn(Math, 'random').mockImplementation(() => (step = (step + 0.17) % 1));
  });
  afterEach(() => jest.restoreAllMocks());

  it('背景', () => {
    expect([record(ctx => renderer.clear(ctx)), record(ctx => renderer.clear(ctx, SMALL, NOW))]).toMatchSnapshot();
  });

  it('フィールド（障害物なし）', () => {
    expect(record(ctx => renderer.drawField(ctx, fieldOf('classic')))).toMatchSnapshot();
    expect(record(ctx => renderer.drawField(ctx, fieldOf('wide'), SMALL))).toMatchSnapshot();
  });

  it('フィールド（下のゴールだけが狭いとき）', () => {
    const calls = (goalSizeOf?: (side: 'player' | 'cpu') => number) =>
      record(ctx => renderer.drawField(ctx, fieldOf('classic'), CONSTANTS, [], 0, goalSizeOf));
    const base = calls();
    const narrow = calls(side => (side === 'player' ? 144 : 160));
    // 上のゴールまでは同じで、下のゴールは中央に寄せて 144px で描く
    const start = base.indexOf('fillRect(220, 1192, 160, 8)');
    expect(start).toBeGreaterThan(0);
    expect(narrow.slice(0, start)).toEqual(base.slice(0, start));
    expect(narrow[start]).toBe('fillRect(228, 1192, 144, 8)');
  });

  it('フィールド（障害物の傷み具合・壊れた直後・復活の直前の点滅）', () => {
    const field = fieldOf('fortress');
    const obstacles = Array.from({ length: 6 }, (_, i) => field.obstacles[i % field.obstacles.length]);
    const respawnMs = field.obstacleRespawnMs ?? CONSTANTS.TIMING.OBSTACLE_RESPAWN;
    const states: ObstacleState[] = [
      { hp: 4, maxHp: 4, destroyed: false, destroyedAt: 0 },
      { hp: 3, maxHp: 4, destroyed: false, destroyedAt: 0 },
      { hp: 1, maxHp: 4, destroyed: false, destroyedAt: 0 },
      { hp: 0, maxHp: 4, destroyed: true, destroyedAt: NOW - 10 },
      { hp: 0, maxHp: 4, destroyed: true, destroyedAt: NOW - respawnMs + 500 },
    ];
    // 点滅の明るいときと暗いとき
    for (const now of [NOW, NOW + 210]) {
      expect(record(ctx => renderer.drawField(ctx, { ...field, obstacles }, CONSTANTS, states, now))).toMatchSnapshot();
    }
  });

  it('速度ゾーンと画面下の効果の残り', () => {
    const effects = createEffects();
    effects.player = { ...effects.player, speed: { start: NOW - 1000, duration: 8000 }, invisible: 2 };
    effects.cpu = { ...effects.cpu, speed: { start: NOW - 1000, duration: 8000 } };
    for (const [target, now] of [[effects, NOW], [effects, NOW + 9000], [createEffects(), NOW]] as const) {
      expect(record(ctx => {
        renderer.drawEffectZones(ctx, target, now);
        renderer.drawHUD(ctx, target, now);
        renderer.drawHUD(ctx, target, now, SMALL);
      })).toMatchSnapshot();
    }
  });

  it('マレット', () => {
    const mallet = { x: 120, y: 700, vx: 0, vy: 0 };
    expect(record(ctx => renderer.drawMallet(ctx, mallet, '#3498db', false))).toMatchSnapshot();
    expect(record(ctx => renderer.drawMallet(ctx, mallet, '#e74c3c', true, SMALL, 1.5))).toMatchSnapshot();
    expect(record(ctx => renderer.drawMagnetEffect(ctx, mallet, NOW))).toMatchSnapshot();
  });

  it.each([1, 7, 11, 20])('パック（横の速さ %i）', vx => {
    expect(record(ctx => renderer.drawPuck(ctx, createPuck(vx)))).toMatchSnapshot();
  });

  it('パック（見えないとき・軌跡が無いとき・小さい画面）', () => {
    expect(record(ctx => {
      renderer.drawPuck(ctx, createPuck(20, { visible: false }));
      renderer.drawPuckTrail(ctx, createPuck(20, { visible: false }));
      renderer.drawSpeedLines(ctx, createPuck(20, { visible: false }));
    })).toEqual([]);
    expect(record(ctx => renderer.drawPuck(ctx, createPuck(3, { trail: undefined }), SMALL))).toMatchSnapshot();
  });

  it('アイテムと円', () => {
    const item: Item = { id: 'speed', name: 'Speed', color: '#4ECDC4', icon: '⚡', x: 100, y: 200, vx: 0, vy: 0, r: 24 };
    expect(record(ctx => {
      renderer.drawItem(ctx, item, NOW);
      renderer.drawItem(ctx, item, NOW, SMALL);
      renderer.drawCircle(ctx, 1, 2, 3, '#111', '#222', 4);
    })).toMatchSnapshot();
  });

  it('物を「通す／止める」の合図と、初回の一言', () => {
    const item: Item = { id: 'speed', name: 'Speed', color: '#4ECDC4', icon: '⚡', x: 20, y: 900, vx: 0, vy: 2, r: 24 };
    const receive = { side: 'player', kind: 'receive', color: item.color, closeness: 0.5, item } as const;
    const warn = { side: 'cpu', kind: 'warn', color: '#ffb020', closeness: 0.8, item } as const;
    expect(record(ctx => {
      renderer.drawItemCue(ctx, receive, 160, NOW, { strength: 1, isSteady: false });
      renderer.drawItemCue(ctx, warn, 240, NOW, { strength: 0.55, isSteady: true }, SMALL);
      renderer.drawItemHint(ctx, item);
      renderer.drawItemHint(ctx, { ...item, x: 440 }, SMALL);
    })).toMatchSnapshot();
  });

  it('アイテムを取ったときの光', () => {
    expect(record(ctx => {
      renderer.drawFlash(ctx, { type: 'shield', time: NOW - 100 }, NOW);
      renderer.drawFlash(ctx, { type: 'big', time: NOW - 400 }, NOW, SMALL);
    })).toMatchSnapshot();
    expect(record(ctx => {
      renderer.drawFlash(ctx, null, NOW);
      renderer.drawFlash(ctx, { type: 'shield', time: NOW - CONSTANTS.TIMING.FLASH }, NOW);
    })).toEqual([]);
  });

  it('ゴールの演出', () => {
    const effect: GoalEffect = { scorer: 'cpu', time: NOW - 300 };
    expect(record(ctx => {
      renderer.drawGoalEffect(ctx, effect, NOW);
      renderer.drawGoalEffect(ctx, { ...effect, scorer: 'player' }, NOW + 400, SMALL);
      renderer.drawVignette(ctx);
      renderer.drawVignette(ctx, SMALL, 0.8);
    })).toMatchSnapshot();
    expect(record(ctx => {
      renderer.drawGoalEffect(ctx, null, NOW);
      renderer.drawGoalEffect(ctx, effect, NOW + CONSTANTS.TIMING.GOAL_EFFECT);
    })).toEqual([]);
  });

  it('ゴールのときのセリフ（短い・長い・消えかけ・消えた後）', () => {
    expect(record(ctx => {
      renderer.drawReaction(ctx, 'やった', 'player', 0);
      renderer.drawReaction(ctx, 'とても長いセリフを画面の幅いっぱいまで話す', 'cpu', 1200, SMALL);
      renderer.drawReaction(ctx, '消えた', 'cpu', 1500);
    })).toMatchSnapshot();
  });

  it('破片と衝撃波', () => {
    const hitStop: HitStopState = { active: true, framesRemaining: 2, impactX: 50, impactY: 60, shockwaveRadius: 20, shockwaveMaxRadius: 80 };
    expect(record(ctx => {
      renderer.drawParticles(ctx, [
        { x: 1, y: 2, vx: 0, vy: 0, life: 10, maxLife: 40, color: 'rgb(0, 255, 255)', size: 4 },
        { x: 3, y: 4, vx: 0, vy: 0, life: 9, maxLife: 18, color: '#fff2a8', size: 2 },
      ]);
      renderer.drawShockwave(ctx, hitStop);
    })).toMatchSnapshot();
    expect(record(ctx => {
      renderer.drawParticles(ctx, []);
      renderer.drawShockwave(ctx, { ...hitStop, active: false });
    })).toEqual([]);
  });

  it('フィーバーとコンボとシールド', () => {
    expect(record(ctx => {
      renderer.drawFeverEffect(ctx, true, NOW);
      renderer.drawFeverEffect(ctx, true, NOW, SMALL);
      for (const count of [2, 3, 5]) renderer.drawCombo(ctx, { count, lastScorer: 'player' }, NOW);
      renderer.drawCombo(ctx, { count: 2, lastScorer: 'cpu' }, NOW, SMALL);
      renderer.drawShield(ctx, true, 160);
      renderer.drawShield(ctx, false, 160, SMALL);
    })).toMatchSnapshot();
    expect(record(ctx => {
      renderer.drawFeverEffect(ctx, false, NOW);
      renderer.drawCombo(ctx, { count: 1, lastScorer: 'player' }, NOW);
    })).toEqual([]);
  });

  it('カウントダウンとポーズ', () => {
    expect(record(ctx => {
      renderer.drawCountdown(ctx, 3, 250);
      renderer.drawCountdown(ctx, 0, 3250, SMALL);
      renderer.drawPauseOverlay(ctx);
      renderer.drawPauseOverlay(ctx, SMALL);
    })).toMatchSnapshot();
  });

  it('遊び方', () => {
    expect(record(ctx => renderer.drawHelp(ctx))).toMatchSnapshot();
    for (const id of ['classic', 'wide', 'fortress', 'zigzag']) {
      expect(record(ctx => renderer.drawHelp(ctx, SMALL, fieldOf(id))).slice(-14)).toMatchSnapshot();
    }
  });

  it('ゲームパッドの知らせ', () => {
    expect(record(ctx => {
      renderer.drawToast(ctx, undefined, NOW);
      renderer.drawToast(ctx, { message: '接続しました', timestamp: NOW - 100 }, NOW);
    })).toMatchSnapshot();
  });
});
