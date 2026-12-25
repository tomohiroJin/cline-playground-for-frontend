/**
 * 画面全体に重ねる案内の描画（カウントダウン・ポーズ・遊び方・ゲームパッドの知らせ）
 */
import { CONSTANTS, type GameConstants } from '../../domain/constants';
import type { FieldConfig, GamepadToast } from '../../domain/types';
import { AH_STRINGS } from '../i18n-strings';
import { FONT_STACK_BODY, FONT_STACK_HEADING } from './canvas-fonts';
import { getDrawScale } from './renderer-utils';
import { drawToastOnCanvas } from './toast-renderer';

/** カウントダウン描画 */
export const drawCountdown = (
  ctx: CanvasRenderingContext2D, countdownValue: number, elapsed: number, consts: GameConstants = CONSTANTS
): void => {
  const { WIDTH: W, HEIGHT: H } = consts.CANVAS;
  const text = countdownValue > 0 ? String(countdownValue) : AH_STRINGS.game.countdown('GO');
  const phaseProgress = (elapsed % 1000) / 1000;

  // スケールアニメーション: 拡大→縮小
  const scale = countdownValue > 0
    ? 1.5 - phaseProgress * 0.5
    : 1.0 + Math.sin(phaseProgress * Math.PI) * 0.5;

  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.translate(W / 2, H / 2);
  ctx.scale(scale, scale);

  const s = getDrawScale(consts);
  if (countdownValue > 0) {
    // 数字: 白色
    ctx.font = `bold ${Math.round(80 * s)}px ${FONT_STACK_HEADING}`;
    ctx.fillStyle = '#ffffff';
    ctx.shadowColor = '#00d4ff';
    ctx.shadowBlur = Math.round(30 * s);
  } else {
    // GO!: ネオンカラー
    ctx.font = `bold ${Math.round(90 * s)}px ${FONT_STACK_HEADING}`;
    ctx.fillStyle = '#00ff88';
    ctx.shadowColor = '#00ff88';
    ctx.shadowBlur = Math.round(40 * s);
  }

  ctx.fillText(text, 0, 0);
  ctx.shadowBlur = 0;
  ctx.restore();
};

/** ポーズオーバーレイ描画 */
export const drawPauseOverlay = (ctx: CanvasRenderingContext2D, consts: GameConstants = CONSTANTS): void => {
  const { WIDTH: W, HEIGHT: H } = consts.CANVAS;
  // 半透明背景
  ctx.fillStyle = 'rgba(0, 0, 0, 0.7)';
  ctx.fillRect(0, 0, W, H);

  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  // PAUSED テキスト
  const s = getDrawScale(consts);
  ctx.font = `bold ${Math.round(48 * s)}px ${FONT_STACK_HEADING}`;
  ctx.fillStyle = '#ffffff';
  ctx.shadowColor = '#00d4ff';
  ctx.shadowBlur = Math.round(20 * s);
  ctx.fillText(AH_STRINGS.game.paused, W / 2, H / 2 - Math.round(60 * s));
  ctx.shadowBlur = 0;

  // メニューオプション
  ctx.font = `bold ${Math.round(20 * s)}px ${FONT_STACK_BODY}`;
  ctx.fillStyle = '#00d4ff';
  ctx.fillText(AH_STRINGS.game.tapToResume, W / 2, H / 2 + Math.round(20 * s));
  ctx.fillStyle = '#b4b4b4';
  ctx.font = `${Math.round(16 * s)}px ${FONT_STACK_BODY}`;
  ctx.fillText('Press ESC or P to toggle', W / 2, H / 2 + Math.round(60 * s));

  ctx.restore();
};

export const drawHelp = (ctx: CanvasRenderingContext2D, consts: GameConstants = CONSTANTS, field?: FieldConfig): void => {
  const { WIDTH: W, HEIGHT: H } = consts.CANVAS;
  const s = getDrawScale(consts);
  ctx.fillStyle = 'rgba(0,0,0,0.92)';
  ctx.fillRect(0, 0, W, H);
  ctx.textAlign = 'center';

  // タイトル
  ctx.fillStyle = '#fff';
  ctx.font = `bold ${Math.round(18 * s)}px ${FONT_STACK_BODY}`;
  ctx.fillText(AH_STRINGS.game.howToPlay, W / 2, Math.round(36 * s));

  ctx.font = `${Math.round(12 * s)}px ${FONT_STACK_BODY}`;
  ctx.fillStyle = '#ccc';
  ctx.fillText(AH_STRINGS.game.helpHint, W / 2, Math.round(58 * s));

  // アイテム一覧
  ctx.font = `bold ${Math.round(14 * s)}px ${FONT_STACK_BODY}`;
  ctx.fillStyle = 'var(--accent-color, #00d4ff)';
  ctx.fillText(AH_STRINGS.game.itemsHeader, W / 2, Math.round(86 * s));

  const items = [
    { icon: '◆', name: 'Split', color: '#FF6B6B', desc: 'Puck splits into 3' },
    { icon: '⚡', name: 'Speed', color: '#4ECDC4', desc: 'Speed zone on your side' },
    { icon: '👻', name: 'Hide', color: '#9B59B6', desc: 'Puck turns invisible' },
    { icon: '🛡', name: 'Shield', color: '#FFD700', desc: 'Blocks one goal' },
    { icon: '🧲', name: 'Magnet', color: '#FF6B35', desc: 'Attracts puck to mallet' },
    { icon: '⬆', name: 'Big', color: '#00FF88', desc: 'Mallet size up' },
  ];

  const startY = Math.round(108 * s);
  const lineH = Math.round(28 * s);
  ctx.textAlign = 'left';
  for (let i = 0; i < items.length; i++) {
    const item = items[i];
    const y = startY + i * lineH;
    // アイコン + 名前
    ctx.font = `bold ${Math.round(13 * s)}px ${FONT_STACK_BODY}`;
    ctx.fillStyle = item.color;
    ctx.fillText(`${item.icon} ${item.name}`, Math.round(30 * s), y);
    // 説明
    ctx.font = `${Math.round(11 * s)}px ${FONT_STACK_BODY}`;
    ctx.fillStyle = '#b4b4b4';
    ctx.fillText(item.desc, Math.round(150 * s), y);
  }

  // フィールド情報
  if (field) {
    const fieldY = startY + items.length * lineH + Math.round(16 * s);
    ctx.textAlign = 'center';
    ctx.font = `bold ${Math.round(14 * s)}px ${FONT_STACK_BODY}`;
    ctx.fillStyle = field.color;
    ctx.fillText(`Field: ${field.name}`, W / 2, fieldY);

    ctx.font = `${Math.round(11 * s)}px ${FONT_STACK_BODY}`;
    ctx.fillStyle = '#999';
    const traits: string[] = [];
    if (field.obstacles.length > 0) traits.push(`${field.obstacles.length} obstacles`);
    if (field.destructible) traits.push('destructible');
    if (field.goalSize >= 200) traits.push('wide goal');
    if (field.goalSize <= 150) traits.push('narrow goal');
    if (traits.length === 0) traits.push('standard');
    ctx.fillText(traits.join(' / '), W / 2, fieldY + Math.round(18 * s));
  }

  // フッタ
  ctx.textAlign = 'center';
  ctx.fillStyle = '#b4b4b4';
  ctx.font = `${Math.round(12 * s)}px ${FONT_STACK_BODY}`;
  ctx.fillText(AH_STRINGS.game.tapToResume, W / 2, H - Math.round(20 * s));
};

/** ゲームパッド接続/切断トースト描画（drawToastOnCanvas に委譲） */
export const drawToast = (ctx: CanvasRenderingContext2D, toast: GamepadToast | undefined, now: number): void => {
  const { WIDTH, HEIGHT } = CONSTANTS.CANVAS;
  drawToastOnCanvas(ctx, toast, now, WIDTH, HEIGHT);
};
