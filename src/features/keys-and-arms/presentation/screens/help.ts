/**
 * KEYS & ARMS — 操作ガイド画面モジュール
 * タイトルから ↑ キーで遷移する3ページのヘルプ画面。
 */

import { W, H } from '../../domain/constants';
import { BG } from '../canvas/palette';
import { K_R, K_RE, K_F, KEY_D } from '../canvas/sprites';
import { ACTION_LABEL, createInputHelpers } from '../../application/input';
import type { EngineContext } from '../engine-context';

/**
 * ヘルプ画面ファクトリ
 * @param ctx ゲームコンテキスト（状態・描画・音声・パーティクル・HUD）
 */
export function createHelpScreen(ctx: EngineContext) {
  const { game, draw } = ctx;
  const { $, onFill, txtC, txt, px } = draw;

  // 入力ヘルパー
  const { justPressed, jAct } = createInputHelpers(game.jp);

  // 3ページ構成
  const pages = [
    { title: 'CAVE STAGE', content: drawCaveHelp },
    { title: 'PRAIRIE STAGE', content: drawPrairieHelp },
    { title: 'CASTLE STAGE', content: drawCastleHelp },
  ];

  /** 洞窟ステージの操作説明 */
  function drawCaveHelp() {
    const sx = 40, sy = 70;

    txtC('EXPLORE & COLLECT 3 KEYS', W / 2, sy, 7);

    // 移動
    $.globalAlpha = .8;
    txt('\u2190\u2192\u2191\u2193', sx, sy + 30, 8);
    txt('MOVE / CLIMB', sx + 80, sy + 30, 6);

    // アクション
    txt(ACTION_LABEL, sx, sy + 56, 8);
    txt('GRAB KEY / HIT BAT', sx + 80, sy + 56, 6);

    txt('HOLD', sx, sy + 82, 8);
    txt(`OPEN CAGE (HOLD ${ACTION_LABEL})`, sx + 80, sy + 82, 6);

    txt('MASH', sx, sy + 108, 8);
    txt(`FORCE OPEN MIMIC (MASH ${ACTION_LABEL})`, sx + 80, sy + 108, 6);

    // ヒント
    $.globalAlpha = .5;
    txtC('STAY OUT OF ROOMS THAT SHOW "!"', W / 2, sy + 142, 6);
    txtC('PLACE ALL 3 KEYS AT THE DOOR', W / 2, sy + 156, 6);
    txtC('KEY ROOMS CHANGE EVERY LOOP', W / 2, sy + 170, 6);
    $.globalAlpha = 1;

    // スプライト装飾
    px(K_R, W / 2 - 60, sy + 190, 3, true);
    px(KEY_D, W / 2 - 20, sy + 194, 3, true);
    px(KEY_D, W / 2 + 10, sy + 194, 3, true);
    px(KEY_D, W / 2 + 40, sy + 194, 3, true);
  }

  /** 草原ステージの操作説明 */
  function drawPrairieHelp() {
    const sx = 40, sy = 70;

    txtC('DEFEAT ALL ENEMIES', W / 2, sy, 7);

    // 攻撃
    $.globalAlpha = .8;
    txt('\u2191 \u2192 \u2193', sx, sy + 30, 8);
    txt('ATTACK (UP/FWD/DOWN)', sx + 80, sy + 30, 6);

    // ガード
    txt('\u2190', sx, sy + 56, 8);
    txt('GUARD (BLOCK 1 FOE, 3 PER STAGE)', sx + 80, sy + 56, 6);

    // コンボ
    txt('COMBO', sx, sy + 82, 8);
    txt('CHAIN HITS FOR BONUS', sx + 80, sy + 82, 6);

    // スウィープ
    txt('COMBO 4', sx, sy + 108, 8);
    txt('NEXT ATTACK SWEEPS ALL 3 LANES', sx + 80, sy + 108, 6);

    // シールドの持ち越し
    txt('5 KILLS', sx, sy + 134, 8);
    txt('+1 SHIELD FOR THE CASTLE (MAX 4)', sx + 80, sy + 134, 6);

    // ヒント
    $.globalAlpha = .5;
    txtC('ATTACK WHEN "!" SHOWS. A MISS BREAKS THE COMBO', W / 2, sy + 156, 6);
    txtC('LOOP 4+: ARMORED FOES TAKE 2 HITS', W / 2, sy + 170, 6);
    $.globalAlpha = 1;

    // スプライト装飾
    px(K_F, W / 2 - 12, sy + 186, 3, true);
  }

  /** 城ステージの操作説明 */
  function drawCastleHelp() {
    const sx = 40, sy = 70;

    txtC('SET 6 GEMS ON PEDESTALS', W / 2, sy, 7);

    // 移動
    $.globalAlpha = .8;
    txt('\u2190 \u2192', sx, sy + 30, 8);
    txt('MOVE AROUND RING', sx + 80, sy + 30, 6);

    // 宝石設置
    txt(ACTION_LABEL, sx, sy + 56, 8);
    txt('PLACE GEM', sx + 80, sy + 56, 6);

    // シールド
    txt('\u2191', sx, sy + 82, 8);
    txt('SHIELD (PROTECT GEM)', sx + 80, sy + 82, 6);

    // カウンター
    txt('\u2193', sx, sy + 108, 8);
    txt('COUNTER (DEFLECT ARM)', sx + 80, sy + 108, 6);

    // ヒント
    $.globalAlpha = .5;
    txtC('RETURN TO SAFE ZONE FOR GEMS', W / 2, sy + 148, 6);
    txtC('PRAIRIE KILLS ADD SHIELDS', W / 2, sy + 164, 6);
    txtC('CLEAR A LOOP WITH NO DAMAGE: +10000 x LOOP', W / 2, sy + 180, 6);
    $.globalAlpha = 1;

    // スプライト装飾
    px(K_RE, W / 2 - 10, sy + 196, 2, true);
  }

  /** ヘルプ画面描画 */
  function drawHelp() {
    // 背景
    $.fillStyle = BG; $.fillRect(0, 0, W, H);

    // LCD スキャンライン
    $.fillStyle = 'rgba(145,158,125,0.08)';
    for (let y = 0; y < H; y += 2) $.fillRect(0, y, W, 1);

    // ページタイトル
    const page = pages[game.helpPage];
    txtC(page.title, W / 2, 24, 14);

    // 装飾ライン
    onFill(.15);
    const lw = 120;
    $.fillRect(W / 2 - lw / 2, 46, lw, 1);
    $.globalAlpha = 1;

    // ページ内容
    page.content();

    // ページインジケータ
    $.globalAlpha = .6;
    const pText = '< ' + (game.helpPage + 1) + '/3 >';
    txtC(pText, W / 2, H - 40, 8);
    $.globalAlpha = 1;

    // 操作ガイド（点滅）
    if (Math.floor(game.tick / 18) % 2) {
      $.globalAlpha = .5;
      txtC(`${ACTION_LABEL} OR ESC/RST: BACK`, W / 2, H - 20, 6);
      $.globalAlpha = 1;
    }

    // LCD ベゼル影
    onFill(.03);
    $.fillRect(0, 0, W, 3); $.fillRect(0, H - 3, W, 3);
    $.fillRect(0, 0, 3, H); $.fillRect(W - 3, 0, 3, H);
    $.globalAlpha = 1;
  }

  /** 入力処理 */
  function update() {
    // ← → でページ切替
    if (justPressed('arrowright') && game.helpPage < 2) { game.helpPage++; }
    if (justPressed('arrowleft') && game.helpPage > 0) { game.helpPage--; }

    // アクションキー / ESC でタイトルに戻る
    if (jAct() || justPressed('escape')) {
      game.state = 'title'; game.blink = 0;
    }
  }

  return { draw: drawHelp, update };
}
