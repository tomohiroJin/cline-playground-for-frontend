/**
 * 百鬼うつし・宵 の E2E
 *
 * 導入と絵巻、10×10 の7問を順に解く進行と解説文、進行の保存、×印の3つの置き方、「矛盾を見る」、
 * 見立てと朱印とプレイログ、なぞり入力（マウスとタッチ）と元に戻す／やり直し、キーボードの十字カーソル、
 * 数字の消し込み、完成した行・列への自動×、スマホ幅での大きさ、15×15 の盤面、控えの続き、そろった行・列の墨、物語の場面（導入・幕間・結末）、彩色の絵、赤い円、護符の紋（日替わり）、開発用の描画ページ、書体の指定を確かめる。
 * 答えの絵は domain の問題データ（画像を含まない純粋な TypeScript）から読む。
 */
import { test, expect, type Locator, type Page } from '@playwright/test';
import { PUZZLES } from '../../src/features/hyakki-yoi/domain/puzzles';
import { FORMER_AT_7 } from '../../src/features/hyakki-yoi/domain/test-helpers/former-order-saves';
import { SOLVE_ORDER, SOLVE_ORDER_EDITION } from '../../src/features/hyakki-yoi/domain/solve-order';
import { ENDING_SCENES, INTERLUDES, INTRO_SCENES } from '../../src/features/hyakki-yoi/domain/stories';
import { createTalismanPuzzle } from '../../src/features/hyakki-yoi/domain/talisman';

// 宵の書体（Google Fonts の Shippori Mincho）は、テストでは取りに行かない。
// 遅れて届くと文字が組み直されて盤面が動き、タップの位置がずれることがある。外部の通信にも左右させない。
// 読み込みの指定が入っていることは「書体」のテストで確かめる（link 要素は、取得を止めても残る）。
test.beforeEach(async ({ page }) => {
  await page.route(/fonts\.googleapis\.com\/css2\?family=Shippori/, (route) => route.abort());
});

/** 当たり判定の下限（CSS px）。decisions.md による */
const MIN_HIT_SIZE_PX = 24;
/** 幅 390px に行の数字と一緒に収める 15×15 だけの、マスの一辺（CSS px）。decisions.md による */
const PHONE_WIDE_CELL_PX = 22;
/** 地の色（漆黒 #0d0015） */
const SHIKKOKU_RGB = 'rgb(13, 0, 21)';
/** スマホの幅（design.md「幅390px前後」） */
const PHONE_VIEWPORT = { width: 390, height: 844 };

const cellAt = (page: Page, row: number, col: number): Locator =>
  page.locator(`button[data-row="${row}"][data-col="${col}"]`);

const FIRST_FRAME = '一 控え「先を行くもの」を写す';
const SECOND_FRAME = '二 控え「火をまとうもの」を写す';

/** ページを開き、絵巻の画面にする。注意書きと導入は、初めて開いたときだけ出るので、出ていれば閉じる */
const openScroll = async (page: Page, path = '/hyakki-yoi') => {
  await page.goto(path);
  const notice = page.getByRole('dialog', { name: 'ゲーム注意事項' });
  const intro = page.getByRole('button', { name: 'とばす' });
  const scroll = page.getByRole('list', { name: '絵巻' });
  await expect(notice.or(intro).or(scroll).first()).toBeVisible();
  if (await notice.isVisible()) await notice.getByRole('button', { name: 'OK' }).click();
  await expect(intro.or(scroll).first()).toBeVisible();
  if (await intro.isVisible()) await intro.click();
  await expect(scroll).toBeVisible();
};

/** 絵巻で、いま写せる（開いていて、まだ解いていない）枠 */
const openFrames = (page: Page) => page.getByRole('button', { name: /を写す$/ });

/** 鬼より前に解く問題を、解いた状態にした保存（鬼は解く順番の先頭なので、何も解いていない保存になる） */
const SOLVED_BEFORE_ONI = JSON.stringify({
  progress: {
    introSeen: false,
    autoCross: true,
    puzzles: Object.fromEntries(
      SOLVE_ORDER.slice(0, SOLVE_ORDER.indexOf('oni')).map((id) => {
        const solution = PUZZLES.find((puzzle) => puzzle.id === id)?.solution ?? [];
        return [id, { board: solution.map((cells) => cells.map((filled) => (filled ? '#' : '.')).join('')), missCount: 0 }];
      }),
    ),
  },
});

/**
 * 鬼の問題（絵巻の1枠目）を開く。解く順番が変わってもテストが使えるよう、
 * 鬼より前に解く問題を解いた状態の保存を仕込んでから始める。
 */
const openGame = async (page: Page, path = '/hyakki-yoi') => {
  await page.goto(path);
  await page.evaluate((saved) => localStorage.setItem('hyakki-yoi:v1', saved), SOLVED_BEFORE_ONI);
  await openScroll(page, path);
  await page.getByRole('button', { name: FIRST_FRAME }).click();
  await expect(page.locator('button[data-row]')).toHaveCount(100);
};

/** 収録 index 番の答えの、塗るべきマス（1始まり） */
const listSolutionCells = (index: number): ReadonlyArray<readonly [number, number]> =>
  (PUZZLES[index]?.solution ?? []).flatMap((cells, row) =>
    cells.flatMap((filled, col) => (filled ? [[row + 1, col + 1] as const] : [])),
  );

/** いま表示している盤面に、収録 index 番の答えを、先頭から ratio の割合まで塗る（塗り済みのマスは飛ばす） */
const fillSolution = async (page: Page, index: number, ratio = 1) => {
  const cells = listSolutionCells(index);
  for (const [row, col] of cells.slice(0, Math.ceil(cells.length * ratio))) {
    const cell = cellAt(page, row, col);
    if ((await cell.getAttribute('data-mark')) !== 'filled') await cell.click();
  }
};

/** 見立ての札 */
const cardOf = (page: Page, name: string): Locator =>
  page.getByRole('group', { name: '見立て' }).getByRole('button', { name, exact: true });

const guess = async (page: Page, name: string) => {
  await cardOf(page, name).click();
};

const centerOf = async (cell: Locator) => {
  const box = await cell.boundingBox();
  if (box === null) throw new Error('マスが画面に無い');
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
};

const marksOf = (page: Page, cells: ReadonlyArray<readonly [number, number]>) =>
  Promise.all(cells.map(([row, col]) => cellAt(page, row, col).getAttribute('data-mark')));

test.describe('百鬼うつし・宵 導入と絵巻', () => {
  test('導入を閉じると絵巻になり、12枠が右から左へ並ぶ。はじめに写せるのは1枠だけ', async ({ page }) => {
    await page.goto('/hyakki-yoi');
    await page.getByRole('dialog', { name: 'ゲーム注意事項' }).getByRole('button', { name: 'OK' }).click();

    // 導入の3場面を、1つずつ送れる
    for (const [index, scene] of INTRO_SCENES.entries()) {
      await expect(page.getByText(scene.text)).toBeVisible();
      await expect(page.getByRole('img', { name: scene.alt })).toBeVisible();
      await page.getByRole('button', { name: index < 2 ? 'つづき' : '絵巻をひらく' }).click();
    }

    const frames = page.getByRole('list', { name: '絵巻' }).getByRole('button');
    await expect(frames).toHaveCount(12);
    await expect(frames.and(page.locator(':enabled'))).toHaveCount(1);
    await expect(openFrames(page)).toHaveCount(1);
    await expect(page.getByRole('button', { name: /（まだ写せない）$/ })).toHaveCount(0);

    // 1枠目が、2枠目より右にある（右から左へ読む）
    const first = await page.getByRole('button', { name: /^一 / }).boundingBox();
    const second = await page.getByRole('button', { name: /^二 / }).boundingBox();
    expect(first?.x ?? 0).toBeGreaterThan(second?.x ?? 0);
  });

  test('動きを減らす設定では、霧を動かさない', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await openScroll(page);

    const animation = await page
      .getByRole('button', { name: /^一 / })
      .evaluate((frame) => getComputedStyle(frame).animationName);
    expect(animation).toBe('none');
  });
});

/** 名簿の順の、期待する表示（絵巻の枠の名札と、「暁の帖では」の1行） */
const EXPECTED_BY_ID: Readonly<Record<string, { readonly name: string; readonly frame: string; readonly akatsuki: string }>> = {
  oni: { name: '青鬼', frame: '一 青鬼（朱印：墨）', akatsuki: '顔は見ていない。' },
  onibi: { name: '鬼火', frame: '二 鬼火（朱印：墨）', akatsuki: '灯だけが歩いていた。' },
  karakasa: { name: '唐傘', frame: '三 唐傘（朱印：墨）', akatsuki: '足の数は覚えていない。' },
  biwa: { name: '琵琶', frame: '四 琵琶（朱印：墨）', akatsuki: '誰も弾いていないのに鳴った。' },
  katawaguruma: { name: '片輪車', frame: '五 片輪車（朱印：墨）', akatsuki: '見なかったから、ここにいる。' },
  hitotsume: { name: '一つ目小僧', frame: '六 一つ目小僧（朱印：墨）', akatsuki: 'おれも控えた。' },
  rokurokubi: { name: 'ろくろ首', frame: '七 ろくろ首（朱印：墨）', akatsuki: '塀の上を顔だけが渡った。' },
  kitsune: { name: '狐', frame: '八 狐（朱印：墨）', akatsuki: '火の数を数えた。' },
  nekomata: { name: '猫又', frame: '九 猫又（朱印：墨）', akatsuki: '跳びかかって来たのは、たぶん猫だった。' },
  okuriokami: { name: '送り狼', frame: '十 送り狼（朱印：墨）', akatsuki: '後ろにいた。' },
  tengu: { name: '天狗', frame: '十一 天狗（朱印：墨）', akatsuki: '誰も投げていない。' },
  nue: { name: '鵺', frame: '十二 鵺（朱印：墨）', akatsuki: '名は、絵師にも分からないだろう。' },
};

test.describe('百鬼うつし・宵 12問を順に解く', () => {
  test('前の問題を解くと次が開き、完成するたびに名前と解説文が出て、絵巻に12体が並ぶ', async ({ page }) => {
    test.setTimeout(300_000);
    await openScroll(page);
    await openFrames(page).click();
    const status = page.getByRole('status');

    // 解く順番（10×10 の7問 → 15×15 の5問。最初が鬼、最後が鵺）のとおりに進む
    for (const [position, id] of SOLVE_ORDER.entries()) {
      const expected = EXPECTED_BY_ID[id];
      if (expected === undefined) throw new Error(`期待値の無い問題: ${id}`);
      if (position > 0) await page.getByRole('button', { name: '次の問題へ' }).click();
      // 三体・七体・十体めのあとは、幕間が1度入る
      const interlude = INTERLUDES.find(({ solvedCount }) => solvedCount === position);
      if (interlude !== undefined) {
        await expect(page.getByRole('heading', { name: interlude.title })).toBeVisible();
        await expect(page.getByText(interlude.scene.text)).toBeVisible();
        await page.getByRole('button', { name: '次の問題へ' }).click();
      }
      await expect(status).toHaveText('');

      await fillSolution(
        page,
        PUZZLES.findIndex((puzzle) => puzzle.id === id),
      );

      // 名前と、解説文と、「暁の帖では」の1行が出る
      await expect(status).toContainText(`完成 ― ${expected.name}`);
      await expect(page.getByLabel('解説')).toContainText('師の控えには');
      await expect(page.getByText(`暁の帖では：${expected.akatsuki}`)).toBeVisible();
    }
    await expect(page.getByRole('button', { name: '次の問題へ' })).toHaveCount(0);

    // 12体がそろったので、絵巻へ戻ると先に結末が出る。閉じると絵巻
    await page.getByRole('button', { name: '絵巻へ戻る' }).click();
    await expect(page.getByText('十二がそろった。', { exact: false })).toBeVisible();
    await page.getByRole('button', { name: 'とばす' }).click();

    // 12枠すべてに名札と朱印が付いている
    for (const { frame } of Object.values(EXPECTED_BY_ID)) {
      await expect(page.getByRole('button', { name: frame })).toBeVisible();
    }

    // 解いた枠から、完成した絵を見返せる
    await page.getByRole('button', { name: '一 青鬼（朱印：墨）' }).click();
    await expect(status).toContainText('完成 ― 青鬼');
  });
});

test.describe('百鬼うつし・宵 進行の保存', () => {
  test('開き直しても、途中の盤面・解いた問題・朱印が残り、続きから遊べる', async ({ page }) => {
    await openGame(page);

    // 1問目を、見立てに当ててから解く（金朱）。2問目は途中まで
    await fillSolution(page, 0, 0.3);
    await guess(page, '青鬼');
    await fillSolution(page, 0);
    await page.getByRole('button', { name: '次の問題へ' }).click();
    await cellAt(page, 2, 5).click();
    await cellAt(page, 2, 1).click({ button: 'right' });

    // 開き直すと、導入は出ず、絵巻から始まる
    await page.reload();
    await expect(page.getByRole('list', { name: '絵巻' })).toBeVisible();
    await expect(page.getByRole('button', { name: '一 青鬼（朱印：金朱）' })).toBeVisible();

    // 2問目の途中の盤面が残っている
    await page.getByRole('button', { name: SECOND_FRAME }).click();
    expect(await marksOf(page, [[2, 5], [2, 1], [2, 2]])).toEqual(['filled', 'crossed', 'blank']);
  });

  test('保存が壊れていたら捨てて、最初の状態から始まる', async ({ page }) => {
    await openScroll(page);
    await page.evaluate(() => localStorage.setItem('hyakki-yoi:v1', '{壊れている'));

    await page.reload();

    await expect(page.getByText(INTRO_SCENES[0]?.text ?? '')).toBeVisible();
  });
});

test.describe('百鬼うつし・宵 ×印', () => {
  test('「×」への切り替え・右クリック・X キーのどれでも×を置ける', async ({ page }) => {
    await openGame(page);

    // 切り替えボタン
    await page.getByRole('button', { name: '×', exact: true }).click();
    await cellAt(page, 1, 1).click();
    await expect(cellAt(page, 1, 1)).toHaveAttribute('data-mark', 'crossed');

    // 「塗」に戻すと、クリックは塗りになる
    await page.getByRole('button', { name: '塗', exact: true }).click();
    await cellAt(page, 1, 2).click();
    await expect(cellAt(page, 1, 2)).toHaveAttribute('data-mark', 'filled');

    // 右クリック（「塗」のままでも×）
    await cellAt(page, 2, 1).click({ button: 'right' });
    await expect(cellAt(page, 2, 1)).toHaveAttribute('data-mark', 'crossed');

    // X キー
    await cellAt(page, 3, 1).focus();
    await page.keyboard.press('x');
    await expect(cellAt(page, 3, 1)).toHaveAttribute('data-mark', 'crossed');

    // 同じ印をもう一度置くと消える
    await cellAt(page, 3, 1).click({ button: 'right' });
    await expect(cellAt(page, 3, 1)).toHaveAttribute('data-mark', 'blank');
  });
});

test.describe('百鬼うつし・宵 矛盾を見る', () => {
  test('押したときだけ、数字と両立しない行に印が付き、置き直すと消える', async ({ page }) => {
    await openGame(page);
    const contradictedRow = page.getByRole('rowheader', { name: '1行目の数字 1（矛盾）' });

    // 1問目の1行目の数字は 1。2マス離して塗っても、押すまでは何も示さない
    await cellAt(page, 1, 1).click();
    await cellAt(page, 1, 3).click();
    await expect(contradictedRow).toHaveCount(0);

    await page.getByRole('button', { name: '矛盾を見る' }).click();
    await expect(contradictedRow).toBeVisible();
    await expect(page.getByText('数字と矛盾する行・列が 1 本あります')).toBeVisible();

    // 置き直すと表示は消える
    await cellAt(page, 1, 1).click();
    await expect(contradictedRow).toHaveCount(0);
  });
});

test.describe('百鬼うつし・宵 見立てと朱印', () => {
  test('スマホの15×15でも、盤の上の知らせで見立てが開いたと分かり、盤は動かず、押すと見立ての札へ移る。外しても当てても、印が出るだけで盤は動かない', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    // 鵺は列の数字がいちばん高く、盤の下端がいちばん下に来る
    const index = PUZZLES.findIndex(({ id }) => id === 'nue');
    const solvedOthers = PUZZLES.filter(({ id }) => id !== 'nue').map(({ id, solution }) => [
      id,
      { board: solution.map((cells) => cells.map((filled) => (filled ? '#' : '.')).join('')), missCount: 0 },
    ]);
    await page.goto('/hyakki-yoi');
    await page.evaluate(
      (saved) => localStorage.setItem('hyakki-yoi:v1', saved),
      JSON.stringify({ progress: { introSeen: true, puzzles: Object.fromEntries(solvedOthers) } }),
    );
    await openScroll(page);
    await page.getByRole('button', { name: /^十二 / }).click();

    const cells = listSolutionCells(index);
    const needed = Math.ceil(cells.length * 0.25);
    const firstCell = cellAt(page, 1, 1);
    const lastCell = cellAt(page, 15, 15);
    const go = page.getByRole('button', { name: '見立てが開いた' });
    await expect(page.getByText(`見立てまであと${needed}マス`)).toBeInViewport({ ratio: 1 });
    await expect(lastCell).toBeInViewport({ ratio: 1 });
    const before = await firstCell.boundingBox();

    for (const [row, col] of cells.slice(0, needed)) await cellAt(page, row, col).click();
    await expect(go).toBeInViewport({ ratio: 1 });
    // 矛盾を調べた結果が隣に出ても、盤は動かない
    await page.getByRole('button', { name: '矛盾を見る' }).click();
    expect(await firstCell.boundingBox()).toEqual(before);

    await go.click();
    await expect(page.getByRole('group', { name: '見立て' })).toBeFocused();
    const cards = page.getByRole('group', { name: '見立て' }).getByRole('button');
    for (const card of await cards.all()) await expect(card).toBeInViewport({ ratio: 1 });
    await expect(page.getByText(/^いま当てれば/)).toBeInViewport({ ratio: 1 });

    // 札は押した瞬間に決まるので、指で押し分けられる大きさと間隔がある。盤とも離れている
    const boxes = await cards.evaluateAll((all) => all.map((card) => card.getBoundingClientRect().toJSON()));
    expect(Math.min(...boxes.map(({ width }) => width))).toBeGreaterThanOrEqual(100);
    expect(Math.min(...boxes.map(({ height }) => height))).toBeGreaterThanOrEqual(56);
    expect(Math.min(boxes[1].left - boxes[0].right, boxes[2].left - boxes[1].right)).toBeGreaterThanOrEqual(12);
    const lastBox = await lastCell.boundingBox();
    expect(boxes[0].top - ((lastBox?.y ?? 0) + (lastBox?.height ?? 0))).toBeGreaterThanOrEqual(12);

    // 外すと墨、当てると朱印が、盤の上と札に出る。知らせは消える。どちらでも盤と札は動かない
    const readPlaces = () =>
      page.evaluate(() =>
        [...document.querySelectorAll('button[data-row="1"][data-col="1"], [role="group"][aria-label="見立て"] button')].map((element) => {
          const { x, y, width, height } = element.getBoundingClientRect();
          return [x, y + window.scrollY, width, height];
        }),
      );
    const places = await readPlaces();
    await guess(page, '天狗');
    await expect(page.getByTestId('board-mark')).toHaveAttribute('data-outcome', 'miss');
    await expect(go).toHaveCount(0);
    await expect(cardOf(page, '天狗')).toBeDisabled();
    expect(await readPlaces()).toEqual(places);
    await guess(page, '鵺');
    await expect(page.getByTestId('board-mark')).toHaveAttribute('data-outcome', 'hit');
    await expect(cardOf(page, '鵺')).toHaveAttribute('data-outcome', 'hit');
    expect(await readPlaces()).toEqual(places);

    // 印が重なっていても、下のマスに印を置ける
    await cellAt(page, 8, 8).click();
    await expect(cellAt(page, 8, 8)).toHaveAttribute('data-mark', 'filled');
  });

  test('見立ては25%塗ると開き、写し終えると朱印が出る。見立て時の塗り進み具合がログに残る', async ({ page }) => {
    await openGame(page);
    await expect(page.getByRole('note', { name: '控え「先を行くもの」' })).toBeVisible();

    // 塗る前は見立てられず、あと何マスで開くかが出る（鬼は塗るべきマスが57なので、15マス）
    await expect(cardOf(page, '青鬼')).toBeDisabled();
    await expect(page.getByText('あと15マス塗ると、見立てられる')).toBeVisible();

    // 六割ほど塗ったところで、まず外す（続けられる）
    await fillSolution(page, 0, 0.6);
    await guess(page, '鬼火');
    await expect(page.getByText('見立て違い。', { exact: false })).toBeVisible();

    // 次に当てる。もう見立てられなくなる
    await guess(page, '青鬼');
    await expect(page.getByText('見立てどおり')).toBeVisible();
    await expect(cardOf(page, '一つ目小僧')).toBeDisabled();

    // 写し終えると、名前と朱印（一度外したので墨）が出る
    await fillSolution(page, 0);
    await expect(page.getByRole('status')).toHaveText('完成 ― 青鬼朱印：墨');

    // 2問目は外さずに、半分より前に当てる → 金朱
    await page.getByRole('button', { name: '次の問題へ' }).click();
    await expect(page.getByRole('note', { name: '控え「火をまとうもの」' })).toBeVisible();
    await fillSolution(page, 1, 0.4);
    await guess(page, '鬼火');
    await fillSolution(page, 1);
    await expect(page.getByRole('status')).toHaveText('完成 ― 鬼火朱印：金朱');

    // 見立てのたびに、塗り進み具合が保存キー hyakki-yoi:v1 に残る
    const log = await page.evaluate(() => JSON.parse(localStorage.getItem('hyakki-yoi:v1') ?? '{}').playLog.mitate);
    expect(
      log.map((entry: { puzzleId: string; correct: boolean; progress: number }) => [
        entry.puzzleId,
        entry.correct,
        Math.round(entry.progress * 100),
      ]),
    ).toEqual([
      ['oni', false, 61],
      ['oni', true, 61],
      ['onibi', true, 40],
    ]);

    // 開発用の表示（?dev=1）で、正解時の塗り進み具合の中央値を見られる
    await openScroll(page, '/hyakki-yoi?dev=1');
    await expect(page.getByText('正解時の塗り進み具合の中央値: 51%（正解 2 回）')).toBeVisible();
  });
});

test.describe('百鬼うつし・宵 もう一度写す', () => {
  test.use({ viewport: PHONE_VIEWPORT });

  test('途中で開き直しても、写した絵と朱印が残り、続きから写し直して、良いほうの朱印になる', async ({ page }) => {
    await openWithProgress(page, buildSolvedProgress(SOLVE_ORDER.slice(1)));
    await page.getByRole('button', { name: '一 青鬼（朱印：墨）' }).click();
    await page.getByRole('button', { name: 'もう一度写す' }).click();
    await expect(page.locator('button[data-row][data-mark="blank"]')).toHaveCount(100);
    await expect(cellAt(page, 10, 10)).toBeInViewport({ ratio: 1 });
    await fillSolution(page, 0, 0.3);

    await page.reload();

    await expect(page.getByRole('button', { name: '二 控え「火をまとうもの」を写す' })).toBeEnabled();
    await page.getByRole('button', { name: '一 青鬼（朱印：墨）' }).click();
    await expect(page.getByRole('status')).toHaveText('完成 ― 青鬼朱印：墨');
    await page.getByRole('button', { name: '写し直しを続ける' }).click();
    await guess(page, '青鬼');
    await fillSolution(page, 0);
    await expect(page.getByRole('status')).toHaveText('完成 ― 青鬼朱印：金朱');
  });

  test('12体を写して結末も見たあとの写し直しでは、途中で戻っても、開き直しても、結末は出ない', async ({ page }) => {
    const saved = JSON.parse(buildSolvedProgress([]));
    saved.progress.endingSeen = true;
    await openWithProgress(page, JSON.stringify(saved));
    await page.getByRole('button', { name: '一 青鬼（朱印：墨）' }).click();
    await page.getByRole('button', { name: 'もう一度写す' }).click();
    await cellAt(page, 1, 3).click();
    await page.getByRole('button', { name: '絵巻へ戻る' }).click();
    await expect(page.getByRole('list', { name: '絵巻' })).toBeVisible();

    await page.reload();

    await expect(page.getByRole('list', { name: '絵巻' })).toBeVisible();
    await expect(page.getByRole('button', { name: /（朱印：墨）$/ })).toHaveCount(12);
  });
});

test.describe('百鬼うつし・宵 なぞり入力と元に戻す', () => {
  test('マウスでなぞると行にまとめて塗り、元に戻す／やり直しは一筆ごとに効く', async ({ page }) => {
    await openGame(page);
    const from = await centerOf(cellAt(page, 4, 2));
    const next = await centerOf(cellAt(page, 4, 3));
    const offRow = await centerOf(cellAt(page, 5, 6));

    // 横へ動き出したあとは、下の行へずれても同じ行に塗る
    await page.mouse.move(from.x, from.y);
    await page.mouse.down();
    await page.mouse.move(next.x, next.y);
    await page.mouse.move(offRow.x, offRow.y, { steps: 4 });
    await page.mouse.up();

    const row = [[4, 2], [4, 3], [4, 4], [4, 5], [4, 6], [4, 7], [5, 6]] as const;
    expect(await marksOf(page, row)).toEqual(['filled', 'filled', 'filled', 'filled', 'filled', 'blank', 'blank']);

    // 元に戻すと一筆がまとめて消え、やり直すと戻る
    await page.getByRole('button', { name: '元に戻す' }).click();
    expect(await marksOf(page, row)).toEqual(Array(7).fill('blank'));
    await page.getByRole('button', { name: 'やり直し' }).click();
    expect(await marksOf(page, row)).toEqual(['filled', 'filled', 'filled', 'filled', 'filled', 'blank', 'blank']);

    // 塗ったマスから始めてなぞると、まとめて消す
    const until = await centerOf(cellAt(page, 4, 4));
    await page.mouse.move(from.x, from.y);
    await page.mouse.down();
    await page.mouse.move(until.x, until.y, { steps: 4 });
    await page.mouse.up();
    expect(await marksOf(page, row)).toEqual(['blank', 'blank', 'blank', 'filled', 'filled', 'blank', 'blank']);
  });
});

test.describe('百鬼うつし・宵 スマホ幅のなぞり入力', () => {
  test.use({ viewport: PHONE_VIEWPORT, hasTouch: true });

  test('指でなぞると列にまとめて塗れ、なぞっている間に画面がスクロールしない', async ({ page }) => {
    await openGame(page);
    const from = await centerOf(cellAt(page, 2, 3));
    const to = await centerOf(cellAt(page, 6, 3));
    const scrollBefore = await page.evaluate(() => window.scrollY);

    // Playwright の touchscreen はタップだけなので、本物のタッチ操作を CDP で送る
    const client = await page.context().newCDPSession(page);
    const touch = (type: 'touchStart' | 'touchMove' | 'touchEnd', points: ReadonlyArray<{ x: number; y: number }>) =>
      client.send('Input.dispatchTouchEvent', { type, touchPoints: [...points] });
    await touch('touchStart', [from]);
    for (const step of [1, 2, 3, 4]) {
      await touch('touchMove', [{ x: from.x, y: from.y + ((to.y - from.y) * step) / 4 }]);
    }
    await touch('touchEnd', []);

    expect(await marksOf(page, [[2, 3], [3, 3], [4, 3], [5, 3], [6, 3], [7, 3]])).toEqual([
      'filled',
      'filled',
      'filled',
      'filled',
      'filled',
      'blank',
    ]);
    expect(await page.evaluate(() => window.scrollY)).toBe(scrollBefore);
  });
});

test.describe('百鬼うつし・宵 スマホ幅の盤面', () => {
  test.use({ viewport: PHONE_VIEWPORT, hasTouch: true });

  test('絵巻は画面の幅に収まり、中だけが横に送れる', async ({ page }) => {
    await openScroll(page);

    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflow).toBeLessThanOrEqual(0);

    // 12枠は画面より広いので、絵巻の中を横に送る。始まりは右端（1枠目が見えている）
    const scroll = page.getByRole('list', { name: '絵巻' });
    expect(await scroll.evaluate((el) => el.scrollWidth > el.clientWidth)).toBe(true);
    await expect(page.getByRole('button', { name: /^一 / })).toBeInViewport();
  });

  test('マスは 24px 以上で、角をタップしても塗れる。横にはみ出さず、地は漆黒', async ({ page }) => {
    await openGame(page);

    // どのマスも 24px 以上
    const sizes = await page
      .locator('button[data-row]')
      .evaluateAll((cells) => cells.map((cell) => Math.min(cell.clientWidth, cell.clientHeight)));
    expect(Math.min(...sizes)).toBeGreaterThanOrEqual(MIN_HIT_SIZE_PX);

    // マスの角（罫線の上）をタップしても塗れる
    await cellAt(page, 10, 10).tap({ position: { x: 0.5, y: 0.5 } });
    await expect(cellAt(page, 10, 10)).toHaveAttribute('data-mark', 'filled');

    // 盤面が画面の幅に収まる
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflow).toBeLessThanOrEqual(0);

    const ground = await page.locator('#main-content > *').first().evaluate((el) => getComputedStyle(el).backgroundColor);
    expect(ground).toBe(SHIKKOKU_RGB);
  });
});

test.describe('百鬼うつし・宵 キーボードと補助の表示', () => {
  test('矢印キーとスペースで塗れ、選択中の行・列を強調し、済んだ数字を消し込む', async ({ page }) => {
    await openGame(page);

    // 1行1列から、右へ2つ動いてスペースで塗る（鬼の1行目は、3列目の1マスだけ）
    await cellAt(page, 1, 1).focus();
    await page.keyboard.press('ArrowRight');
    await page.keyboard.press('ArrowRight');
    await expect(cellAt(page, 1, 3)).toBeFocused();
    await page.keyboard.press('Space');
    await expect(cellAt(page, 1, 3)).toHaveAttribute('data-mark', 'filled');

    // 下へ動くと、その行と列（10 + 10 - 1 マス）が強調される
    await page.keyboard.press('ArrowDown');
    await expect(cellAt(page, 2, 3)).toHaveAttribute('data-cursor', 'true');
    await expect(page.locator('button[data-lit="true"]')).toHaveCount(19);
    await expect(page.getByRole('rowheader', { name: '2行目の数字 2 1' })).toHaveAttribute('data-selected', 'true');

    // 盤面の端では止まる
    await cellAt(page, 1, 1).focus();
    await page.keyboard.press('ArrowUp');
    await page.keyboard.press('ArrowLeft');
    await expect(cellAt(page, 1, 1)).toBeFocused();

    // 塗り終えた1行目の数字に、取り消し線が付く
    await expect(page.getByRole('rowheader', { name: '1行目の数字 1' }).locator('s')).toHaveText('1');
  });

  test('完成した行の残りのマスに×が付き、元に戻すと一緒に戻る。設定で切れて、開き直しても残る', async ({ page }) => {
    await openGame(page);
    const setting = page.getByRole('checkbox', { name: '完成した行・列に×を付ける' });
    await expect(setting).toBeChecked();

    // 鬼の1行目は3列目の1マスだけ。塗ると、残りの9マスに×が付く
    await cellAt(page, 1, 3).click();
    await expect(page.locator('button[data-row="1"][data-mark="crossed"]')).toHaveCount(9);

    // 自動の×は、塗った一手と一緒に戻る
    await page.getByRole('button', { name: '元に戻す' }).click();
    await expect(page.locator('button[data-row="1"][data-mark="blank"]')).toHaveCount(10);

    // 設定を切ると付かない
    await setting.uncheck();
    await cellAt(page, 1, 3).click();
    await expect(page.locator('button[data-row="1"][data-mark="crossed"]')).toHaveCount(0);

    // 設定は開き直しても残る
    await page.reload();
    await page.getByRole('button', { name: FIRST_FRAME }).click();
    await expect(setting).not.toBeChecked();
  });
});

/** 15×15 の問題（ろくろ首）を開く。解く順番でろくろ首より前の問題を、解いた状態にして始める */
const openWide = async (page: Page) => {
  await openWithProgress(page, buildSolvedProgress(SOLVE_ORDER.slice(SOLVE_ORDER.indexOf('rokurokubi'))));
  await page.getByRole('button', { name: '七 控え「高みからのぞく顔」を写す' }).click();
  await expect(page.locator('button[data-row]')).toHaveCount(225);
  await expect(page.getByRole('note', { name: '控え「高みからのぞく顔」' })).toBeVisible();
};

test.describe('百鬼うつし・宵 15×15 の盤面（スマホ幅）', () => {
  test.use({ viewport: PHONE_VIEWPORT, hasTouch: true });

  /** 行の数字がすべて、隠れずに画面に出ているか（数字の1つずつを、その場所で一番上にあるかまで見る） */
  const listHiddenRowNumbers = (page: Page) =>
    page.evaluate(() =>
      [...document.querySelectorAll('#main-content th[scope="row"]')].flatMap((header, index) =>
        [...header.querySelectorAll('span > *')].flatMap((number) => {
          const { left, right, top, bottom } = number.getBoundingClientRect();
          const scroller = document.querySelector('#main-content table')?.parentElement?.getBoundingClientRect();
          const inside = left >= (scroller?.left ?? 0) && right <= window.innerWidth;
          const onTop = header.contains(document.elementFromPoint((left + right) / 2, (top + bottom) / 2));
          const readable = Number.parseFloat(getComputedStyle(number).fontSize) >= 12;
          return inside && onTop && readable ? [] : [`${index + 1}行目の ${number.textContent}`];
        }),
      ),
    );

  const measureOverflow = (page: Page) =>
    page.evaluate(() => {
      const scroller = document.querySelector('#main-content table')?.parentElement;
      return {
        page: document.documentElement.scrollWidth - window.innerWidth,
        board: (scroller?.scrollWidth ?? 0) - (scroller?.clientWidth ?? 0),
      };
    });

  /** 15×15 の1問を、ほかの問題をすべて写し終えた状態で開く */
  const openWideOf = async (page: Page, id: string) => {
    await openWithProgress(page, buildSolvedProgress([id]));
    const yokai = PUZZLES.findIndex((puzzle) => puzzle.id === id);
    await page.locator('ol[aria-label="絵巻"] > li').nth(yokai).getByRole('button').click();
    await expect(page.locator('button[data-row]')).toHaveCount(225);
  };

  for (const id of ['rokurokubi', 'tengu', 'okuriokami', 'katawaguruma', 'nue']) {
    test(`何も押さずに、15行の数字と15列のマスが1画面で見える（${id}）。拡大して横に送っても、行の数字は左に残る`, async ({ page }) => {
      await openWideOf(page, id);
      const headers = page.getByRole('rowheader');
      await expect(headers).toHaveCount(15);
      await expect(headers.last()).toBeInViewport({ ratio: 1 });
      await expect(cellAt(page, 15, 15)).toBeInViewport({ ratio: 1 });
      expect(await listHiddenRowNumbers(page)).toEqual([]);
      expect(await measureOverflow(page)).toEqual({ page: 0, board: 0 });
      expect(await cellAt(page, 1, 1).evaluate((cell) => cell.offsetWidth)).toBe(PHONE_WIDE_CELL_PX);

      await page.getByRole('button', { name: '拡大' }).tap();
      await page.getByRole('table').locator('..').evaluate((el) => el.scrollTo({ left: el.scrollWidth }));

      // 送り切った端には、1px に満たない端数が残る
      await expect(cellAt(page, 1, 15)).toBeInViewport({ ratio: 0.95 });
      await page.getByRole('rowheader').last().scrollIntoViewIfNeeded();
      expect(await listHiddenRowNumbers(page)).toEqual([]);
    });
  }

  for (const { width, height, board } of [
    { width: 375, height: 667, board: 0 },
    { width: 360, height: 740, board: 14 },
  ]) {
    test(`幅 ${width}px でも、行の数字はすべて読め、ページは横にはみ出さず、知らせの文が出ても盤は動かない`, async ({ page }) => {
      await page.setViewportSize({ width, height });
      await openWideOf(page, 'tengu');
      await page.getByRole('table').scrollIntoViewIfNeeded();
      await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
      expect(await listHiddenRowNumbers(page)).toEqual([]);
      const overflow = await measureOverflow(page);
      expect(overflow.page).toBe(0);
      expect(overflow.board).toBeLessThanOrEqual(board);

      // 25% 塗って、いちばん混み合う並び（開いた知らせ・調べた結果・拡大）にする
      await fillSolution(page, PUZZLES.findIndex((puzzle) => puzzle.id === 'tengu'), 0.3);
      const readTop = () => cellAt(page, 1, 1).evaluate((cell) => cell.getBoundingClientRect().top + window.scrollY);
      const before = await readTop();
      await page.getByRole('button', { name: '矛盾を見る' }).click();
      await expect(page.getByText('矛盾はまだ見えません。正しいとは限りません。')).toBeVisible();
      expect(await readTop()).toBe(before);
    });
  }

  test('拡大ボタンで盤面を 28〜32px に広げ、盤面の中を横に送れる', async ({ page }) => {
    await openWide(page);
    const zoom = page.getByRole('button', { name: '拡大' });

    await zoom.tap();

    await expect(zoom).toHaveAttribute('aria-pressed', 'true');
    const size = await cellAt(page, 1, 1).evaluate((cell) => cell.offsetWidth);
    expect(size).toBeGreaterThanOrEqual(28);
    expect(size).toBeLessThanOrEqual(32);

    // 画面ははみ出さず、盤面の入れ物の中だけが横に送れる
    const overflow = await measureOverflow(page);
    expect(overflow.page).toBe(0);
    expect(overflow.board).toBeGreaterThan(0);

    // 右端のマスも、送れば塗れる
    await cellAt(page, 2, 14).scrollIntoViewIfNeeded();
    await cellAt(page, 2, 14).tap();
    await expect(cellAt(page, 2, 14)).toHaveAttribute('data-mark', 'filled');

    // もう一度押すと戻る
    await zoom.scrollIntoViewIfNeeded();
    await zoom.tap();
    expect(await cellAt(page, 1, 1).evaluate((cell) => cell.offsetWidth)).toBe(PHONE_WIDE_CELL_PX);
  });

  /** 本物のタッチ操作（CDP）で、点を順にたどってなぞる */
  const swipe = async (page: Page, points: ReadonlyArray<{ readonly x: number; readonly y: number }>) => {
    const client = await page.context().newCDPSession(page);
    const [first, ...rest] = points;
    if (first === undefined) return;
    await client.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [first] });
    for (const point of rest) await client.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [point] });
    await client.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await client.detach();
  };

  const listFilled = (page: Page) =>
    page.locator('button[data-mark="filled"]').evaluateAll((cells) => cells.map((cell) => `${cell.getAttribute('data-row')}-${cell.getAttribute('data-col')}`));

  // 指は、まっすぐには動かない。マスの端から始め、横に7マス動くあいだに、縦へ1マス近くまでぶれる
  for (const { name, startY, drift } of [
    { name: 'まんなかから、まっすぐ', startY: 11, drift: 0 },
    { name: '上の端から、上へぶれる', startY: 2, drift: -14 },
    { name: '下の端から、下へぶれる', startY: 20, drift: 14 },
  ]) {
    test(`指で横・縦になぞると、その行・列だけに塗れる（${name}）`, async ({ page }) => {
      await openWideOf(page, 'nue');
      const box = await cellAt(page, 8, 4).boundingBox();
      if (box === null) throw new Error('マスが画面に無い');
      const steps = Array.from({ length: 23 }, (_, step) => step / 22);
      const along = 7 * PHONE_WIDE_CELL_PX;

      await swipe(page, steps.map((rate) => ({ x: box.x + 11 + along * rate, y: box.y + startY + drift * rate })));
      expect(await listFilled(page)).toEqual([4, 5, 6, 7, 8, 9, 10, 11].map((col) => `8-${col}`));

      await page.getByRole('button', { name: '元に戻す' }).click();
      expect(await listFilled(page)).toEqual([]);
      await swipe(page, steps.map((rate) => ({ x: box.x + startY + drift * rate, y: box.y + 11 + along * rate })));
      expect(await listFilled(page)).toEqual([8, 9, 10, 11, 12, 13, 14, 15].map((row) => `${row}-4`));
    });
  }

  for (const id of ['tengu', 'nue']) {
    test(`「！」が付いても、行の数字に重ならない（${id}）`, async ({ page }) => {
      await openWideOf(page, id);
      // どの行にも矛盾を作る。1行ずつ、数字の合計と合わない塗り方にする
      for (let row = 1; row <= 15; row += 1) {
        const { y } = await centerOf(cellAt(page, row, 1));
        const { x } = await centerOf(cellAt(page, row, 1));
        await swipe(page, [{ x, y }, { x: x + 100, y }, { x: x + 14 * PHONE_WIDE_CELL_PX, y }]);
      }
      await page.getByRole('button', { name: '矛盾を見る' }).click();
      const signs = page.locator('#main-content th[scope="row"] strong[data-shown="true"]');
      await expect(signs).toHaveCount(15);

      const overlaps = await signs.evaluateAll((all) =>
        all.filter((sign) => {
          const first = sign.nextElementSibling?.firstElementChild;
          return first !== null && first !== undefined && first.getBoundingClientRect().left < sign.getBoundingClientRect().right;
        }).length,
      );
      expect(overlaps).toBe(0);
    });
  }

  test('行の数字の上をタップしても、隣の1列目は塗られない', async ({ page }) => {
    await openWideOf(page, 'tengu');
    const box = await cellAt(page, 8, 1).boundingBox();
    if (box === null) throw new Error('マスが画面に無い');

    for (const offset of [12, 6, 3]) await swipe(page, [{ x: box.x - offset, y: box.y + 11 }]);
    expect(await listFilled(page)).toEqual([]);

    await swipe(page, [{ x: box.x + 2, y: box.y + 11 }]);
    expect(await listFilled(page)).toEqual(['8-1']);
  });

  test('どのマスも、まんなかをタップすると、そのマスだけに入る', async ({ page }) => {
    await openWideOf(page, 'nue');
    const targets = [1, 5, 8, 11, 15].flatMap((row) => [1, 5, 8, 11, 15].map((col) => [row, col] as const));

    for (const [row, col] of targets) {
      const { x, y } = await centerOf(cellAt(page, row, col));
      await page.touchscreen.tap(x, y);
    }

    expect(await listFilled(page)).toEqual(targets.map(([row, col]) => `${row}-${col}`));
  });
});

test.describe('百鬼うつし・宵 控えの続きと、そろった行・列の墨', () => {
  const READ_NOTE = '控え「先を行くもの」';

  test('半分を超えてからそろうたびに1字ずつ現れ、盤は動かず、開き直しても残る。最後の1字は写し終えて読める', async ({ page }) => {
    await openGame(page);
    const note = page.getByRole('note');
    const before = await cellAt(page, 1, 1).boundingBox();
    await fillSolution(page, 0, 0.5);
    await expect(note).toHaveAccessibleName(`${READ_NOTE}（続きは虫に喰われている）`);

    await fillSolution(page, 0, 0.62);
    await expect(page.getByText('控えの続きが、読めはじめた。')).toBeVisible();
    await expect(note).toHaveAccessibleName(`${READ_NOTE}「○に○○○」（○は虫に喰われている）`);
    expect(await cellAt(page, 1, 1).boundingBox()).toEqual(before);

    await page.reload();
    await page.getByRole('button', { name: FIRST_FRAME }).click();
    await expect(note).toHaveAccessibleName(`${READ_NOTE}「○に○○○」（○は虫に喰われている）`);

    const cells = listSolutionCells(0);
    await fillSolution(page, 0, (cells.length - 1) / cells.length);
    await expect(note).toHaveAccessibleName(`${READ_NOTE}「先に立つ○」（○は虫に喰われている）`);
    await fillSolution(page, 0);
    await expect(note).toHaveAccessibleName(`${READ_NOTE}「先に立つ青」`);
  });

  /** 青鬼の1行目（1マスだけ）をそろえる */
  const completeFirstRow = async (page: Page) => {
    const [row, col] = listSolutionCells(0)[0] ?? [1, 1];
    await cellAt(page, row, col).click();
  };

  test('行がそろうと、その行に墨が1本走って消え、盤の入れ物に余計な送りを作らない', async ({ page }) => {
    await openGame(page);
    await completeFirstRow(page);

    const ink = page.locator('[data-ink-line="row"]');
    await expect(ink).toHaveCount(1);
    await expect.poll(() => ink.evaluate((line) => getComputedStyle(line).opacity)).toBe('0');
    expect(await ink.evaluate((line) => getComputedStyle(line).pointerEvents)).toBe('none');
    const scroller = page.getByRole('table').locator('..');
    expect(await scroller.evaluate((el) => [el.scrollHeight - el.clientHeight, el.scrollWidth - el.clientWidth])).toEqual([0, 0]);
  });

  test('動きを減らす設定では、墨を出さず、控えの字も動かさない', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await openGame(page);
    await completeFirstRow(page);
    await expect(page.locator('[data-ink-line="row"]')).toBeHidden();

    await fillSolution(page, 0, 0.62);
    const animation = await page.locator('[data-fresh="true"]').evaluate((slot) => getComputedStyle(slot).animationName);
    expect(animation).toBe('none');
  });
});

test.describe('百鬼うつし・宵 写し終えた瞬間（スマホ幅）', () => {
  test.use({ viewport: PHONE_VIEWPORT, hasTouch: true });

  /** 天狗（15×15）を、最後の1マスだけ残して開く。残したマスを返す */
  const openTenguBeforeLastCell = async (page: Page): Promise<Locator> => {
    const cells = listSolutionCells(PUZZLES.findIndex((puzzle) => puzzle.id === 'tengu'));
    const [lastRow, lastCol] = cells.at(-1) ?? [1, 1];
    const saved = JSON.parse(buildSolvedProgress(['tengu', 'nue']));
    const solution = PUZZLES.find((puzzle) => puzzle.id === 'tengu')?.solution ?? [];
    const board = solution.map((row, r) =>
      row.map((filled, c) => (!filled ? 'x' : r + 1 === lastRow && c + 1 === lastCol ? '.' : '#')).join(''),
    );
    saved.progress.puzzles.tengu = { board, missCount: 0, edition: 2 };
    await openWithProgress(page, JSON.stringify(saved));
    await page.getByRole('button', { name: '十一 控え「夜空をわたるもの」を写す' }).click();
    return cellAt(page, lastRow, lastCol);
  };

  test('15×15 を写し終えると、送らなくても、×の無い絵の全体・名前・朱印が見える', async ({ page }) => {
    const last = await openTenguBeforeLastCell(page);

    await last.tap();

    const picture = page.getByRole('group', { name: '天狗の絵' });
    await expect(picture).toBeInViewport({ ratio: 1 });
    await expect(page.getByText('完成 ― 天狗')).toBeInViewport({ ratio: 1 });
    await expect(page.getByText('朱印：墨')).toBeInViewport({ ratio: 1 });
    await expect(page.locator('#main-content').getByText('×', { exact: true })).toHaveCount(0);
  });

  test('最後のタップに続けて同じ場所を何度叩いても、別のボタンを押さない。落ち着けば「次の問題へ」が押せる', async ({ page }) => {
    const last = await openTenguBeforeLastCell(page);
    const next = page.getByRole('button', { name: '次の問題へ' });
    const point = await centerOf(last);
    await page.touchscreen.tap(point.x, point.y);
    await expect(next).toBeAttached();

    // 覆いが出ているあいだに、最後のマスがあった所と、「次の問題へ」の所を叩く
    const covered = await next.evaluate((button) => {
      const { x, y, width, height } = button.getBoundingClientRect();
      const top = document.elementFromPoint(x + width / 2, Math.min(y + height / 2, window.innerHeight - 1));
      return top?.getAttribute('data-testid');
    });
    expect(covered).toBe('finish-shield');
    await page.touchscreen.tap(point.x, point.y);
    await expect(page.getByText('完成 ― 天狗')).toBeVisible();

    await next.click();
    await expect(page.getByRole('note', { name: '控え「姿より先に知れるもの」' })).toBeVisible();
  });

  test('動きを減らす設定では、絵をすぐに見せる', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    const last = await openTenguBeforeLastCell(page);

    await last.tap();

    const picture = page.getByRole('group', { name: '天狗の絵' });
    await expect(picture.locator('img')).toHaveAttribute('data-loaded', 'true');
    const animations = await picture.evaluate((el) =>
      [el, el.querySelector('img'), ...document.querySelectorAll('[data-unfolding]')].map((part) =>
        part === null ? '' : getComputedStyle(part).animationName,
      ),
    );
    expect(animations).toEqual(Array(5).fill('none'));
  });

  test('途中まで写した絵巻を開き直すと、続きの枠が見える位置から始まる', async ({ page }) => {
    await openWithProgress(page, buildSolvedProgress(['nue']));

    await expect(page.getByRole('button', { name: '十二 控え「姿より先に知れるもの」を写す' })).toBeInViewport({ ratio: 1 });
  });

  test('青鬼の盤の数字の読み方は、1行に収まる', async ({ page }) => {
    await openGame(page);

    const guide = page.getByText('数字は、続けて塗るマスの数。', { exact: false });
    await expect(guide).toBeInViewport({ ratio: 1 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
  });
});

test.describe('百鬼うつし・宵 数字が 0 の列', () => {
  test('琵琶を1マス塗ると、0 の列に×が付く', async ({ page }) => {
    await openWithProgress(page, buildSolvedProgress(SOLVE_ORDER.slice(SOLVE_ORDER.indexOf('biwa'))));
    await page.getByRole('button', { name: '四 控え「人の手を離れた道具」を写す' }).click();
    const [row, col] = listSolutionCells(PUZZLES.findIndex((puzzle) => puzzle.id === 'biwa'))[0] ?? [1, 1];
    const zeroColumn = page.getByRole('columnheader', { name: '1列目の数字 0' });
    await expect(zeroColumn.locator('s')).toHaveText('0');

    await cellAt(page, row, col).click();

    await expect(page.locator('button[data-col="1"][data-mark="crossed"]')).toHaveCount(10);
  });
});

test.describe('百鬼うつし・宵 15×15 の盤面（パソコン幅）', () => {
  test('行の数字を左に並べ、拡大ボタンは出さない', async ({ page }) => {
    await openWide(page);

    const thirdRow = page.getByRole('rowheader', { name: '3行目の数字 2 3', exact: true });
    await expect(thirdRow.getByText('2', { exact: true })).toBeVisible();
    await expect(page.getByRole('button', { name: '拡大' })).toBeHidden();
    expect(await cellAt(page, 1, 1).evaluate((cell) => cell.offsetWidth)).toBe(28);
  });

  test('開発用の試し盤（?dev=1&sample=15）は、もう開かない', async ({ page }) => {
    await openScroll(page, '/hyakki-yoi?dev=1&sample=15');

    await expect(page.getByRole('list', { name: '絵巻' })).toBeVisible();
    await expect(page.locator('button[data-row]')).toHaveCount(0);
  });
});

/** 解いた状態の保存を作る。except に挙げた問題だけ、まだ解いていないことにする */
const buildSolvedProgress = (except: ReadonlyArray<string>): string =>
  JSON.stringify({
    progress: {
      introSeen: true,
      autoCross: true,
      solveOrder: SOLVE_ORDER_EDITION,
      puzzles: Object.fromEntries(
        PUZZLES.filter((puzzle) => !except.includes(puzzle.id)).map((puzzle) => [
          puzzle.id,
          { board: puzzle.solution.map((cells) => cells.map((filled) => (filled ? '#' : '.')).join('')), missCount: 0 },
        ]),
      ),
    },
  });

/** 保存を仕込んでから開く。注意書きが出ていれば閉じる */
const openWithProgress = async (page: Page, saved: string) => {
  await page.goto('/hyakki-yoi');
  await page.evaluate((value) => localStorage.setItem('hyakki-yoi:v1', value), saved);
  await page.reload();
  const notice = page.getByRole('dialog', { name: 'ゲーム注意事項' });
  const title = page.getByRole('heading', { level: 1 });
  await expect(notice.or(title).first()).toBeVisible();
  if (await notice.isVisible()) await notice.getByRole('button', { name: 'OK' }).click();
};

const ENDING_HEAD = '十二がそろった。巻末の余白だけが白い。';

test.describe('百鬼うつし・宵 結末と赤い円', () => {
  test('最後の鵺を写し終えた直後に結末へ進めて、絵巻の左端に赤い円が残る。読み返せて、開き直しても残る', async ({ page }) => {
    // 解く順番で最後の鵺のほかの11体を解いた状態から始める
    expect(SOLVE_ORDER.at(-1)).toBe('nue');
    await openWithProgress(page, buildSolvedProgress(['nue']));
    const sun = page.getByRole('button', { name: '巻末の赤い円（結末を読む）' });
    await expect(page.getByRole('list', { name: '絵巻' })).toBeVisible();
    await expect(sun).toHaveCount(0);

    // 鵺を写し終えると「巻末へ」が出る（「次の問題へ」は出ない）
    await page.getByRole('button', { name: '十二 控え「姿より先に知れるもの」を写す' }).click();
    await expect(page.getByRole('button', { name: '巻末へ' })).toHaveCount(0);
    await fillSolution(page, PUZZLES.findIndex((puzzle) => puzzle.id === 'nue'));
    await page.getByRole('button', { name: '巻末へ' }).click();

    // 結末は縦書きの1画面。朱の円は絵の中にある
    const ending = page.getByText(ENDING_HEAD, { exact: false });
    await expect(ending).toBeVisible();
    expect(await ending.evaluate((el) => getComputedStyle(el).writingMode)).toBe('vertical-rl');
    await expect(page.getByRole('img', { name: ENDING_SCENES[0]?.alt ?? '' })).toBeVisible();

    // 3場面を送り、最後に控えをひとつ選んで閉じる
    await page.getByRole('button', { name: 'つづき' }).click();
    await expect(page.getByText(ENDING_SCENES[1]?.text ?? '')).toBeVisible();
    await page.getByRole('button', { name: 'つづき' }).click();
    await page.getByRole('button', { name: 'まだ、見られている' }).click();
    await expect(page.getByText('いつか、この字を読む者がいる。', { exact: false })).toBeVisible();

    // 閉じると絵巻。赤い円は、十二枠目より左（巻末）にあって、見えている。控えは、そのさらに左に残る
    await page.getByRole('button', { name: '絵巻へ戻る' }).click();
    await expect(sun).toBeInViewport();
    const sunBox = await sun.boundingBox();
    const lastFrame = await page.getByRole('button', { name: /^十二 / }).boundingBox();
    expect(sunBox?.x ?? 0).toBeLessThan(lastFrame?.x ?? 0);

    const ownNote = page.getByRole('list', { name: '絵巻' }).getByText('まだ、見られている');
    expect((await ownNote.boundingBox())?.x ?? 0).toBeLessThan(sunBox?.x ?? 0);

    // 開き直すと絵巻から始まり（結末は出ない）、赤い円から読み返せる
    await page.reload();
    await expect(page.getByRole('list', { name: '絵巻' })).toBeVisible();
    await expect(ending).toHaveCount(0);
    await expect(ownNote).toBeVisible();
    await sun.click();
    await expect(ending).toBeVisible();
  });

  test('前の順番で進めた保存から続けても、写した絵と途中の盤面に入れて、鬼から写せる', async ({ page }) => {
    // 前の解く順番（ろくろ首が先頭）で、ろくろ首を写し終え、片輪車の2行目だけ塗った保存
    const toBoard = (id: string) =>
      (PUZZLES.find((puzzle) => puzzle.id === id)?.solution ?? []).map((cells) => cells.map((filled) => (filled ? '#' : '.')).join(''));
    const katawaguruma = toBoard('katawaguruma').map((row, index) => (index === 1 ? row : '.'.repeat(row.length)));
    await openWithProgress(
      page,
      JSON.stringify({
        progress: {
          introSeen: true,
          autoCross: true,
          puzzles: {
            rokurokubi: { board: toBoard('rokurokubi'), missCount: 0 },
            katawaguruma: { board: katawaguruma, missCount: 0 },
          },
        },
      }),
    );

    // 写せる枠は、解く順番の先頭の鬼と、手を付けていた片輪車と、ろくろ首の次の送り狼
    await expect(openFrames(page)).toHaveCount(3);
    await expect(page.getByRole('button', { name: FIRST_FRAME })).toBeVisible();

    // 写し終えたろくろ首の絵に入れる
    await page.getByRole('button', { name: /^七 ろくろ首/ }).click();
    await expect(page.getByRole('status')).toContainText('完成 ― ろくろ首');
    await page.getByRole('button', { name: '絵巻へ戻る' }).click();

    // 途中の片輪車は、盤面が残っている
    await page.getByRole('button', { name: '五 控え「夜道に長く引くもの」を写す' }).click();
    await expect(page.locator('button[data-mark="filled"]')).toHaveCount(katawaguruma.join('').split('#').length - 1);
  });

  test('順番を変える前に7体まで進めた保存では、開いていた片輪車も、新しい次のろくろ首も写せる', async ({ page }) => {
    await openWithProgress(page, JSON.stringify({ progress: JSON.parse(FORMER_AT_7) }));

    await expect(openFrames(page)).toHaveCount(2);
    await expect(page.getByRole('button', { name: '五 控え「夜道に長く引くもの」を写す' })).toBeVisible();
    await expect(page.getByRole('button', { name: '七 控え「高みからのぞく顔」を写す' })).toBeVisible();
    // 続きの場所は、新しい順番で次の、ろくろ首
    await expect(page.getByRole('button', { name: '七 控え「高みからのぞく顔」を写す' })).toBeInViewport({ ratio: 1 });
  });

  test('12体がそろって結末を見ていなければ、開いたときに結末から始まる。読まずに飛ばせる', async ({ page }) => {
    await openWithProgress(page, buildSolvedProgress([]));

    await expect(page.getByText(ENDING_HEAD, { exact: false })).toBeVisible();
    await page.getByRole('button', { name: 'とばす' }).click();
    await expect(page.getByRole('list', { name: '絵巻' })).toBeVisible();
  });

  test('動きを減らす設定では、赤い円を昇らせない', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await openWithProgress(page, buildSolvedProgress([]));

    await page.getByRole('button', { name: 'とばす' }).click();
    const scrollSun = page.getByRole('button', { name: '巻末の赤い円（結末を読む）' }).locator('[data-sun]');
    expect(await scrollSun.evaluate((el) => getComputedStyle(el).animationName)).toBe('none');
  });
});

test.describe('百鬼うつし・宵 結末（スマホ幅）', () => {
  test.use({ viewport: PHONE_VIEWPORT, hasTouch: true });

  test('結末は画面の幅に収まり、絵巻の 15×15 の絵も枠に収まる', async ({ page }) => {
    await openWithProgress(page, buildSolvedProgress([]));

    await expect(page.getByText(ENDING_HEAD, { exact: false })).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
    await expect(page.getByRole('button', { name: 'とばす' })).toBeInViewport();

    // 絵巻の 15×15 の絵（鵺）が、枠の幅からはみ出さない
    await page.getByRole('button', { name: 'とばす' }).tap();
    const frame = page.getByRole('button', { name: '十二 鵺（朱印：墨）' });
    const fits = await frame.evaluate((el) => {
      const picture = el.querySelector('[data-ink]')?.parentElement;
      return picture !== null && picture !== undefined && picture.getBoundingClientRect().width <= el.clientWidth;
    });
    expect(fits).toBe(true);
  });
});

test.describe('百鬼うつし・宵 護符の紋（日替わり）', () => {
  const INTRO_SEEN = JSON.stringify({ progress: { introSeen: true, autoCross: true, puzzles: {} } });
  const talismanButton = (page: Page) => page.getByRole('button', { name: /^今日の護符の紋/ });

  /** 端末の日付を固定して開き、護符の紋を開く */
  const openTalisman = async (page: Page, date: string) => {
    await page.clock.setFixedTime(new Date(`${date}T12:00:00`));
    await openWithProgress(page, INTRO_SEEN);
    await talismanButton(page).click();
    await expect(page.getByRole('heading', { level: 2, name: '今日の護符の紋' })).toBeVisible();
  };

  /** その日の紋の答えのとおりに塗る */
  const fillTalisman = async (page: Page, date: string) => {
    const { solution } = createTalismanPuzzle(date);
    for (const [row, cells] of solution.entries()) {
      for (const [col, filled] of cells.entries()) {
        const cell = cellAt(page, row + 1, col + 1);
        if (filled && (await cell.getAttribute('data-mark')) !== 'filled') await cell.click();
      }
    }
  };

  test('その日の紋を写せる。途中の盤面は残り、写し終えると絵巻のボタンに「写した」と出る', async ({ page }) => {
    await openTalisman(page, '2026-12-25');

    // 10×10 の盤面。見立てと謎かけは出ない
    await expect(page.locator('button[data-row]')).toHaveCount(100);
    await expect(page.getByRole('group', { name: '見立て' })).toHaveCount(0);

    // 1マス塗って開き直すと、続きから始まる
    const first = createTalismanPuzzle('2026-12-25').solution.flatMap((cells, row) =>
      cells.flatMap((filled, col) => (filled ? [[row + 1, col + 1] as const] : [])),
    )[0] ?? [1, 1];
    await cellAt(page, first[0], first[1]).click();
    await page.reload();
    await talismanButton(page).click();
    await expect(cellAt(page, first[0], first[1])).toHaveAttribute('data-mark', 'filled');

    // 写し終えると一言が出る
    await fillTalisman(page, '2026-12-25');
    await expect(page.getByRole('status')).toHaveText('今日の紋を写した。次の紋は、日が変わると出る。');

    // 絵巻へ戻ると「写した」と出る。12問の進みは変わらない（結末も出ない）
    await page.getByRole('button', { name: '絵巻へ戻る' }).click();
    await expect(talismanButton(page)).toHaveText('今日の護符の紋（写した）');
    await expect(openFrames(page)).toHaveCount(1);
  });

  test('日が変わると、別の紋が最初の状態で出る', async ({ page }) => {
    await openTalisman(page, '2026-12-25');
    await fillTalisman(page, '2026-12-25');
    await expect(page.getByRole('status')).toHaveText(/今日の紋を写した/);

    // 翌日に開き直す
    await page.clock.setFixedTime(new Date('2026-12-26T12:00:00'));
    await page.reload();
    await expect(talismanButton(page)).toHaveText('今日の護符の紋');
    await talismanButton(page).click();
    await expect(page.locator('button[data-mark="filled"]')).toHaveCount(0);

    // 翌日の紋の答えで完成する（＝数字が翌日の紋のものになっている）
    await fillTalisman(page, '2026-12-26');
    await expect(page.getByRole('status')).toHaveText(/今日の紋を写した/);

    // 写した紋は、小さな印になって、新しい順に残る
    await page.getByRole('button', { name: '絵巻へ戻る' }).click();
    const crests = page.getByRole('region', { name: '写した護符の紋' }).getByRole('img');
    await expect(crests).toHaveCount(2);
    await expect(crests.first()).toHaveAccessibleName('2026年12月26日の紋');
    await expect(crests.last()).toHaveAccessibleName('2026年12月25日の紋');
  });
});

test.describe('百鬼うつし・宵 開発用の描画ページ', () => {
  const INTRO_SEEN = JSON.stringify({ progress: { introSeen: true, autoCross: true, puzzles: {} } });
  const panel = (page: Page) => page.getByRole('region', { name: '開発用の描画ページ' });
  const drawCell = (page: Page, row: number, col: number) =>
    page.locator(`button[data-draw-row="${row}"][data-draw-col="${col}"]`);

  /** ?dev=1 を付けて開く */
  const openDev = async (page: Page) => {
    await openWithProgress(page, INTRO_SEEN);
    await page.goto('/hyakki-yoi?dev=1');
    await expect(panel(page)).toBeVisible();
  };

  test('ふだんの画面には出ない（本番の導線に出さない）', async ({ page }) => {
    await openWithProgress(page, INTRO_SEEN);

    await expect(page.getByRole('list', { name: '絵巻' })).toBeVisible();
    await expect(panel(page)).toHaveCount(0);
    await expect(page.getByRole('link', { name: /描/ })).toHaveCount(0);
  });

  test('?dev=1 のときだけ出る。描いている最中に合否と難易度を更新する', async ({ page }) => {
    await openDev(page);
    const verdict = panel(page).getByRole('status', { name: '描いた絵の判定' });

    // 白紙は不合格
    await expect(verdict).toContainText('判定：不合格／難易度（掃引回数）：');

    // 収録している絵を読み込むと合格。1マス描き替えるたびに、判定が更新される
    await panel(page).getByRole('combobox', { name: 'もとにする絵' }).selectOption({ label: '青鬼' });
    await expect(verdict).toContainText('判定：合格／難易度（掃引回数）：4／');
    const before = await verdict.textContent();
    const filled = panel(page).locator('button[data-draw-row][aria-pressed="true"]').first();
    await filled.click();
    await expect(verdict).not.toHaveText(before ?? '');

    // 描いた絵が、puzzles.ts に貼る形で出る
    await expect(panel(page).getByRole('textbox', { name: 'puzzles.ts に貼る形' })).toHaveValue(/^'[#.]{10}',\n/);
  });

  test('直し方の候補を出し、選ぶと推論だけで解ける絵になる', async ({ page }) => {
    await openDev(page);
    const firstGate = panel(page).getByRole('list', { name: '品質ゲート' }).getByRole('listitem').first();

    // 2×2 の市松模様は、数字からは決まらない
    await drawCell(page, 1, 1).click();
    await drawCell(page, 2, 2).click();
    await expect(firstGate).toHaveText('× 1. 推論だけで解ける（解が一意）');

    await panel(page).getByRole('button', { name: '直し方を探す' }).click();
    await panel(page).getByRole('list', { name: '直し方の候補' }).getByRole('button').first().click();
    await expect(firstGate).toHaveText('○ 1. 推論だけで解ける（解が一意）');
  });
});

test.describe('百鬼うつし・宵 開発用の描画ページ（スマホ幅）', () => {
  test.use({ viewport: PHONE_VIEWPORT, hasTouch: true });

  test('15×15 を描いても、ページが横にはみ出さない', async ({ page }) => {
    await openWithProgress(page, JSON.stringify({ progress: { introSeen: true, autoCross: true, puzzles: {} } }));
    await page.goto('/hyakki-yoi?dev=1');
    const panel = page.getByRole('region', { name: '開発用の描画ページ' });

    await panel.getByRole('combobox', { name: 'もとにする絵' }).selectOption({ label: '白紙 15×15' });
    await expect(panel.locator('button[data-draw-row]')).toHaveCount(225);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
  });
});

test.describe('百鬼うつし・宵 書体', () => {
  test('明朝体（Shippori Mincho）の読み込みを指定し、画面の文字とボタンに明朝体の指定がかかる', async ({ page }) => {
    await openWithProgress(page, JSON.stringify({ progress: { introSeen: true, autoCross: true, puzzles: {} } }));

    // 読み込みの指定（Google Fonts）が、このページにだけ入る
    await expect(page.locator('link[rel="stylesheet"][href*="family=Shippori+Mincho"]')).toHaveCount(1);

    // 見出しとボタンの書体が、Shippori Mincho → Noto Serif JP → 端末の明朝体 の順
    const families = await page.evaluate(() =>
      [document.querySelector('h1'), document.querySelector('ol[aria-label="絵巻"] button')].map((element) =>
        element === null ? '' : getComputedStyle(element).fontFamily,
      ),
    );
    expect(families.map((family) => family.replace(/"/g, "'"))).toEqual([
      "'Shippori Mincho', 'Noto Serif JP', serif",
      "'Shippori Mincho', 'Noto Serif JP', serif",
    ]);
  });
});

/** 絵・文・ボタンが、送らなくても画面に収まっていることを確かめる */
const expectSceneFits = async (page: Page, text: string, buttons: ReadonlyArray<string>) => {
  await expect(page.locator('section img')).toHaveJSProperty('complete', true);
  await expect(page.locator('section img')).toBeInViewport({ ratio: 1 });
  await expect(page.getByText(text)).toBeInViewport({ ratio: 1 });
  for (const name of buttons) await expect(page.getByRole('button', { name })).toBeInViewport({ ratio: 1 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
};

for (const { name, viewport } of [
  { name: 'スマホ幅', viewport: PHONE_VIEWPORT },
  { name: '背の低いパソコン', viewport: { width: 1366, height: 680 } },
]) {
  test.describe(`百鬼うつし・宵 物語の場面（${name}）`, () => {
    test.use({ viewport });

    test('導入・幕間・結末のどの場面も、絵・文・ボタンが送らずに収まる', async ({ page }) => {
      await openWithProgress(page, JSON.stringify({ progress: { introSeen: false, puzzles: {} } }));
      for (const [index, scene] of INTRO_SCENES.entries()) {
        await expectSceneFits(page, scene.text, index < 2 ? ['とばす', 'つづき'] : ['絵巻をひらく']);
        await page.getByRole('button', { name: index < 2 ? 'つづき' : '絵巻をひらく' }).click();
      }

      await openWithProgress(page, buildSolvedProgress([]));
      for (const [index, scene] of ENDING_SCENES.entries()) {
        await expectSceneFits(page, scene.text, index < 2 ? ['とばす', 'つづき'] : ['絵巻へ戻る', '見たとおりに写した', 'まだ、見られている']);
        await page.getByRole('button', { name: index < 2 ? 'つづき' : 'ひとつだけ、描き足した' }).click();
      }
      await expect(page.getByText('いつか、この字を読む者がいる。', { exact: false })).toBeInViewport({ ratio: 1 });
      await page.getByRole('button', { name: '絵巻へ戻る' }).click();

      for (const { title, scene } of INTERLUDES) {
        await page.getByRole('list', { name: '読み返す' }).getByRole('button', { name: title }).click();
        await expectSceneFits(page, scene.text, ['絵巻へ戻る']);
        await page.getByRole('button', { name: '絵巻へ戻る' }).click();
      }
    });
  });
}

test.describe('百鬼うつし・宵 彩色の絵', () => {
  test.use({ viewport: PHONE_VIEWPORT });

  test('絵が読み込まれる前と後で、絵巻の枠と下のボタンの位置が変わらない。見えない枠の絵は、まだ読み込まない', async ({ page }) => {
    const requested: string[] = [];
    const gate: { open: () => void } = { open: () => undefined };
    const opened = new Promise<void>((resolve) => {
      gate.open = resolve;
    });
    await page.route(/\.webp$/, async (route) => {
      requested.push(route.request().url());
      await opened;
      await route.continue();
    });
    const saved = JSON.parse(buildSolvedProgress([]));
    saved.progress.endingSeen = true;
    await openWithProgress(page, JSON.stringify(saved));
    const buttons = page.locator('#main-content button');
    await expect(page.getByRole('list', { name: '絵巻' })).toBeVisible();
    const measure = () => buttons.evaluateAll((all) => all.map((button) => JSON.stringify(button.getBoundingClientRect())));
    const before = await measure();

    gate.open();

    await expect(page.locator('ol img[data-loaded="true"]').last()).toBeInViewport();
    expect(await measure()).toEqual(before);
    expect(new Set(requested).size).toBeLessThan(12);
  });

  test('絵巻は、現れた時点で続きの枠が見えている（右端が一瞬見えてから飛ばない）', async ({ page }) => {
    await page.addInitScript(() => {
      const observer = new MutationObserver(() => {
        const frames = document.querySelectorAll('ol[aria-label="絵巻"] > li');
        if (frames.length === 0) return;
        observer.disconnect();
        const first = frames[0].getBoundingClientRect();
        document.documentElement.dataset.firstFrameLeft = String(Math.round(first.left));
      });
      observer.observe(document, { subtree: true, childList: true });
    });
    const saved = JSON.parse(buildSolvedProgress([]));
    saved.progress.endingSeen = true;
    await openWithProgress(page, JSON.stringify(saved));
    await expect(page.getByRole('list', { name: '絵巻' })).toBeVisible();

    // 12体がそろっているので、巻末（左端）から始まる。1枚目は、画面の右の外にある
    const left = await page.evaluate(() => Number(document.documentElement.dataset.firstFrameLeft));
    expect(left).toBeGreaterThan(PHONE_VIEWPORT.width);
  });

  test('絵が読み込めないときは、ドット絵のままにする', async ({ page }) => {
    await page.route(/\.webp$/, (route) => route.abort());
    await openWithProgress(page, buildSolvedProgress(['nue']));
    await page.getByRole('button', { name: /^十一 天狗/ }).click();

    const picture = page.getByRole('group', { name: '天狗の絵' });
    await expect(picture.locator('img')).toHaveCount(0);
    await expect(picture.locator('[data-ink="true"]').first()).toBeVisible();
  });

  test('写し終えると、ドット絵が彩色の絵に変わり、名前・朱印・控えの続きが読める', async ({ page }) => {
    await openGame(page);
    await fillSolution(page, 0);

    const painting = page.getByRole('group', { name: '青鬼の絵' }).locator('img');
    await expect(painting).toHaveCSS('opacity', '1');
    await expect(page.getByRole('note', { name: '控え「先を行くもの」「先に立つ青」' })).toBeInViewport({ ratio: 1 });
    await expect(page.getByRole('img', { name: '青鬼のドット絵' })).toBeVisible();
  });
});

test.describe('百鬼うつし・宵 物語のキーボード操作', () => {
  test('Tab と Enter だけで、導入を送って絵巻をひらける', async ({ page }) => {
    await openWithProgress(page, JSON.stringify({ progress: { introSeen: false, puzzles: {} } }));
    await expect(page.getByRole('region', { name: '導入' })).toBeFocused();

    await page.keyboard.press('Tab');
    await expect(page.getByRole('button', { name: 'とばす' })).toBeFocused();
    await page.keyboard.press('Tab');
    await page.keyboard.press('Enter');
    await page.keyboard.press('Enter');
    await expect(page.getByRole('button', { name: '絵巻をひらく' })).toBeFocused();
    await page.keyboard.press('Enter');

    await expect(page.getByRole('list', { name: '絵巻' })).toBeVisible();
  });
});
