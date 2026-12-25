/**
 * Canvas への描画が変わらないことのテスト
 *
 * Canvas への呼び出しと値の設定を、起きた順に記録して比べる。
 * 長い列は、数とつないだ値（digest）だけを残す。
 */
import { createHash } from 'crypto';
import { drawBackground, drawCheckpoints, drawKart, drawStartLine, drawTrack } from './canvas-drawing';
import { drawDecos } from './decoration-drawing';
import { drawDraftUI } from './draft-drawing';
import { drawConfetti, drawCourseEffect, drawFireworks, drawParticles } from './effect-drawing';
import { drawDriftIndicator, drawHeatGauge, drawHighlightBanner } from './hud-drawing';
import { MEDIUM_DRAFT, NARROW_DRAFT, WIDE_DRAFT } from './draft-layout';
import { ALL_CARDS } from '../../domain/card/card-catalog';
import type { HighlightType } from '../../domain/highlight/types';
import { GAME } from '../../domain/race/constants';
import { COURSES } from '../../domain/track/course';
import { calculateStartLine } from '../../domain/track/track';
import { createTestPlayer } from '../../__tests__/helpers/test-factories';

/** この行数までは、呼び出しの列をそのまま残す */
const MAX_LINES = 45;

const recordCalls = (draw: (c: CanvasRenderingContext2D) => void) => {
  const lines: string[] = [];
  const call = (name: string, args: unknown[]) => lines.push(`${name}(${args.map(a => JSON.stringify(a)).join(', ')})`);
  draw(new Proxy({}, {
    get: (_, name) => (...args: unknown[]) => {
      call(String(name), args);
      if (name === 'measureText') return { width: String(args[0]).length * 14 };
      if (name === 'createRadialGradient') return { addColorStop: (...stop: unknown[]) => call('addColorStop', stop) };
      return undefined;
    },
    set: (_, name, value) => {
      lines.push(`${String(name)} = ${JSON.stringify(value)}`);
      return true;
    },
  }) as CanvasRenderingContext2D);
  return lines.length <= MAX_LINES
    ? lines
    : { calls: lines.length, digest: createHash('sha256').update(lines.join('\n')).digest('hex') };
};

const course = COURSES[0];

describe('Canvas への描画の記録', () => {
  afterEach(() => { jest.restoreAllMocks(); });

  it('コース', () => {
    expect({
      background: recordCalls(c => drawBackground(c, course)),
      track: recordCalls(c => drawTrack(c, course.points)),
      trackTooShort: recordCalls(c => drawTrack(c, course.points.slice(0, 1))),
      startLine: recordCalls(c => drawStartLine(c, calculateStartLine(course.points, GAME.TRACK_WIDTH))),
      checkpoints: recordCalls(c => drawCheckpoints(c, course.checkpointCoords)),
    }).toMatchSnapshot();
  });

  it.each([...new Set(COURSES.map(({ deco }) => deco)), 'unknown'])('コース脇の飾り（%s）', deco => {
    expect([0, 1, 2, 3].map(variant => recordCalls(c => drawDecos(c, [{ x: 100, y: 200, variant }], deco)))).toMatchSnapshot();
  });

  it('車とドリフトの表示', () => {
    const player = createTestPlayer({ x: 123, y: 234, angle: 0.5 });
    expect({
      kart: recordCalls(c => drawKart(c, player)),
      driftOff: recordCalls(c => drawDriftIndicator(c, player)),
      driftOn: recordCalls(c => drawDriftIndicator(c, { ...player, drift: { ...player.drift, active: true } })),
    }).toMatchSnapshot();
  });

  it.each([
    [0.2, 0, 1000], [0.5, 0, 1000], [0.9, 0, 1000], [1, 0, 1000], [1, 0, 1100], [0.5, 0.4, 1000],
  ])('HEAT ゲージ（量 %d・ブースト残り %d・時刻 %d）', (gauge, boostRemaining, now) => {
    jest.spyOn(Date, 'now').mockReturnValue(now);
    const { heat } = createTestPlayer();
    expect(recordCalls(c => drawHeatGauge(c, { ...heat, gauge, boostRemaining }, 250, 52))).toMatchSnapshot();
  });

  it('粒子・火花・紙吹雪', () => {
    const particle = { x: 10, y: 20, vx: 1, vy: 2, life: 0.5, size: 3, color: '#f00' };
    const spark = { x: 30, y: 40, vx: -1, vy: 2, life: 0.3, color: '#fff' };
    const confetti = { x: 50, y: 60, vx: 1, vy: 2, size: 8, color: '#0f0', rot: 45, rotSpd: 3 };
    expect({
      particles: recordCalls(c => drawParticles(c, [particle, { ...particle, x: 11 }], [spark])),
      confetti: recordCalls(c => drawConfetti(c, [confetti, { ...confetti, rot: 90 }])),
    }).toMatchSnapshot();
  });

  it.each([0, 400, 900, 1700])('花火（時刻 %d）', time => {
    expect(recordCalls(c => drawFireworks(c, time))).toMatchSnapshot();
  });

  it.each(['rain', 'leaves', 'snow', 'vignette', 'none'])('天気などの効果（%s）', effect => {
    expect(recordCalls(c => drawCourseEffect(c, effect, 12345))).toMatchSnapshot();
  });

  describe('カード選択', () => {
    const cards = (['R', 'SR', 'SSR'] as const).map(rarity => ALL_CARDS.find(card => card.rarity === rarity)!);
    it.each([
      ['PC', WIDE_DRAFT], ['横持ち', MEDIUM_DRAFT], ['縦持ち', NARROW_DRAFT],
    ])('%s の配置', (_, layout) => {
      const draw = (selected: number, timer: number, confirmed: boolean, progress: number) =>
        recordCalls(c => drawDraftUI(c, cards, selected, timer, 15, 'P1', 2, confirmed, progress, layout));
      expect({
        appearing: draw(1, 14.2, false, 0.15),
        choosing: draw(1, 14.2, false, 1),
        lastSeconds: draw(0, 3, false, 1),
        confirmed: draw(2, 10, true, 1),
      }).toMatchSnapshot();
    });

    it('配置を省くと PC の配置で描く', () => {
      const wide = recordCalls(c => drawDraftUI(c, cards, 1, 10, 15, 'P1', 2, false, 1, WIDE_DRAFT));
      expect(recordCalls(c => drawDraftUI(c, cards, 1, 10, 15, 'P1', 2, false, 1))).toEqual(wide);
    });
  });

  it.each<[HighlightType, number, number]>([
    ['drift_bonus', 100, 0], ['near_miss', 600, 0], ['photo_finish', 1100, 1], ['overtake', 1300, 0],
  ])('ハイライトの通知（%s・表示から %d ms・上から %d 番目）', (type, displayTime, index) => {
    const colors = { drift_bonus: '#ff8c00', near_miss: '#ffeb3b' } as Record<HighlightType, string>;
    const event = { type, player: 0, lap: 1, time: 100, score: 100, message: '通知', displayTime };
    expect(recordCalls(c => drawHighlightBanner(c, event, colors, index))).toMatchSnapshot();
  });
});
