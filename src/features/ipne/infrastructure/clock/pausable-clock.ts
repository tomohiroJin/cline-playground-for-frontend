/**
 * 一時停止できる時計
 *
 * ゲーム内の時刻（敵の攻撃間隔・無敵・自動回復・経過時間・演出）はすべてこの時計で測る。
 * 止めている間は進まないので、再開しても待ち時間が飛ばない。
 */
import { ClockProvider } from '../../domain/ports/clock-provider';

export class PausableClock implements ClockProvider {
  /** 止めていた時間の合計（ms） */
  private stoppedTotal = 0;
  private pausedAt: number | undefined;

  constructor(private readonly source: ClockProvider) {}

  now(): number {
    return (this.pausedAt ?? this.source.now()) - this.stoppedTotal;
  }

  pause(): void {
    this.pausedAt ??= this.source.now();
  }

  resume(): void {
    if (this.pausedAt === undefined) return;
    this.stoppedTotal += this.source.now() - this.pausedAt;
    this.pausedAt = undefined;
  }
}
