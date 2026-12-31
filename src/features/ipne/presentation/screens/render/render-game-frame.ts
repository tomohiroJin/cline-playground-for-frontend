/**
 * ゲームフレーム描画関数
 *
 * 地形・敵・自分を描き、灯りと影を掛け、最後に光るものと演出を重ねる。
 */
import { TileType } from '../../../domain/types/world';
import {
  calculateViewport,
  calculateTileSize,
  getCanvasSize,
  calculateCameraOrigin,
  getViewportTiles,
} from '../../services/viewport-service';
import { findPath } from '../../../domain/services/pathfinder-service';
import { SPRITE_SIZES } from '../../config';
import type { RenderContext, FrameContext } from './render-context';
import type { Position } from '../../../domain/types/world';
import type { Viewport } from '../../services/viewport-service';
import { drawWorld } from './draw-world';
import { drawAttackWarnings } from './draw-attack-warnings';
import { drawEnemies } from './draw-enemies';
import { combatEffects } from './combat-effects';
import { drawPlayer } from './draw-player';
import { drawOverlays } from './draw-overlays';
import { drawLights } from './draw-lights';
import { drawSkillEffects } from './draw-skill-effects';
import { drawSurveyPoints } from './draw-survey-points';

/**
 * ゲームフレームを描画する
 */
export function renderGameFrame(rc: RenderContext): void {
  const {
    canvas,
    canvasWrapperRef,
    map,
    player,
    enemies,
    goalPos,
    debugState,
    effectManagerRef,
    visualPositionsRef,
    hitStopRef,
  } = rc;

  // 空マップの場合は描画しない
  if (map.length === 0 || !map[0]) return;

  // ヒットストップ: 描画用タイムスタンプを解決（凍結中は時が止まる）
  const realNow = rc.now;
  const visualNow = hitStopRef.current.resolveVisualNow(realNow);

  const mapWidth = map[0].length;
  const mapHeight = map.length;

  // デバッグモードで全体表示の場合とビューポート表示の場合で分岐
  const useFullMap = debugState.enabled && debugState.showFullMap;

  let tileSize: number;
  let offsetX = 0;
  let offsetY = 0;
  let viewport: Viewport;

  // CanvasWrapper サイズからタイルサイズを動的に計算
  const wrapper = canvasWrapperRef.current;
  const availableWidth = wrapper ? wrapper.clientWidth : window.innerWidth;
  const availableHeight = wrapper ? wrapper.clientHeight : window.innerHeight;
  const tiles = getViewportTiles(availableWidth);
  const dynamicTileSize = calculateTileSize(availableWidth, availableHeight, tiles);

  if (useFullMap) {
    // 全体マップ表示：マップ全体が収まるようにタイルサイズを計算
    const canvasSize = getCanvasSize(dynamicTileSize, tiles);
    // 同値でも width/height への代入はキャンバス全消去とコンテキスト状態リセットを引き起こすため、差分がある時のみ代入する
    if (canvas.width !== canvasSize.width) canvas.width = canvasSize.width;
    if (canvas.height !== canvasSize.height) canvas.height = canvasSize.height;
    tileSize = Math.min(
      Math.floor(canvasSize.width / mapWidth),
      Math.floor(canvasSize.height / mapHeight)
    );
    // 中央揃え
    offsetX = Math.floor((canvasSize.width - mapWidth * tileSize) / 2);
    offsetY = Math.floor((canvasSize.height - mapHeight * tileSize) / 2);
    // ダミーのビューポート（全体表示用）
    viewport = { x: 0, y: 0, width: mapWidth, height: mapHeight, tileSize };
  } else {
    // 通常のビューポート表示（動的 tileSize を使用）
    viewport = calculateViewport(player, mapWidth, mapHeight, dynamicTileSize, tiles);
    tileSize = viewport.tileSize;
    const canvasSize = getCanvasSize(tileSize, tiles);
    // 同値でも width/height への代入はキャンバス全消去とコンテキスト状態リセットを引き起こすため、差分がある時のみ代入する
    if (canvas.width !== canvasSize.width) canvas.width = canvasSize.width;
    if (canvas.height !== canvasSize.height) canvas.height = canvasSize.height;
  }

  // 視覚位置の解決（論理タイル座標 → 補間座標）とエントリ掃除
  const tracker = visualPositionsRef.current;
  const activeIds = new Set<string>(['player']);
  for (const enemy of enemies) activeIds.add(`enemy-${enemy.id}`);
  tracker.prune(activeIds);
  const playerVisual = tracker.resolve('player', player, visualNow, player.dashUntil);

  // カメラ原点（通常時は補間位置追従、全体マップ時は原点固定）
  const cameraOrigin: Position = useFullMap
    ? { x: 0, y: 0 }
    : calculateCameraOrigin(playerVisual, mapWidth, mapHeight, tiles);

  // ビューポートの整数原点はタイルループの起点に使うため、補間カメラの整数部に合わせる（通常時のみ）
  if (!useFullMap) {
    viewport.x = Math.floor(cameraOrigin.x);
    viewport.y = Math.floor(cameraOrigin.y);
  }

  // スタート位置を探す（パス描画用）
  let startPos: Position | null = null;
  for (let y = 0; y < mapHeight && !startPos; y++) {
    for (let x = 0; x < mapWidth; x++) {
      if (map[y][x] === TileType.START) {
        startPos = { x, y };
        break;
      }
    }
  }

  // パス計算（デバッグモードでパス表示が有効な場合）
  let path: Position[] = [];
  if (debugState.enabled && debugState.showPath && startPos) {
    path = findPath(map, startPos, goalPos);
  }

  // マップ描画（T-02.2: スプライト描画）
  // カメラの小数部で右端・下端に隙間ができないよう、描画タイルを1つ広げる
  const drawWidth = useFullMap ? mapWidth : viewport.width + 1;
  const drawHeight = useFullMap ? mapHeight : viewport.height + 1;
  const spriteScale = tileSize / SPRITE_SIZES.base;

  const toScreenPosition = (pos: Position): Position => ({
    x: Math.round(offsetX + (pos.x - cameraOrigin.x) * tileSize + tileSize / 2),
    y: Math.round(offsetY + (pos.y - cameraOrigin.y) * tileSize + tileSize / 2),
  });

  // プレイヤーのスクリーン座標を補間位置で計算（FrameContext 構築に必要）
  const playerScreen = toScreenPosition(playerVisual);

  // シェイクオフセット取得（drawWorld で save/translate、後段で restore するため両側で参照）
  const shakeOffset = effectManagerRef.current.getShakeOffset(visualNow);

  // FrameContext を構築してワールド描画層へ渡す
  // now はヒットストップ凍結後の visualNow に差し替える（描画・補間はすべて凍結対象）
  const frame: FrameContext = {
    ...rc,
    now: visualNow,
    realNow,
    viewport, tileSize, offsetX, offsetY, useFullMap, drawWidth, drawHeight,
    spriteScale, startPos, path, playerScreen, playerVisual, toScreenPosition,
    cameraOrigin, glowQueue: [],
  };

  // ワールド描画（背景・マップ・パス・罠・壁・アイテム）
  drawWorld(frame, shakeOffset);
  drawSurveyPoints(frame);

  // 敵の攻撃が届くマスを床に示す（敵とプレイヤーの下）
  drawAttackWarnings(frame);

  // 敵描画（敵スプライト・撃破アニメ・ボスHPオーラ・攻撃エフェクト）
  drawEnemies(frame);

  // 回避・見切り・職業技の見た目（プレイヤーの下）
  drawSkillEffects(frame);

  // プレイヤー描画（プレイヤー本体・オーラ・シールド・残像・武器光跡・衝撃波・パーティクル）
  drawPlayer(frame);

  // 灯りと影を掛けてから、自分で光るものを重ねる（全体マップ表示では掛けない）
  if (!useFullMap) drawLights(frame);
  for (const draw of frame.glowQueue) draw();

  // 戦闘エフェクト処理（攻撃/被弾トリガー・外部キュー・エフェクト更新描画・フローティングテキスト）
  combatEffects(frame);

  // オーバーレイ描画（低HP警告・コンボ・ボスWARNING・シェイク復元・暗転・ステージ演出・自動マップ・デバッグ）
  drawOverlays(frame, shakeOffset);
}
