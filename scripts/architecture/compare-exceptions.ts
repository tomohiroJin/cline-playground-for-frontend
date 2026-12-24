/**
 * 違反と例外表の照合
 */
import { violationKey, type Violation } from './rules';

/** 未到達ファイルを残す理由。dead: 消す候補、tool: 測定用の道具、planned: つなぐ Issue がある */
export const REASONS = ['dead', 'tool', 'planned'] as const;

export interface ExceptionEntry extends Violation {
  readonly reason?: (typeof REASONS)[number];
  readonly issue?: number;
}

export interface CheckResult {
  /** 例外表に載っていない違反 */
  readonly added: readonly Violation[];
  /** 解消済みなのに残っている行 */
  readonly stale: readonly ExceptionEntry[];
  /** 理由や Issue 番号が足りない行 */
  readonly invalid: readonly ExceptionEntry[];
}

const isInvalid = ({ rule, reason, issue }: ExceptionEntry): boolean =>
  (rule === 'unreachable' && reason === undefined) ||
  (reason === 'planned' && issue === undefined);

export const compareWithExceptions = (
  violations: readonly Violation[],
  entries: readonly ExceptionEntry[]
): CheckResult => {
  const violationKeys = new Set(violations.map(violationKey));
  const entryKeys = new Set(entries.map(violationKey));
  return {
    added: violations.filter((violation) => !entryKeys.has(violationKey(violation))),
    stale: entries.filter((entry) => !violationKeys.has(violationKey(entry))),
    invalid: entries.filter(isInvalid),
  };
};
