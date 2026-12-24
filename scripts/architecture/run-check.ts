/**
 * 構造の検査コマンドの中身
 */
import * as fs from 'fs';
import { compareWithExceptions, type CheckResult } from './compare-exceptions';
import { formatExceptions, loadExceptions } from './exception-file';
import { collectImportGraph } from './import-graph';
import { findViolations, type Violation } from './rules';

interface CheckOptions {
  readonly srcDir: string;
  readonly exceptionsFile: string;
  /** コマンドの引数。--json か --prune のどちらか、または無し */
  readonly args: readonly string[];
  readonly log: (message: string) => void;
}

const KNOWN_ARGS: readonly string[] = ['--json', '--prune'];

/** 規則ごとに見出しを立てて、1件を1行で並べる */
const formatByRule = (violations: readonly Violation[]): string =>
  [...new Set(violations.map(({ rule }) => rule))]
    .map((rule) => {
      const lines = violations
        .filter((violation) => violation.rule === rule)
        .map(({ from, to }) => (to === undefined ? `  ${from}` : `  ${from} → ${to}`));
      return [`[${rule}] ${lines.length}件`, ...lines].join('\n');
    })
    .join('\n');

const formatResult = ({ added, stale, invalid }: CheckResult): readonly string[] =>
  [
    {
      violations: added,
      title:
        '例外表に無い違反があります。直してください。直せないときは、scripts/architecture/exceptions.json に手で足し、理由を PR の説明に書きます（unreachable は reason が必須。planned は issue も書きます）。足す行の形は npm run check:architecture -- --json で出せます',
    },
    {
      violations: stale,
      title:
        '解消済みの行が例外表に残っています。npm run check:architecture -- --prune で消してください',
    },
    {
      violations: invalid,
      title: '理由の足りない行があります。unreachable は reason を、planned は issue を書いてください',
    },
  ]
    .filter(({ violations }) => violations.length > 0)
    .map(({ title, violations }) => `${title}\n${formatByRule(violations)}`);

/** 終了コードを返す。import を集められないときと例外表が読めないときは、何も書かずに例外を投げる */
export const runCheck = ({ srcDir, exceptionsFile, args, log }: CheckOptions): number => {
  const unknownArg = args.find((arg) => !KNOWN_ARGS.includes(arg));
  if (unknownArg !== undefined) {
    throw new Error(`知らない引数です: ${unknownArg}（使えるのは ${KNOWN_ARGS.join(' / ')}）`);
  }
  // --json は例外表を書き換えないので、--prune を黙って無視しないようにする
  if (KNOWN_ARGS.every((arg) => args.includes(arg))) {
    log(`${KNOWN_ARGS.join(' と ')} は同時に指定できません`);
    return 1;
  }

  const violations = findViolations(collectImportGraph(srcDir));
  if (args.includes('--json')) {
    log(formatExceptions(violations));
    return 0;
  }

  let entries = loadExceptions(exceptionsFile);
  if (args.includes('--prune')) {
    const stale = new Set(compareWithExceptions(violations, entries).stale);
    if (stale.size > 0) {
      entries = entries.filter((entry) => !stale.has(entry));
      fs.writeFileSync(exceptionsFile, formatExceptions(entries));
      log(`解消済みの ${stale.size} 行を例外表から消しました`);
    }
  }

  const messages = formatResult(compareWithExceptions(violations, entries));
  if (messages.length > 0) {
    log(messages.join('\n\n'));
    return 1;
  }
  log(`構造の検査に通りました（例外 ${entries.length} 件）`);
  return 0;
};
