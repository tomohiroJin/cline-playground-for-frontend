/**
 * 原始進化録 - PRIMAL PATH - useBattleKeys フック
 *
 * 戦闘中のキー操作。1〜4 でスキル、←→ で速度、P で一時停止と再開。
 */
import { useEffect, useRef } from 'react';
import type { ASkillId } from '../../domain/types/skill';
import { A_SKILLS } from '../../domain/constants/skill';
import { SPEED_OPTS } from '../../domain/constants/battle';
import type { GameAction } from './actions';

/** スキルに割り当てたキー（解放の順番に関係なく、スキルごとに固定） */
export function skillKeyOf(id: ASkillId): string {
  return String(A_SKILLS.findIndex(s => s.id === id) + 1);
}

interface Options {
  battleSpd: number;
  /** いま使えるスキル */
  available: readonly ASkillId[];
  onUseSkill: (id: ASkillId) => void;
  dispatch: React.Dispatch<GameAction>;
}

/** 文字の入力やつまみの操作の途中か */
const isEditing = (target: EventTarget | null): boolean =>
  target instanceof HTMLElement && target.matches('input, textarea, select, [contenteditable="true"]');

export function useBattleKeys(options: Options): void {
  const optionsRef = useRef(options);
  optionsRef.current = options;
  // 一時停止から戻るときの速度
  const lastSpeedRef = useRef<number>(options.battleSpd || SPEED_OPTS[1][1]);
  if (options.battleSpd > 0) lastSpeedRef.current = options.battleSpd;

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent): void => {
      if (e.repeat || e.ctrlKey || e.metaKey || e.altKey || isEditing(e.target)) return;
      const { battleSpd, available, onUseSkill, dispatch } = optionsRef.current;
      const setSpeed = (speed: number) => dispatch({ type: 'CHANGE_SPEED', speed });

      const skill = available.find(id => skillKeyOf(id) === e.key);
      if (skill) {
        e.preventDefault();
        onUseSkill(skill);
      } else if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
        e.preventDefault();
        const current = SPEED_OPTS.findIndex(([, ms]) => ms === lastSpeedRef.current);
        const next = Math.max(0, Math.min(SPEED_OPTS.length - 1, current + (e.key === 'ArrowRight' ? 1 : -1)));
        setSpeed(SPEED_OPTS[next][1]);
      } else if (e.key.toLowerCase() === 'p') {
        e.preventDefault();
        setSpeed(battleSpd === 0 ? lastSpeedRef.current : 0);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);
}
