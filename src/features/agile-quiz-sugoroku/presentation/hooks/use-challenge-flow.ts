/**
 * チャレンジモードの進行フック（出題・制限時間・画面の切り替え）
 */
import { CONFIG } from '../../domain/constants';
import type { AudioActions } from '../../infrastructure/audio/audio-actions';
import { ChallengeRepository } from '../../infrastructure/storage/challenge-repository';
import { LocalStorageAdapter } from '../../infrastructure/storage/local-storage-adapter';
import { useChallenge } from './use-challenge';
import { useCountdown } from './use-countdown';
import type { UseGameReturn } from './use-game';

const challengeRepo = new ChallengeRepository(new LocalStorageAdapter());

export function useChallengeFlow({ setPhase }: Pick<UseGameReturn, 'setPhase'>, audio: AudioActions) {
  const challenge = useChallenge();
  const countdown = useCountdown(CONFIG.timeLimit, {
    onExpire: () => challenge.answer(-1),
    onTick: audio.onTick,
  });

  const restart = () => {
    challenge.init();
    countdown.start();
    setPhase('challenge');
  };

  const start = () => {
    audio.onInit();
    restart();
  };

  const answer = (optionIndex: number) => {
    const result = challenge.answer(optionIndex);
    if (!result) return;
    countdown.stop();
    if (result.correct && challenge.combo >= 3) {
      setTimeout(() => audio.onCombo(), 200);
    }
  };

  /** 次の問題へ。間違えた後なら結果画面へ */
  const next = () => {
    if (challenge.isGameOver) {
      challengeRepo.saveHighScore(challenge.correctCount);
      setPhase('challenge-result');
    } else {
      challenge.next();
      countdown.start();
    }
  };

  return { challenge, time: countdown.time, start, restart, answer, next };
}
