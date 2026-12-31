/**
 * 百鬼うつし・暁 E2E: 四刻（亥 → 子 → 丑 → 寅）を、シードを固定して、今夜の最善の入力列で通す
 *
 * 入力列は、番号 20261225 の四刻を通した最善の手順（domain/replay.test.ts の NIGHT_REPLAY と同じ。2310 点）。
 * 「・」は待機（どっこいしょ）、「♪」は酔ったふりの歌を構えてから打つ手。
 */
import { test, expect } from '@playwright/test';
import type { Locator, Page } from '@playwright/test';

const SEED = 20261225;
const GAME_URL = `/hyakki-akatsuki?e2e=1&seed=${SEED}`;

const HOURS = [
  { label: '亥の刻。美福門の前。（1/4）', turns: 12, sequence: '↓↓→↑・・→→↑↑・↑' },
  { label: '子の刻。東洞院。（2/4）', turns: 14, sequence: '↑♪↓→→・→←←・↑↑↑↓↑' },
  { label: '丑の刻。一条戻橋。（3/4）', turns: 16, sequence: '・・→↑→・→↓←↑↓↓←・←↓' },
  { label: '寅の刻。宴の松原。（4/4）', turns: 18, sequence: '↓←↓・←♪↑↑♪・↑・・←↓↓↑↓↑↓' },
];

const KEYS: Readonly<Record<string, string>> = { '↑': 'ArrowUp', '↓': 'ArrowDown', '←': 'ArrowLeft', '→': 'ArrowRight' };

const terrain = (page: Page, name: string): Locator => page.locator(`[data-terrain="${name}"]`);

const yokai = (page: Page, id: string): Locator => page.locator(`[data-piece="yokai"][data-yokai="${id}"]`);

// 1つの刻の入力列を、1手ごとに残りの手数を確かめながら打つ
const playHour = async (page: Page, sequence: string, turns: number, done = 0): Promise<void> => {
  const status = page.getByRole('status');
  const tokens = sequence.match(/♪?[↑↓←→・]/gu) ?? [];
  for (const [index, token] of tokens.entries()) {
    if (token.startsWith('♪')) await page.getByRole('button', { name: /酔ったふりの歌/ }).click();
    const symbol = token.slice(-1);
    await (symbol === '・' ? page.getByRole('button', { name: 'どっこいしょ' }).click() : page.keyboard.press(KEYS[symbol]));
    if (done + index + 1 < turns) await expect(status).toHaveText(`残り ${turns - done - index - 1} 手`);
  }
};

// 次の刻へ進み、刻の場面を飛ばして、盤面に入る
const enterHour = async (page: Page, name: string): Promise<void> => {
  await page.getByRole('button', { name: `${name}の刻へ` }).click();
  await page.getByTestId('scene').getByRole('button', { name: '辻へ出る' }).click();
};

test.describe('百鬼うつし・暁 - 四刻の通し（シード固定）', () => {
  test('今夜の最善の入力列で、亥・子・丑・寅を生き延びて夜明けを迎え、最善点の 100% になる', async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.goto(GAME_URL);

    // ---- 導入: 2場面と亥の刻の場面。ボタンひとつで、まとめて飛ばせる ----
    await expect(page.getByTestId('scene')).toContainText('朱が足りぬ、と絵師が言った。');
    await expect(page.locator('[data-x][data-y]')).toHaveCount(0);
    await page.getByRole('button', { name: '辻へ出る' }).click();
    await expect(page.getByTestId('scene')).toHaveCount(0);

    const status = page.getByRole('status');
    const hour = page.getByTestId('hour');
    const score = page.getByTestId('score');

    // ---- 亥の刻: 行列4体。上の1列は築地塀と門 ----
    await expect(hour).toHaveText(HOURS[0].label);
    await expect(status).toHaveText('残り 12 手');
    await expect(terrain(page, 'wall')).toHaveCount(6);
    // 4手目に傘を見覚えると、その場で図鑑文が出る（最後の1文は、宵の「暁の帖では：…」と同じ）
    await playHour(page, HOURS[0].sequence.slice(0, 4), HOURS[0].turns);
    await expect(page.locator('[data-testid="zukan-note"][data-yokai="kasa"]')).toContainText('足の数は覚えていない。');
    await playHour(page, HOURS[0].sequence.slice(4), HOURS[0].turns, 4);
    await expect(status).toHaveText('亥の刻、12手を生き延びた。');
    await expect(score).toHaveText('410');

    // ---- 子の刻: 辻に鬼火（四角い枠）。偶数手だけ現れる ----
    await enterHour(page, '子');
    await expect(hour).toHaveText(HOURS[1].label);
    await expect(status).toHaveText('残り 14 手');
    await expect(score).toHaveText('410');
    await expect(terrain(page, 'wall')).toHaveCount(0);
    await expect(yokai(page, 'hi')).toHaveAttribute('data-kind', 'tsuji');
    await expect(yokai(page, 'oni')).toHaveAttribute('data-kind', 'procession');
    await page.keyboard.press('ArrowUp');
    await expect(status).toHaveText('残り 13 手');
    await expect(yokai(page, 'hi')).toHaveCount(0);
    await playHour(page, HOURS[1].sequence.slice(1), 13);
    await expect(status).toHaveText('子の刻、14手を生き延びた。');

    // ---- 丑の刻: 縦1列の川と、1マスの橋。辻に送り狼（2手目のあとに現れる） ----
    await enterHour(page, '丑');
    await expect(hour).toHaveText(HOURS[2].label);
    await expect(status).toHaveText('残り 16 手');
    await expect(terrain(page, 'river')).toHaveCount(6);
    await expect(terrain(page, 'bridge')).toHaveCount(1);
    await expect(yokai(page, 'okami')).toHaveCount(0);
    await playHour(page, HOURS[2].sequence, HOURS[2].turns);
    await expect(status).toHaveText('丑の刻、16手を生き延びた。');
    await expect(page.locator('[data-memorized="okami"]')).toHaveText('狼');

    // ---- 寅の刻: 松の木が4本、辻に天狗。最後の3手で東の列から朝日 ----
    await enterHour(page, '寅');
    await expect(hour).toHaveText(HOURS[3].label);
    await expect(status).toHaveText('残り 18 手');
    await expect(terrain(page, 'pine')).toHaveCount(4);
    await expect(yokai(page, 'ten')).toHaveAttribute('data-kind', 'tsuji');
    await expect(page.locator('[data-sunlit="true"]')).toHaveCount(0);
    await playHour(page, HOURS[3].sequence, HOURS[3].turns);

    // ---- 夜明け ----
    await expect(status).toHaveText('夜明けまで生き延びた。');
    await expect(page.locator('[data-status="survived"][data-hour="tiger"]')).toBeAttached();
    // 朝日は東の3列（21マス）に差している
    await expect(page.locator('[data-sunlit="true"]')).toHaveCount(21);
    await expect(score).toHaveText('2310');
    await expect(page.getByTestId('best-score')).toHaveText('今夜の最善点 2310 点。あなたは 2310 点（100%）', { timeout: 30_000 });
    // 鵺のほかの11体を見覚えた。9体以上の結末が出る
    await expect(page.getByRole('list', { name: '見覚えた妖怪' }).getByRole('listitem')).toHaveCount(11);
    await expect(page.locator('[data-testid="ending"][data-ending="many"]')).toContainText('絵師は黙って、いちばん右に、青い鬼を描いた。');

    // 屏風と記録: 覚えた形と最高点が hyakki-akatsuki:v1 に残り、開き直しても屏風で読める
    const record = await page.evaluate(() => JSON.parse(localStorage.getItem('hyakki-akatsuki:v1') ?? 'null'));
    expect(record.highScore).toBe(2310);
    expect(record.seen).toEqual(['oni', 'hi', 'kasa', 'biwa', 'wa', 'me', 'kubi', 'kitsune', 'neko', 'okami', 'ten']);
    await page.reload();
    await page.getByRole('button', { name: '辻へ出る' }).click();
    await page.getByRole('button', { name: '屏風' }).click();
    await expect(page.getByTestId('seen-count')).toHaveText('11');
    await expect(page.getByTestId('high-score')).toHaveText('2310');
    await page.getByRole('button', { name: '十番目の扇、狼' }).click();
    await expect(page.getByTestId('fan-detail')).toContainText('後ろにいた。');
    await page.getByRole('button', { name: '十二番目の扇、白いまま' }).click();
    await expect(page.getByTestId('fan-detail')).toHaveText(/^まだ見ていない。ばあさまに聞いた。「寅の刻には、かならず来る。.*歌わねば、寄れない」$/u);

    // 判定用のログ: 四刻ぶんの60手番が、1回ぶんとして残る
    const logs = await page.evaluate(() => JSON.parse(localStorage.getItem('hyakki-akatsuki:v1:play-log') ?? '[]'));
    expect(logs).toHaveLength(1);
    expect(logs[0]).toMatchObject({ seed: SEED, status: 'survived', score: 2310 });
    expect(logs[0].turns).toHaveLength(60);
    expect(logs[0].turns.filter((turn: { hour: string }) => turn.hour === 'tiger')).toHaveLength(18);
    expect(errors).toEqual([]);
  });
});
