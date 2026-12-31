/**
 * Primal Path E2E テストヘルパー
 *
 * ゲームの各画面操作を抽象化し、テストの可読性と保守性を向上させる。
 * Page Object パターンに基づき、UI の詳細をカプセル化する。
 */
import { type Dialog, type Locator, type Page, expect } from '@playwright/test';

/** localStorage のキー（GamePageWrapper の注意事項ダイアログ用） */
const NOTICE_STORAGE_KEY = 'game-notice-accepted:/primal-path';

/** セーブデータの localStorage のキー */
const SAVE_STORAGE_KEY = 'primal-path-v7';

/** ゲームフェーズの識別に使うテキストマーカー */
const PHASE_MARKERS = {
  title: '原始進化録',
  diff: 'ステージ選択',
  totem: '始祖トーテムを選べ',
  battle: 'Wave',
  evo: '進化を選べ',
  biome: '次のバイオームを選べ',
  over: '部族は',
  victory: '神話を刻んだ',
  tree: '永続文明ツリー',
  challenge: 'チャレンジモード',
  event: 'ランダムイベント',
  endless: 'ウェーブ',
  how: 'あそびかた',
  awakening: '覚醒する',
} as const;

export class PrimalPathHelper {
  constructor(readonly page: Page) {}

  /* ========== 準備 ========== */

  /** ゲームを開く前に、セーブデータを用意する（指定しない項目は初期値） */
  async seedSave(save: { bones?: number; tree?: Record<string, number>; clears?: number }): Promise<void> {
    const data = { bones: 0, tree: {}, clears: 0, runs: 0, best: {}, loopCount: 0, ...save };
    await this.page.addInitScript(([key, json]) => {
      if (!localStorage.getItem(key)) localStorage.setItem(key, json);
    }, [SAVE_STORAGE_KEY, JSON.stringify(data)] as const);
  }

  /* ========== ナビゲーション ========== */

  /**
   * ゲーム画面に遷移する（注意事項ダイアログを自動スキップ）
   *
   * addInitScript を使い、ページ読み込み前に localStorage を設定する。
   * これによりダイアログが表示されず、リロードも不要になる。
   */
  async navigateToGame(): Promise<void> {
    // ページ読み込み前に localStorage を設定
    await this.page.addInitScript((key) => {
      localStorage.setItem(key, 'true');
    }, NOTICE_STORAGE_KEY);

    // webpack 初回バンドルコンパイルを考慮した長めのタイムアウト
    await this.page.goto('/primal-path', { waitUntil: 'domcontentloaded', timeout: 90_000 });
    await expect(this.page.getByText(PHASE_MARKERS.title).first()).toBeVisible({ timeout: 30_000 });
  }

  /* ========== タイトル画面 ========== */

  /** ランを開始する（タイトル→難易度選択→ステージクリック→始祖トーテム選択） */
  async startRun(difficulty?: string): Promise<void> {
    await this.page.getByRole('button', { name: /はじめる/ }).click();
    await expect(this.page.getByText(PHASE_MARKERS.diff)).toBeVisible({ timeout: 5_000 });

    const stageSelector = difficulty ?? '原始';
    await this.page.getByText(stageSelector).first().click();

    // 難易度選択後に始祖トーテム選択画面が挟まるため、トーテムを1つ選んでランを開始する
    await this.selectTotem();
  }

  /** 始祖トーテムを選択する（既定: 血の祖） */
  async selectTotem(totemName = '血の祖'): Promise<void> {
    await expect(this.page.getByText(PHASE_MARKERS.totem)).toBeVisible({ timeout: 5_000 });
    await this.page.getByText(totemName).first().click();
  }

  /** 文明ツリー画面に遷移する */
  async goToTree(): Promise<void> {
    await this.page.getByRole('button', { name: /文明ツリー/ }).click();
    await expect(this.page.getByText(PHASE_MARKERS.tree)).toBeVisible({ timeout: 5_000 });
  }

  /** チャレンジモード画面に遷移する */
  async goToChallenge(): Promise<void> {
    await this.page.getByRole('button', { name: /チャレンジ/ }).click();
    await expect(this.page.getByText(PHASE_MARKERS.challenge)).toBeVisible({ timeout: 5_000 });
  }

  /** 戻るボタンをクリックする */
  async goBack(): Promise<void> {
    await this.page.getByText(/もどる|戻る/).first().click();
  }

  /** ランを開始しバトル画面まで遷移する（中間画面を自動処理） */
  async startRunAndReachBattle(difficulty?: string): Promise<void> {
    await this.startRun(difficulty);
    await this.advanceToPhase('battle');
  }

  /**
   * 終了画面に着くまで、選択を自動で進める（ランを始めた後に呼ぶ）
   *
   * @param onScreen 画面ごとに、操作の前に呼ぶ（画面の中身を確かめたいとき）
   */
  async playToEnd(onScreen: (screen: string) => Promise<void> = async () => {}): Promise<void> {
    // 見出しと、その画面で押すもの。戦闘は自動で進むので押さない
    const main = this.page.locator('main');
    const steps: ReadonlyArray<readonly [name: string, heading: string, target: Locator | undefined]> = [
      ['over', '同じ設定でもう一度', undefined],
      ['evo', PHASE_MARKERS.evo, main.getByRole('button').filter({ hasText: /ATK/ }).first()],
      ['event', PHASE_MARKERS.event, main.locator('button:not([disabled])').filter({ hasText: '→' }).last()],
      ['awakening', PHASE_MARKERS.awakening, main.getByRole('button', { name: PHASE_MARKERS.awakening })],
      ['keystone', 'キーストーンを選べ', main.getByRole('button').first()],
      ['revive', '仲間復活の儀', main.getByRole('button', { name: /スキップ/ })],
      ['biome', PHASE_MARKERS.biome, main.getByRole('button').first()],
      ['prefinal', '全バイオーム踏破！', main.getByRole('button', { name: /すぐに挑む/ })],
      ['battle', '降伏', undefined],
    ];
    for (;;) {
      let current: (typeof steps)[number] | undefined;
      for (const step of steps) {
        if (await this.page.getByText(step[1]).first().isVisible()) {
          current = step;
          break;
        }
      }
      if (current) await onScreen(current[0]);
      if (current?.[0] === 'over') return;
      // 演出の途中で画面が変わることがあるので、押せなければ次の周で見直す
      if (current?.[2]) await current[2].click({ timeout: 1_500 }).catch(() => undefined);
      await this.page.waitForTimeout(100);
    }
  }

  /* ========== バトル画面 ========== */

  /** バトルが終了するまで待機する */
  async waitForBattleEnd(timeout = 60_000): Promise<'evo' | 'over' | 'event' | 'biome' | 'awakening'> {
    const result = await Promise.race([
      this.page.getByText(PHASE_MARKERS.evo).waitFor({ timeout }).then(() => 'evo' as const),
      this.page.getByText(/部族は滅びた|部族は撤退|神話を刻んだ|探索を終えた/).waitFor({ timeout }).then(() => 'over' as const),
      this.page.getByText(PHASE_MARKERS.event).waitFor({ timeout }).then(() => 'event' as const),
      this.page.getByText(PHASE_MARKERS.biome).waitFor({ timeout }).then(() => 'biome' as const),
      this.page.getByText(/覚醒/).waitFor({ timeout }).then(() => 'awakening' as const),
    ]);
    return result;
  }

  /**
   * 降伏してゲームオーバーにする
   *
   * 現在のフェーズがバトル以外の場合は、中間画面を自動処理して
   * 次のバトル画面に到達してから降伏する。
   *
   * 戦闘は自動で進むので、ボタンを押す直前に勝って画面が変わることがある。
   * 確認ダイアログが出たかどうかで降伏できたかを判断し、出ていなければ次の戦闘でやり直す。
   */
  async surrender(maxAttempts = 5): Promise<void> {
    let confirmed = false;
    const acceptDialog = async (dialog: Dialog): Promise<void> => {
      confirmed = true;
      await dialog.accept();
    };
    this.page.on('dialog', acceptDialog);
    try {
      let lastError: unknown;
      for (let attempt = 0; attempt < maxAttempts && !confirmed; attempt += 1) {
        // バトル画面に到達するまで中間画面を処理
        await this.advanceToPhase('battle');
        await this.page
          .getByText('降伏')
          .click({ timeout: 2_000 })
          .catch((error: unknown) => {
            lastError = error;
          });
      }
      if (!confirmed) {
        throw new Error(`降伏できないまま ${maxAttempts} 回の試行が終わった`, { cause: lastError });
      }
    } finally {
      this.page.off('dialog', acceptDialog);
    }
  }

  /* ========== 進化画面 ========== */

  /** 進化を選択する（0-indexed） */
  async selectEvolution(index = 0): Promise<void> {
    // 進化カードはボタン要素で ATK/HP/DEF テキストを含む
    const cards = this.page.getByRole('button').filter({ hasText: /ATK/ });
    const count = await cards.count();
    if (count > index) {
      await cards.nth(index).click();
    }
  }

  /** 「バトルへ」ボタンをクリック（進化上限到達時） */
  async proceedToBattle(): Promise<void> {
    await this.page.getByText(/バトルへ/).click();
  }

  /* ========== イベント画面 ========== */

  /** イベントの選択肢を選ぶ（0-indexed、disabled ボタンは除外） */
  async chooseEvent(index = 0): Promise<void> {
    // 有効なイベント選択肢のみ対象（disabled=骨不足のボタンを除外）
    const choices = this.page.locator('main button:not([disabled])');
    const count = await choices.count();
    if (count > index) {
      await choices.nth(index).click();
    }
  }

  /* ========== ゲームオーバー画面 ========== */

  /** タイトルに戻る */
  async returnToTitle(): Promise<void> {
    await this.page.getByText('タイトルへ').click();
    await expect(this.page.getByText(PHASE_MARKERS.title).first()).toBeVisible({ timeout: 5_000 });
  }

  /* ========== フェーズ検出 ========== */

  /** 現在のフェーズをテキストマーカーから推定する */
  async getCurrentPhase(): Promise<string> {
    for (const [phase, marker] of Object.entries(PHASE_MARKERS)) {
      const isVisible = await this.page.getByText(marker).first().isVisible().catch(() => false);
      if (isVisible) return phase;
    }
    return 'unknown';
  }

  /* ========== ユーティリティ ========== */

  /** localStorage をクリアしてゲーム状態をリセットする（注意事項の受諾は維持） */
  async resetGameState(): Promise<void> {
    await this.page.evaluate((key) => {
      const noticeAccepted = localStorage.getItem(key);
      localStorage.clear();
      if (noticeAccepted) {
        localStorage.setItem(key, noticeAccepted);
      }
    }, NOTICE_STORAGE_KEY);
  }

  /** ページをリロードする */
  async reload(): Promise<void> {
    await this.page.reload({ waitUntil: 'domcontentloaded' });
    await expect(this.page.getByText(PHASE_MARKERS.title).first()).toBeVisible({ timeout: 15_000 });
  }

  /** 指定テキストが画面に表示されるまで待機する */
  async waitForText(text: string | RegExp, timeout = 10_000): Promise<void> {
    await this.page.getByText(text).first().waitFor({ timeout });
  }

  /** 指定テキストが画面に表示されていることを検証する */
  async expectVisible(text: string | RegExp): Promise<void> {
    await expect(this.page.getByText(text).first()).toBeVisible();
  }

  /* ========== プライベートメソッド ========== */

  /**
   * 指定フェーズに到達するまで中間画面を自動処理する
   *
   * ゲームのフェーズ遷移に応じて適切なアクション（進化選択、イベント選択等）を
   * 自動実行し、目的のフェーズまで進行する。
   */
  private async advanceToPhase(target: 'battle' | 'over', maxIterations = 30): Promise<void> {
    for (let i = 0; i < maxIterations; i++) {
      const phase = await this.getCurrentPhase();

      // 目的フェーズに到達
      if (phase === target) return;
      // ゲームオーバーは常に終了条件
      if (phase === 'over' || phase === 'victory') return;

      // 中間画面を処理
      if (phase === 'evo') {
        await this.selectEvolution(0);
        await this.page.waitForTimeout(800);
        continue;
      }
      if (phase === 'event') {
        // disabled でない有効な選択肢をクリック + オーバーレイ表示(1.2秒)を待つ
        const choices = this.page.locator('main button:not([disabled])');
        const count = await choices.count();
        if (count > 0) {
          await choices.first().click();
          // イベント結果のオーバーレイアニメーション完了を待つ
          await this.page.waitForTimeout(2000);
        } else {
          await this.page.waitForTimeout(1000);
        }
        continue;
      }
      if (phase === 'biome') {
        await this.page.locator('main button').first().click();
        await this.page.waitForTimeout(1000);
        continue;
      }
      if (phase === 'awakening') {
        await this.page.getByRole('button', { name: PHASE_MARKERS.awakening }).click();
        // 覚醒の演出が終わるのを待つ
        await this.page.waitForTimeout(1500);
        continue;
      }

      // 未知のフェーズまたは遷移中は待機
      await this.page.waitForTimeout(1000);
    }
  }
}
