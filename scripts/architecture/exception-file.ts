/**
 * 例外表（exceptions.json）の読み込みと書き出し
 */
import * as fs from 'fs';
import { REASONS, type ExceptionEntry } from './compare-exceptions';
import { RULE_IDS, violationKey } from './rules';

const FIELDS: readonly string[] = ['rule', 'from', 'to', 'reason', 'issue'];

/** src/ からの相対ではない書き方。外部パッケージ名の to はどれにも当たらない */
const NOT_SRC_RELATIVE_PATTERN = /\\|^\/|^\.\.?\/|^src\//;

const isSrcRelative = (value: unknown): value is string =>
  typeof value === 'string' && value !== '' && !NOT_SRC_RELATIVE_PATTERN.test(value);

/** 1行の誤りを説明する文にする。誤りが無ければ undefined */
const findRowProblem = (row: unknown): string | undefined => {
  if (typeof row !== 'object' || row === null || Array.isArray(row)) {
    return '行がオブジェクトではありません';
  }
  const unknownField = Object.keys(row).find((field) => !FIELDS.includes(field));
  if (unknownField !== undefined) {
    return `知らない項目 ${unknownField} があります`;
  }
  const { rule, from, to, reason, issue } = row as Record<string, unknown>;
  if (!RULE_IDS.some((id) => id === rule)) {
    return `rule は ${RULE_IDS.join(' / ')} のどれかにしてください`;
  }
  if (!isSrcRelative(from)) {
    return "from は src/ からの相対パス（区切りは '/'）で書いてください";
  }
  if (rule === 'unreachable' ? to !== undefined : !isSrcRelative(to)) {
    return rule === 'unreachable'
      ? 'unreachable の行に to は書けません'
      : "to は src/ からの相対パス（区切りは '/'）かパッケージ名で書いてください";
  }
  if (reason !== undefined && !REASONS.some((value) => value === reason)) {
    return `reason は ${REASONS.join(' / ')} のどれかにしてください`;
  }
  if (issue !== undefined && !(Number.isInteger(issue) && Number(issue) > 0)) {
    return 'issue は Issue 番号（正の整数）にしてください';
  }
  return undefined;
};

const parseJson = (file: string): unknown => {
  const text = fs.readFileSync(file, 'utf-8');
  try {
    return JSON.parse(text);
  } catch (error) {
    throw new Error(`${file} を JSON として読めません: ${String(error)}`);
  }
};

/** 書式の誤りと重複があれば、行を示して例外を投げる。理由の不足は compareWithExceptions が調べる */
export const loadExceptions = (file: string): readonly ExceptionEntry[] => {
  const rows = parseJson(file);
  if (!Array.isArray(rows)) {
    throw new Error(`${file} は行の配列にしてください`);
  }
  const seen = new Set<string>();
  return rows.map((row: unknown, index) => {
    const fail = (problem: string): never => {
      throw new Error(`${file} の ${index + 1}件目: ${problem}: ${JSON.stringify(row)}`);
    };
    const problem = findRowProblem(row);
    if (problem !== undefined) {
      fail(problem);
    }
    const entry = row as ExceptionEntry;
    const key = violationKey(entry);
    if (seen.has(key)) {
      fail('前の行と重複しています');
    }
    seen.add(key);
    return entry;
  });
};

/** 差分と衝突を小さくするため、rule・from・to の順に並べて1行に1件ずつ書く */
export const formatExceptions = (entries: readonly ExceptionEntry[]): string => {
  const rows = [...entries]
    .sort((a, b) => (violationKey(a) < violationKey(b) ? -1 : 1))
    .map((entry) => JSON.stringify(entry));
  return rows.length === 0 ? '[]\n' : `[\n${rows.join(',\n')}\n]\n`;
};
