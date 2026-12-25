/**
 * Canvas 描画のテスト
 * 何を描くか・描かないかの条件を確かめる（見た目の細部は E2E の画像で確かめる）
 */
import { renderer } from './renderer';
import { AH_STRINGS } from '../i18n-strings';
import { CONSTANTS } from '../../domain/constants';
import { FIELDS } from '../../domain/config';
import { entityFactory } from '../../domain/entities';
import { createMockCanvasContext } from '../../test-helpers/mock-canvas-context';
import type { HitStopState, ObstacleState } from '../../domain/types';

const { WIDTH: W, HEIGHT: H } = CONSTANTS.CANVAS;
const fieldOf = (id: string) => FIELDS.find(f => f.id === id)!;

describe('Renderer', () => {
  let canvas: ReturnType<typeof createMockCanvasContext>;
  beforeEach(() => {
    canvas = createMockCanvasContext();
  });

  it('clear は画面全体を塗る', () => {
    renderer.clear(canvas.ctx);
    expect(canvas.callsOf('fillRect')[0].args).toEqual([0, 0, W, H]);
  });

  describe('drawField', () => {
    const arcsAt = (x: number, y: number) =>
      canvas.callsOf('arc').filter(r => r.args[0] === x && r.args[1] === y);
    const states = (patch: Partial<ObstacleState>): ObstacleState[] =>
      entityFactory.createObstacleStates(fieldOf('fortress')).map(s => ({ ...s, ...patch }));

    it('ゴールの幅がフィールドの goalSize になる', () => {
      renderer.drawField(canvas.ctx, fieldOf('wide'));
      const goals = canvas.callsOf('fillRect').filter(r => r.args[2] === 240);
      expect(goals).toHaveLength(2);
    });

    it('障害物を元の半径で描く', () => {
      renderer.drawField(canvas.ctx, fieldOf('fortress'), CONSTANTS, states({}));
      expect(arcsAt(220, 120)[0].args[2]).toBe(21);
    });

    it('傷ついた障害物は小さくなる', () => {
      renderer.drawField(canvas.ctx, fieldOf('fortress'), CONSTANTS, states({ hp: 1 }));
      expect(arcsAt(220, 120)[0].args[2]).toBeCloseTo(21 * (0.5 + 0.5 / 3));
    });

    it('壊れた直後の障害物は描かない', () => {
      renderer.drawField(canvas.ctx, fieldOf('fortress'), CONSTANTS, states({ destroyed: true, destroyedAt: 1000 }), 1100);
      expect(arcsAt(220, 120)).toHaveLength(0);
    });
  });

  describe('drawPuck', () => {
    it('見えているパックを半径どおりに描く', () => {
      renderer.drawPuck(canvas.ctx, entityFactory.createPuck(100, 200));
      expect(canvas.callsOf('arc').some(r => r.args[0] === 100 && r.args[1] === 200 && r.args[2] === CONSTANTS.SIZES.PUCK)).toBe(true);
    });

    it('見えないパックは描かない', () => {
      renderer.drawPuck(canvas.ctx, { ...entityFactory.createPuck(100, 200), visible: false, trail: [{ x: 90, y: 190 }] });
      expect(canvas.records).toHaveLength(0);
    });

    it('軌跡は速いほど長い', () => {
      const trail = Array.from({ length: 16 }, (_, i) => ({ x: i, y: i }));
      const countOf = (vy: number) => {
        const c = createMockCanvasContext();
        renderer.drawPuckTrail(c.ctx, { ...entityFactory.createPuck(100, 200, 0, vy), trail });
        return c.callsOf('arc').length;
      };
      expect([countOf(5), countOf(10), countOf(14)]).toEqual([8, 12, 16]);
    });
  });

  it('drawMallet は拡大率をかけた半径で描く', () => {
    renderer.drawMallet(canvas.ctx, entityFactory.createMallet(100, 200), '#3498db', false, CONSTANTS, 1.5);
    expect(canvas.callsOf('arc').some(r => r.args[2] === CONSTANTS.SIZES.MALLET * 1.5)).toBe(true);
  });

  it('drawItem はアイコンをアイテムの位置に描く', () => {
    const item = { ...entityFactory.createItem(Math.random, { id: 'shield', name: 'Shield', color: '#FFD700', icon: '🛡' }, true), x: 50, y: 60 };
    renderer.drawItem(canvas.ctx, item, 0);
    expect(canvas.callsOf('fillText')[0].args).toEqual(['🛡', 50, 60]);
  });

  describe('効果の表示', () => {
    it('スピードが有効な側の半分だけを塗る', () => {
      const { effects } = entityFactory.createGameState(Math.random, 0);
      effects.player.speed = { start: 0, duration: 8000 };
      renderer.drawEffectZones(canvas.ctx, effects, 100);
      expect(canvas.callsOf('fillRect').map(r => r.args[1])).toEqual([H / 2]);
    });

    it('時間切れのスピードは塗らない', () => {
      const { effects } = entityFactory.createGameState(Math.random, 0);
      effects.player.speed = { start: 0, duration: 8000 };
      renderer.drawEffectZones(canvas.ctx, effects, 8000);
      expect(canvas.records).toHaveLength(0);
    });

    it('HUD にスピードの残り秒数と透明化の残り回数を出す', () => {
      const { effects } = entityFactory.createGameState(Math.random, 0);
      effects.player.speed = { start: 0, duration: 8000 };
      effects.player.invisible = 3;
      renderer.drawHUD(canvas.ctx, effects, 2500);
      expect(canvas.texts()).toEqual(['⚡6s', '👻x3']);
    });

    it('HUD は効果が無ければ何も書かない', () => {
      renderer.drawHUD(canvas.ctx, entityFactory.createGameState(Math.random, 0).effects, 0);
      expect(canvas.texts()).toEqual([]);
    });

    it('シールドは守る側のゴール前に線を引く', () => {
      renderer.drawShield(canvas.ctx, true, 160);
      renderer.drawShield(canvas.ctx, false, 160);
      expect(canvas.callsOf('moveTo').map(r => r.args)).toEqual([[W / 2 - 80, H - 8], [W / 2 - 80, 8]]);
    });

    it('マグネットはマレットを中心に円を描く', () => {
      renderer.drawMagnetEffect(canvas.ctx, entityFactory.createMallet(100, 200), 0);
      expect(canvas.callsOf('arc')[0].args.slice(0, 3)).toEqual([100, 200, 80]);
    });
  });

  describe('drawFlash', () => {
    it('取ったアイテムの名前を出す', () => {
      renderer.drawFlash(canvas.ctx, { type: 'invisible', time: 0 }, 100);
      expect(canvas.texts()).toEqual(['👻 Hide!']);
    });

    it('時間が過ぎたら何も描かない', () => {
      renderer.drawFlash(canvas.ctx, { type: 'invisible', time: 0 }, CONSTANTS.TIMING.FLASH);
      expect(canvas.records).toHaveLength(0);
    });
  });

  describe('drawGoalEffect', () => {
    it('上のゴールなら得点、下のゴールなら失点の文字を出す', () => {
      renderer.drawGoalEffect(canvas.ctx, { scorer: 'cpu', time: 0 }, 100);
      renderer.drawGoalEffect(canvas.ctx, { scorer: 'player', time: 0 }, 100);
      expect(canvas.texts()).toEqual([
        AH_STRINGS.common.goal, AH_STRINGS.game.goalBonus,
        AH_STRINGS.game.lose, AH_STRINGS.game.goalPenalty,
      ]);
    });

    it('演出が終わったら何も描かない', () => {
      renderer.drawGoalEffect(canvas.ctx, { scorer: 'cpu', time: 0 }, CONSTANTS.TIMING.GOAL_EFFECT);
      expect(canvas.records).toHaveLength(0);
    });
  });

  it('カウントダウンは数字を出し、0 で GO! になる', () => {
    renderer.drawCountdown(canvas.ctx, 3, 0);
    renderer.drawCountdown(canvas.ctx, 0, 3000);
    expect(canvas.texts()).toEqual(['3', 'GO!']);
  });

  it('ポーズ中は暗い幕と PAUSED を出す', () => {
    renderer.drawPauseOverlay(canvas.ctx);
    expect(canvas.callsOf('fillRect')[0]).toMatchObject({ args: [0, 0, W, H], fillStyle: 'rgba(0, 0, 0, 0.7)' });
    expect(canvas.texts()).toContain('PAUSED');
  });

  it('コンボは2以上のときだけ出す', () => {
    const show = (count: number) => {
      const c = createMockCanvasContext();
      renderer.drawCombo(c.ctx, { count, lastScorer: 'player' }, 0);
      return c.texts();
    };
    expect(show(1)).toEqual([]);
    expect(show(2)).toEqual(['x2 COMBO!']);
  });

  it('フィーバーは有効なときだけ文字を出す', () => {
    renderer.drawFeverEffect(canvas.ctx, false, 0);
    expect(canvas.records).toHaveLength(0);
    renderer.drawFeverEffect(canvas.ctx, true, 0);
    expect(canvas.texts()).toEqual([AH_STRINGS.game.feverTime]);
  });

  describe('drawParticles', () => {
    it('粒が無ければ何も描かない', () => {
      renderer.drawParticles(canvas.ctx, []);
      expect(canvas.records).toHaveLength(0);
    });

    it('寿命の残りに合わせて小さく薄くなる', () => {
      renderer.drawParticles(canvas.ctx, [
        { x: 1, y: 2, vx: 0, vy: 0, life: 10, maxLife: 20, color: 'rgb(0, 255, 255)', size: 4 },
      ]);
      expect(canvas.callsOf('arc')[0].args.slice(0, 3)).toEqual([1, 2, 2]);
      expect(canvas.callsOf('fill')[0].fillStyle).toBe('rgba(0, 255, 255, 0.5)');
    });
  });

  describe('drawReaction', () => {
    const draw = (text: string, side: 'player' | 'cpu', elapsed: number) =>
      renderer.drawReaction(canvas.ctx, text, side, elapsed);

    it('相手のセリフは画面の上、プレイヤーのセリフは下に出す', () => {
      draw('うわっ！', 'cpu', 0);
      draw('よし！', 'player', 0);
      expect(canvas.texts()).toEqual(['うわっ！', 'よし！']);
      expect(canvas.callsOf('fillText').map(r => r.args[2])).toEqual([H * 0.15, H * 0.85]);
    });

    it('1.5秒かけて薄くなり、消えたら描かない', () => {
      draw('よし！', 'player', 750);
      expect(canvas.callsOf('fillText')[0].globalAlpha).toBeCloseTo(0.5);
      draw('よし！', 'player', 1500);
      expect(canvas.texts()).toHaveLength(1);
    });

    it('長いセリフでも吹き出しが画面からはみ出さない', () => {
      draw('あ'.repeat(30), 'cpu', 0);
      const [x, , width] = canvas.callsOf('roundRect')[0].args as number[];
      expect(x).toBeGreaterThanOrEqual(0);
      expect(x + width).toBeLessThanOrEqual(W);
    });
  });

  it('衝撃波はヒットストップ中だけ描く', () => {
    const hitStop: HitStopState = {
      active: false, framesRemaining: 3, impactX: 10, impactY: 20, shockwaveRadius: 40, shockwaveMaxRadius: 80,
    };
    renderer.drawShockwave(canvas.ctx, hitStop);
    expect(canvas.records).toHaveLength(0);
    renderer.drawShockwave(canvas.ctx, { ...hitStop, active: true });
    expect(canvas.callsOf('arc').map(r => r.args.slice(0, 3))).toEqual([[10, 20, 40], [10, 20, 24]]);
  });

  it('ビネットは画面全体を塗る', () => {
    renderer.drawVignette(canvas.ctx);
    expect(canvas.callsOf('fillRect')[0].args).toEqual([0, 0, W, H]);
  });

  describe('drawHelp', () => {
    it('遊び方と6種類のアイテムを出す', () => {
      renderer.drawHelp(canvas.ctx);
      expect(canvas.texts()).toContain(AH_STRINGS.game.howToPlay);
      expect(canvas.texts()).toEqual(expect.arrayContaining(['◆ Split', '⚡ Speed', '👻 Hide', '🛡 Shield', '🧲 Magnet', '⬆ Big']));
    });

    it('フィールドの特徴を出す', () => {
      const traitsOf = (id: string) => {
        const c = createMockCanvasContext();
        renderer.drawHelp(c.ctx, CONSTANTS, fieldOf(id));
        return c.texts();
      };
      expect(traitsOf('classic')).toContain('standard');
      expect(traitsOf('wide')).toContain('wide goal');
      expect(traitsOf('fortress')).toContain('4 obstacles / destructible / narrow goal');
    });
  });
});
